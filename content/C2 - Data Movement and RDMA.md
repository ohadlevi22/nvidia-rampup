---
title: "C2 · Data Movement & RDMA"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-c2
  - interview-prep
budget: ~8h
priority: core
last_validated: 2026-08-20
---

# C2 · Data Movement & RDMA

_The conceptual core. ~8h. If you only do one cluster, do this one._ Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]] #4–5.

> [!abstract] TL;DR
> RDMA (Remote Direct Memory Access) moves data by letting one machine's NIC read or write another machine's memory with **no CPU on the fast path and no kernel in the loop**. You describe work in a **Queue Pair**, ring a **doorbell**, and the NIC does the DMA; a **completion** tells you it finished. Almost everything a diagnostics engineer needs falls out of three ideas: (1) every RDMA object — QP, CQ, PD, MR — is hardware-cached state that can be wrong, stale, or exhausted; (2) the **completion status** partitions nearly every failure into *local-bug / capability-violation / fabric-or-peer* in one glance; (3) InfiniBand's **Subnet Manager** is a centralized control plane, so "setup broken, established flows fine" points *up* at it, not at the wire.

**Where you are:** Technical Track · 12 of 22 — **Prerequisites:** [[C1 - The Fabric Map|C1]] — **Next:** [[C3 - Fabric Behavior Under Load|C3]]

> [!question] Why you care (from your world → this world)
> You have built producer/consumer over a submission ring and a completion ring — **io_uring**, or any async runtime's task queue plus futures. RDMA is that pattern lowered into silicon and stretched across the network. A **Queue Pair (QP)** is your submission ring: you post a **Work Queue Entry (WQE)** the way you submit an SQE, ring a **doorbell**, and the NIC executes it by DMA; a **Completion Queue Entry (CQE)** lands the way a completion event does — you poll or wait for it. **Memory registration** is `mlock` plus an address translation the NIC can trust: exactly the zero-copy discipline you already keep, where the buffer must not move under an in-flight DMA. And the **lkey/rkey** pair is a capability / bearer token proving this endpoint may touch that buffer — checked by hardware on *every* access. If you are comfortable with zero-copy and completion rings, you already hold the model; the rest of this note is what breaks and how the completion tells you.

## The skim path

- **The nouns** — QP, CQ, PD, MR, and the lkey/rkey capability tokens: the objects every RDMA op is built from.
- **One-sided vs two-sided** — WRITE/READ (initiator names remote memory) vs SEND/RECV (receiver must pre-post): the fork that decides your failure signatures.
- **The data path** (diagram below) — post WQE → doorbell → NIC DMA → wire → remote validates rkey → lands in the MR → CQE. Kernel-bypass is the whole point.
- **GPUDirect RDMA** — the same machinery pointed at GPU HBM; a fast path that *reduces visibility*.
- **Two control planes** — InfiniBand's Subnet Manager (LIDs, routing) and RoCE's you-supply-the-losslessness; both are expandable deep dives below.
- **The diagnostic reflex** — ask "what's the completion status?" before "is the cable seated."

## Learn it

### Verbs objects (the RDMA nouns)

- **Queue Pair (QP)** = Send Queue (SQ) + Receive Queue (RQ). The connection endpoint. You post work to it.
- **Completion Queue (CQ)** — the NIC posts a **CQE (Completion Queue Entry)** here when a **WQE (Work Queue Entry, a posted request)** finishes. One CQ can serve many QPs.
- **Protection Domain (PD)** — the isolation container binding QPs and MRs; the NIC refuses cross-PD access.
- **Memory Region (MR)** — a chunk of memory _registered_ (and pinned) so the NIC may DMA it. Registration returns an **lkey** (local key) and **rkey** (remote key). The rkey is handed to the peer so it can target your memory in a one-sided op.

### Operations

- **SEND / RECV** (two-sided): receiver must pre-post a RECV buffer; the sender's SEND consumes it. Both CPUs are logically involved (the receiver chose the destination). Good for control messages, unknown-size, rendezvous.
- **RDMA WRITE / READ** (one-sided): initiator names the remote address + rkey. The remote CPU does not copy each payload on the fast path, but remote software still performs setup, authorization, synchronization, and buffer interpretation.
- **ATOMIC** (one-sided): fetch-and-add / compare-and-swap on remote memory — for locks, counters, queues.

### Transport types

- **RC (Reliable Connected)** — one QP per peer, in-order + reliable delivery in _hardware_. The workhorse for RDMA WRITE/READ.
- **UC (Unreliable Connected)** — connected but no reliability (rare).
- **UD (Unreliable Datagram)** — one QP talks to many; used for management, discovery, and some scale-out patterns.
- **Key point: reliability lives in the NIC/transport, not in TCP.** There is no kernel TCP stack on the fast path.

### Memory registration & pinning

The NIC needs an authorized translation from application virtual addresses to DMA-capable memory. Traditional registration pins pages and programs translation/protection state, which costs time and consumes locked-memory/device resources—hence **registration caches**. **On-Demand Paging (ODP)** and related mechanisms can relax eager pinning on supported hardware/software, so “every MR is permanently pinned” is not a universal rule.

### Kernel bypass mechanics

Fast path: userspace builds a WQE in a ring, then does a **doorbell** — a single **MMIO (memory-mapped I/O) write** to a NIC register saying "new work at index N." The NIC DMA-reads the WQE and executes. Completion is discovered by **polling** the CQ (lowest latency, burns a core) or **event-driven** (interrupt/`ibv_get_cq_event`, lower CPU, higher latency). No syscall per operation — that's the whole point.

### GPUDirect RDMA

Registers **GPU HBM (High-Bandwidth Memory)** (peer memory, exposed via **DMABUF**) as an MR so the NIC DMAs directly to/from GPU memory. It eliminates the **staging copy through a host bounce buffer** (and its two extra PCIe crossings + CPU involvement). See [[Diagrams & Visual Maps]] #5.

### InfiniBand addressing & management

- **LID (Local Identifier)** — 16-bit subnet-local address the SM assigns; switches route on it.
- **GID (Global Identifier)** — 128-bit global (IPv6-like) address for crossing subnets.
- **Subnet Manager (opensm)** — discovers topology, assigns LIDs, computes and programs switch **routing tables**, publishes **path records**. Centralized brain of an IB fabric.
- **pkeys (partition keys)** — isolation groups, like VLANs for IB.

### RoCEv2

RDMA transport over **UDP/IP** on Ethernet. Reliable Connected transport can recover packet loss, while ECN and endpoint congestion control protect performance. Some supported designs also use PFC as a safety net; others are designed for lossy Ethernet without PFC. Learn the actual deployment profile before diagnosing it (see [[C3 - Fabric Behavior Under Load]]).

### The RDMA WRITE data path (the picture)

This is the one diagram to hold in your head. A WRITE never enters the kernel on the fast path: userspace writes a descriptor, a single MMIO write wakes the NIC, and hardware does the rest — DMA-read the work, put it on the wire, and let the *remote* NIC validate the capability token and place the payload straight into registered memory.

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    A["Userspace: build WQE<br/>in the Send Queue ring"] --> B["Doorbell: one MMIO write<br/>to a NIC register (new work at index N)"]
    B --> C["NIC DMA-reads the WQE<br/>from host DRAM or GPU HBM"]
    C --> D["NIC segments payload; sends packets<br/>carrying remote address + rkey + PSN"]
    D --> E{"Remote NIC validates rkey<br/>against target MR<br/>(PD + access rights)"}
    E -->|valid| F["Payload placed directly in<br/>registered MR (host DRAM or GPU HBM)"]
    E -->|rejected| G["IBV_WC_REM_ACCESS_ERR<br/>returned to initiator"]
    F --> H["Remote NIC returns<br/>transport ACK (RC)"]
    H --> I["Local NIC posts CQE<br/>to the Completion Queue"]
    I --> J["App polls (ibv_poll_cq)<br/>or waits for the event"]
```

</div>

Note what is *not* on this path: no syscall per op, no memcpy, no remote CPU on the payload. That is the source of both RDMA's speed and its opacity — the fast path leaves almost no trace for a diagnostician, which is why the completion status (below) carries so much weight.

## Answer for yourself (talking points)

> [!question] Trace an RDMA WRITE end to end.
> **Local CPU:** posts a WQE and rings a doorbell. **Local NIC:** fetches work/data, segments, and sends packets carrying the remote address/key. **Remote NIC:** validates access and places the payload in the registered MR, returning transport acknowledgements for RC. **Remote CPU:** is not required to copy or process that payload on the fast path, though application-level notification/synchronization is a separate concern. **Local NIC** posts a completion for the initiator to poll or receive as an event. See [[Diagrams & Visual Maps]] #4.

> [!question] Why must memory be registered, and when is it pinned?
> Registration gives the NIC translation and protection metadata. Traditional MRs pin pages so their mapping remains valid for DMA; ODP can fault/map pages on demand on supported systems. The diagnostic question is therefore which registration mode, driver, IOMMU, and device capabilities are actually active.

> [!question] One-sided WRITE vs two-sided SEND — when each, and the tradeoff?
> **WRITE** when the initiator already knows the remote address (e.g., a pre-negotiated buffer, a ring): lowest latency, zero remote CPU, but no built-in "you've got mail" signal and you must manage buffer ownership/flow yourself. **SEND** when the receiver must be involved or size/destination is unknown (control plane, rendezvous): costs a pre-posted RECV and remote CPU attention, but gives natural synchronization. Tradeoff axis: latency & remote-CPU cost (WRITE wins) vs synchronization simplicity (SEND wins).

> [!question] What does the SM do? What if it dies? What if two run?
> It discovers topology, assigns LIDs, programs switch forwarding, and serves path records. **If it dies:** an already-configured fabric keeps forwarding (routing tables persist in switches), but _changes_ stop working — a new/rebooted link won't get a LID, failover re-routing won't happen; the fabric slowly rots on any topology change. **If two run:** they fight over LID assignment and routing unless one is clearly primary (SM priority / handover election) → thrashing, inconsistent routing. You want exactly one active SM with standbys.

> [!question] Why is RoCE operationally harder than InfiniBand? Which guarantees does it need?
> IB is lossless and SM-managed _by design_. RoCE bolts RDMA onto Ethernet, so **you** must supply what IB gives for free: a **lossless** fabric via **PFC** (per-priority PAUSE), **congestion control** via **ECN + DCQCN**, consistent MTU/DSCP/priority mapping end-to-end, and no packet drops from misconfigured buffers. Get any of it wrong and you get PFC storms, deadlock, or transport retries that tank performance. More knobs, more failure modes.

> [!question] memcpy path GPU→remote-GPU, with and without GPUDirect — count copies & bus crossings.
> **Without:** GPU HBM →(PCIe copy 1)→ host bounce buffer →(PCIe copy 2, DMA)→ NIC → wire. Two copies, two PCIe crossings, CPU orchestrates. **With GPUDirect:** GPU HBM →(single DMA over PCIe)→ NIC → wire. One copy, one PCIe crossing, no host staging. Saves memory bandwidth, PCIe bandwidth, latency, and CPU. See [[Diagrams & Visual Maps]] #5.

> [!question] Completions succeed but the received data is wrong. Where do you look, in order?
> (1) **Ordering/overwrite:** did you read the buffer before the WRITE's completion/ordering guarantee (WRITE completion is _local_; use a subsequent op or immediate to know the remote landed)? (2) **rkey/address:** wrong remote offset or reused rkey → writing the wrong place. (3) **MR lifetime:** buffer freed/re-registered mid-flight, or registration cache stale. (4) **Byte order / struct layout** mismatch between peers. (5) **Alignment / partial-write** assumptions. (6) Only then suspect **hardware** (rare — corruption with clean CRC/ICRC would be a serious HW/FEC issue). Software causes first.

> [!question] Difference between a completion and a delivery guarantee — when has the remote actually seen the data?
> A **local completion (CQE)** for an RDMA WRITE means _the local NIC has handed the request off / the transport ACK'd receipt into the remote NIC's buffer_ — not that remote software has observed it, and (depending on ordering/PCIe) not that it's globally visible in remote memory yet. To _know the remote has the data visible_, you need an ordering fence: a following operation on the same QP, a WRITE-with-immediate that posts a CQE on the remote, or an explicit read-back/ack. Completion = "my side is done"; delivery-visible = "remote can safely read it" — they are not the same instant.

The two deep dives below are the reference material behind these talking points — the QP/verbs lifecycle and the InfiniBand Subnet Manager. They are collapsed so the primer reads clean; open them when you want the altitude a diagnostics engineer actually works at.

> [!note]- Deep dive — RDMA verbs objects & lifecycle (QP state machine, completion syndromes, MR cost, SRQ)
> The "Learn it" section gives you the nouns. This section is about _what actually happens at runtime_ and _what breaks_ — the altitude a diagnostics engineer lives at. The mental model to hold: every verbs object is a piece of state the NIC firmware caches and validates in hardware, and almost every RDMA failure is one of those pieces of state being wrong, stale, or exhausted.
>
> **The QP is a state machine, not just a pair of rings.** A **QP** doesn't spring to life ready to move data. It's a hardware state machine you _walk_ through transitions, and each transition demands attributes you must supply correctly or the transition is rejected — and any error is a one-way fall to `ERR`:
>
> <div style="overflow-x:auto;">
>
> ```mermaid
> stateDiagram-v2
>     [*] --> RESET: ibv_create_qp
>     RESET --> INIT: bind PD, port, pkey
>     INIT --> RTR: remote QPN + LID/GID + PSN + MTU
>     RTR --> RTS: set timeout/retry counters
>     RTS --> RTS: normal data flow
>     INIT --> ERR: error completion
>     RTR --> ERR: error completion
>     RTS --> ERR: error completion
>     ERR --> RESET: teardown / rebuild (only recovery)
>     note right of ERR
>         In-flight WQEs flush as IBV_WC_WR_FLUSH_ERR.
>         No verb clears the error; destroy or modify to RESET,
>         then re-run the connection handshake.
>     end note
> ```
>
> </div>
>
> - **RESET** → freshly created (`ibv_create_qp`), inert.
> - **INIT** — you've bound it to a PD, a port, and a **pkey (partition key)**; it can accept posted RECVs but won't touch the wire.
> - **RTR (Ready to Receive)** — you've fed it the _remote_ QP number, the peer's address (**LID**/**GID**), starting **PSN (Packet Sequence Number)**, and **MTU (Maximum Transfer Unit)**. It can now receive.
> - **RTS (Ready to Send)** — timeout/retry counters set; it can now transmit.
>
> > [!info] Why this matters for diagnostics
> > QP setup is a **two-sided handshake carried out over some out-of-band channel** (TCP sockets, an MPI launcher, a rendezvous service) _before_ any RDMA flows. Each side must learn the other's QPN + PSN + GID and program them in. A huge class of "RDMA just hangs at startup / never makes a connection" bugs is really a **botched exchange**: mismatched PSN (silent drops until retry exhaustion), wrong GID index (common on RoCE — see below), MTU disagreement, or a firewall eating the out-of-band exchange. The RDMA fast path is innocent; the connection bring-up is where it died. Reach for `ibv_devinfo`, check port state is `ACTIVE`, and confirm both ends agree on GID index and MTU.
>
> A QP that hits an error **transitions to the `ERR` state and stays there** — it does not auto-recover. Every subsequent post fails, and any in-flight WQEs are flushed to the CQ as error completions (`IBV_WC_WR_FLUSH_ERR`). Recovery means tearing the QP down and rebuilding it (modify to RESET → INIT → RTR → RTS, or destroy + recreate). "One bad op poisoned the whole connection and now everything on it fails" is the expected behavior of **RC**, not a separate bug — see [[C3 - Fabric Behavior Under Load]] for how this interacts with fabric-level loss.
>
> **CQ / CQE — the completion is data, and so is the failure.** The **CQ** is a ring the NIC writes **CQE**s into. Polling (`ibv_poll_cq`) is your only truth about what finished. A completion is per-WQE, and it carries a **status**. `IBV_WC_SUCCESS` is one value among many; the error statuses _are the diagnostic signal_ — the RDMA equivalent of an errno, and reading them correctly is often the whole investigation. The single most valuable move is to **partition the `IBV_WC_*` code into one of three buckets**:
>
> - **Local bug (your side, caught by your own NIC):**
>   - `IBV_WC_LOC_PROT_ERR` (local protection) — your **lkey** didn't cover the buffer/length you named, or the MR was deregistered under you. Bad key, freed buffer, wrong length.
>   - `IBV_WC_LOC_QP_OP_ERR` — a malformed WQE (bad opcode for the QP type, length over limits, etc.).
> - **Capability violation (caught in *remote* silicon):**
>   - `IBV_WC_REM_ACCESS_ERR` (remote access) — the peer's NIC rejected your **rkey** or the access rights on its MR (e.g., you issued a WRITE against an MR registered read-only).
>   - `IBV_WC_REM_INV_REQ_ERR` — the remote thought the request was invalid (bad opcode for the QP type, length over MTU limits, etc.).
> - **Fabric or peer (the delivery machinery gave up):**
>   - `IBV_WC_RETRY_EXC_ERR` — the transport retried (timeout/RNR) up to its limit and gave up. Points at packet loss, a peer whose RQ was empty too long, or a dead/wedged remote QP. This is the completion status you'll see most during real fabric incidents.
>   - `IBV_WC_RNR_RETRY_EXC_ERR` — specifically: the receiver never had a RECV buffer posted in time (RNR = Receiver Not Ready). A **two-sided flow-control bug** — the app didn't replenish RECVs fast enough. (One-sided WRITE/READ can't hit this; it needs no remote RECV.)
>
> **The CQE syndrome ordering tells a story.** When a QP errors, the _first_ CQE has the real status; everything after is `WR_FLUSH_ERR` noise from the flush. **Diagnose on the first non-flush completion** — chasing the flush errors is chasing symptoms.
>
> > [!tip] The single most useful reflex
> > When someone says "RDMA is failing," your first question is **"what's the completion status?"** — not "is the cable seated." The `IBV_WC_*` code partitions the whole problem space into local-bug / capability-violation / fabric-or-peer in one glance.
>
> **PD + MR + lkey/rkey — the capability system, and its cost.** The **PD** is the trust boundary: an MR and a QP that don't share a PD cannot interact, full stop. The **lkey** is the token your _own_ NIC checks when you name a local buffer; the **rkey** is the token you hand a peer so _their_ WRITE/READ can name your buffer. Both are validated in hardware on every single access — this is why RDMA can be safe despite bypassing the kernel: the protection check moved into silicon.
>
> **Registration can be an expensive step, and understanding its mode is core diagnostics knowledge.** With traditional eager registration, `ibv_reg_mr` pins pages and installs translation/protection state. With ODP, some mapping work moves to fault time. Cost and resource limits therefore depend on flags, device/driver support, page size, IOMMU state, and reuse. Consequences include:
>
> - **First-touch latency spikes.** An app that registers lazily inside the hot path stalls the first time it sends from a new buffer. Fix is a **registration cache** (register once, reuse the MR) — but a stale cache that hands out an MR for a buffer that was freed and re-`malloc`'d is exactly the `LOC_PROT_ERR` / silent-corruption footgun. Registration caches are a top-3 source of subtle RDMA bugs.
> - **Pinned memory is unavailable to everyone else.** Over-registration = RAM pressure, swapping of _other_ processes, OOM. "The node started thrashing after we scaled the message buffers" is often unbounded MR growth.
> - **The MTT can be exhausted / fragmented.** Registration can fail (`ibv_reg_mr` returns NULL, `errno` = `ENOMEM`) not because host RAM is gone but because the NIC's translation resources are. The NIC keeps a **MTT (Memory Translation Table)** and **MPT (Memory Protection Table)**; a diagnostic that only watches host memory misses their exhaustion entirely.
>
> **SRQ — shared receive queue, and the flow-control angle.** With plain two-sided **SEND/RECV**, _every_ QP needs its own pool of pre-posted RECV buffers. At scale (thousands of QPs, one per peer) that's a combinatorial explosion of pinned memory sitting idle. A **shared receive queue (SRQ)** decouples RECV buffers from any single QP: many QPs draw incoming SENDs from **one** shared pool. Diagnostic relevance: SRQ changes the _shape_ of RNR failures — instead of "this one QP starved," you get "the shared pool ran dry and any of N peers can hit RNR." When you see RNR under load with an SRQ in play, look at the **pool refill rate vs aggregate incoming SEND rate**, not one connection.
>
> **One-sided vs two-sided — the diagnostic fork.** This distinction (covered above conceptually) has sharp operational consequences worth restating at this altitude:
>
> |                       | Two-sided **SEND/RECV**                 | One-sided **RDMA WRITE/READ**                                            |
> | --------------------- | --------------------------------------- | ------------------------------------------------------------------------ |
> | Remote CPU            | receiver posts/consumes work            | no per-payload copy on the fast path; setup/synchronization still exists |
> | Needs pre-posted RECV | **yes** → can hit RNR                   | no                                                                       |
> | Failure signatures    | RNR, flow-control starvation, SRQ drain | rkey/access errors, wrong-address silent corruption                      |
> | "Where do I look?"    | receiver's RECV replenishment           | initiator's remote addr + rkey bookkeeping                               |
>
> The practical tell: **RNR-family completions ⇒ a two-sided flow-control problem; remote-access/protection completions ⇒ a one-sided addressing/capability problem.** The completion status alone usually tells you which side of this table you're on.
>
> **GPUDirect RDMA — the same machine, pointed at GPU HBM.** GPUDirect RDMA is not a new protocol; it's _memory registration pointed at GPU memory instead of host memory_. The GPU's **HBM** is exposed (historically via **nvidia-peermem**, now via **DMABUF (DMA-BUF, the kernel's cross-device buffer-sharing mechanism)**) so `ibv_reg_mr` can build an MR whose physical addresses live on the GPU across the PCIe/NVLink bus. Then a WRITE/READ DMAs **straight into HBM** — no bounce through a host staging buffer, saving two PCIe crossings, a memcpy's worth of memory bandwidth, and all CPU orchestration. This is the wire-level half of [[D2 - CUDA to Fabric - A Training Step on the Wire]], where a gradient all-reduce turns into exactly these registered-HBM transfers.
>
> > [!warning] GPUDirect failure signatures a diagnostics engineer must recognize
> >
> > - **`ibv_reg_mr` on a GPU pointer returns NULL / EFAULT / EINVAL** — the peer-memory path isn't wired up: `nvidia-peermem` (or the DMABUF path) not loaded, or NIC and GPU aren't under the same **PCIe root complex / not P2P-capable**. Check `nvidia-smi topo -m` for the GPU↔NIC path (you want `PIX`/`PXB`/`NVL`, not `SYS` crossing the CPU).
> > - **It registers but throughput is poor** — check whether the topology crosses CPU sockets/root complexes, whether peer DMA is active, and whether a fallback/staging path is in use. Topology is evidence, not sufficient proof by itself.
> > - **ACS (Access Control Services) enabled in the PCIe switch** forces P2P traffic up through the root complex — a classic "GPUDirect is mysteriously slow" root cause that lives in BIOS/PCIe config, not RDMA.
>
> **RoCE-specific gotcha for verbs bring-up.** On **RoCEv2** (RDMA in UDP/IP over Ethernet, see above), the QP handshake exchanges **GIDs**, and a single port exposes _multiple GID entries_ (one per IP/protocol/RoCE-version). Picking the **wrong GID index** — e.g. a RoCEv1 entry, or an IPv4 vs IPv6 mismatch between peers — makes bring-up fail or, worse, silently stall until retry exhaustion. This is the RoCE equivalent of the LID handshake and one of the most common "why won't these two nodes connect" incidents. On IB it's the SM handing out LIDs; on RoCE it's on _you_ to select consistent GIDs.
>
> **Answer for yourself (verbs edition)**
>
> > [!question] A QP is stuck in the `ERR` state and every new post fails. What actually happened, and what's the _only_ way back?
> > Something completed with an error status → the QP transitioned to `ERR`, all in-flight WQEs flushed as `WR_FLUSH_ERR`, and RC semantics mean it will never accept new work again. There is no "clear the error" verb — you must modify it back down (→ RESET → INIT → RTR → RTS) or destroy and recreate it, _and_ re-run the connection handshake. If your answer was "retry the op," reread: the whole QP, not the op, is dead.
>
> > [!question] `ibv_reg_mr` on your GPU buffer returns NULL. Name three distinct layers that could be the cause, in the order you'd check them.
> > (1) **Peer-memory plumbing** — `nvidia-peermem`/DMABUF not loaded (registration for GPU pointers simply isn't enabled). (2) **PCIe topology / P2P capability** — NIC and GPU not P2P-reachable (`nvidia-smi topo -m` shows a `SYS` path), or ACS forcing traffic through the root complex. (3) **NIC translation resources** — MTT/MPT exhausted (`errno = ENOMEM` despite free host RAM). Note none of these is "the verbs code is wrong" — GPUDirect failures are overwhelmingly _environment/topology_, not API misuse.
>
> > [!question] You get `IBV_WC_RNR_RETRY_EXC_ERR` on a two-sided flow. Could this ever happen on a one-sided RDMA WRITE? Why or why not, and what does that tell you about where to look?
> > No — RNR ("Receiver Not Ready") means the receiver had **no RECV buffer posted**, and one-sided WRITE/READ consume no RECV and never wake the remote CPU. So this completion _by construction_ localizes the bug to the **two-sided SEND/RECV path and the receiver's RECV replenishment rate** (or the SRQ pool draining under aggregate load) — never to addressing or rkeys. The completion status alone has already told you which half of the one-sided/two-sided table to investigate.

> [!note]- Deep dive — InfiniBand Subnet Manager internals (reconcile loop, election, sweeps, routing)
> _Pairs with [[Diagrams & Visual Maps#23. Subnet Manager control plane (bring-up & failover)|Diagram #23]] — the SM reconcile loop and master/standby election._
>
> The **subnet manager (SM)** is the fabric's control plane plus service discovery, a pattern you already operate: on bring-up it sweeps the topology, assigns addresses (**LID**s), and programs every switch's forwarding table — the same job the Kubernetes control plane does discovering nodes and programming kube-proxy, or Istiod pushing routes to every sidecar. 'The fabric configures itself' is just a control-plane reconcile loop, and serverless cold-start / warm-pool bring-up is the right intuition for why the first sweep is the slow, fragile moment. The failure to name cold — two SMs running at once — is split-brain, the same hazard you fear in any leader-elected control plane, which is why IB elects a master SM with a priority/GUID tiebreak.
>
> The "Learn it" section names opensm and LIDs in one line. This section is _what that control-plane loop actually does at runtime, how it scales, and what its failure modes look like on a diagnostics console_ — because on an InfiniBand fabric the SM is the single most common answer to "why is half the cluster suddenly unreachable / slow / flapping," and it is almost never the RDMA fast path. The whole reconcile loop, and the election that guards it, is one picture:
>
> <div style="overflow-x:auto;">
>
> ```mermaid
> flowchart TD
>     subgraph Election["Master / standby election (split-brain guard)"]
>         M1["Highest priority wins;<br/>GUID breaks ties (deterministic)"] --> M2["1 master + N standbys<br/>exchange SMInfo heartbeats"]
>     end
>     M2 --> S1["Discovery: walk the fabric hop-by-hop<br/>via directed-route SMPs (no addresses yet)"]
>     S1 --> S2["LID assignment: lease a LID per<br/>endport against its stable GUID"]
>     S2 --> S3["Compute LFTs: run routing algorithm<br/>over the discovered graph"]
>     S3 --> S4["Program switches: write each LFT<br/>(destination LID -> egress port)"]
>     S4 --> S5["SA path-record service (ongoing):<br/>answer LID / MTU / SL queries"]
>     S5 -.->|trap or light-sweep detects a delta| S1
>     M2 -.->|master stops answering| M3["Top standby takes over,<br/>re-sweeps"]
> ```
>
> </div>
>
> **What the SM is responsible for (the reconcile loop, in stages).** Think of one **sweep** as one reconcile iteration. Each stage maps to something you already know from orchestration:
>
> - **Discovery** — the SM starts from its own port and walks the fabric hop by hop using **directed-route** management packets (**SMPs, Subnet Management Packets**), which carry an explicit port-by-port path and need _no_ addresses yet — this is how it bootstraps a fabric that has no addressing at all, the chicken-and-egg every control plane solves. It reads each node's `NodeInfo`/`PortInfo` and its globally unique **GUID (Globally Unique Identifier**, the burned-in hardware ID, like a MAC). Output: a complete graph of switches, channel adapters (**HCA**s / NICs), and the links between them — the live topology in [[C1 - The Fabric Map]].
> - **LID assignment** — the SM hands every endport a **LID** (16-bit subnet-local address; the routable ~48K-host space after reserved/multicast ranges). This is DHCP for the fabric: addresses are leased against stable GUIDs so a reboot ideally gets its old LID back. **LMC (LID Mask Control)** lets one port own a _contiguous block_ of LIDs so multiple paths to it can be expressed as different destination LIDs — the raw material for multipath/failover.
> - **Routing-table computation** — the SM runs a routing algorithm over the discovered graph and produces, for every switch, its **LFT (Linear Forwarding Table)**: "destination LID X → egress port P." IB switches are _dumb_ — they hold no routing protocol, run no OSPF/BGP, and never compute anything. All path intelligence is centralized in the SM and _pushed down_, exactly like a controller programming kube-proxy or an SDN controller programming flow tables. This is the deepest structural difference from IP networks and worth saying out loud in an interview.
> - **Programming** — the SM writes each LFT into each switch via management writes. Only now can data flow.
> - **Path-record resolution (ongoing)** — after bring-up the SM keeps running a query service, the **SA (Subnet Administration)**. When an endpoint wants to talk to a peer it asks the SA for a **path record**: given source+destination GID/LID, the SA returns the LID(s), the negotiated MTU, the **SL (Service Level) → virtual-lane mapping**, and rate. This is the fabric's **DNS + service discovery**: the SA is a lookup service every connection setup depends on, and (see below) a single point whose slowness or wrong answers strand connections even while packets still forward fine.
>
> > [!info] opensm — the reference implementation
> > **opensm** is the open-source SM that runs on a host (or is embedded in managed switches / the UFM appliance). It is a _userspace daemon_, not silicon: a process that can crash, be starved, be misconfigured, or be accidentally run in two places. On a bare IB fabric with no SM running at all, `ibv_devinfo` shows every port stuck in `INIT` (never `ACTIVE`) and nothing moves — the classic "brand-new fabric is completely dead" symptom is simply _no SM has swept it yet_.
>
> **Master / standby election — the split-brain guard.** Because two active SMs writing conflicting LFTs is **split-brain** — the same hazard as two leaders in Raft/etcd or two active controllers — IB builds in leader election. Every SM has a configured **priority**; the highest priority wins, and **GUID breaks ties** (numerically, so the choice is deterministic and stable, not racy). The winner becomes **master**; the rest drop to **standby** and stay silent but alive. They exchange periodic `SMInfo` heartbeats; if the master stops answering, the top standby takes over and re-sweeps. This is exactly leader-elected HA with a heartbeat-driven failover, and the same caveats apply:
>
> - **Two masters (real split-brain)** — usually a partitioned management plane or a misconfig where two SMs both think they're master. They fight over LID assignment and overwrite each other's LFTs → routing thrashes, LIDs churn, connections that depend on stable path records break intermittently. The interview-grade phrasing: _you never want two active SMs; you want one master and N hot standbys with a clean priority/GUID order._
> - **Zero masters** — an _already-configured_ fabric keeps forwarding because LFTs live in the switches and persist, but every _change_ silently stops working: a rebooted node never gets a LID, a failed link never triggers re-route, the SA stops answering path-record queries. The fabric doesn't crash — it **rots on the next topology change**. This is why "everything was fine until we added a node / bounced a leaf" is a signature SM-down story.
>
> **Light sweep vs heavy sweep — the cost of noticing change.** The SM doesn't recompute the universe constantly. It runs a cheap **light sweep** on a timer (poll each switch's change counters / `PortInfo` — "did anything move?"). Only when it detects a topology delta — or a switch fires a **trap** (an asynchronous "my port just changed state" notification, the interrupt to the light sweep's polling) — does it run a **heavy sweep**: re-discover, re-assign as needed, **recompute all LFTs, and reprogram every switch**. The reconfigure is the expensive, disruptive event, and this is the crux of the most damaging SM failure mode:
>
> > [!warning] A flapping port melts the fabric through the SM
> > One marginal link that flaps up/down/up/down (dirty optic, failing transceiver, bad cable — see [[C7 - The Actual Toolchain]] for the counters) fires a trap on every transition. Each trap can trigger a **heavy sweep**, and each heavy sweep recomputes and repushes routing to the _entire_ fabric. The result is a fabric that spends its time in perpetual reconfiguration, adding latency and jitter to _healthy, unrelated_ flows cluster-wide — the blast radius of one bad cable is global, mediated entirely by the SM. The fix is at the SM's altitude too: rate-limit reconfiguration, and quarantine the flapping port. When "the whole cluster got jittery" traces back to "one link in one rack," the SM's sweep behavior is the transmission mechanism. Bring-up time is the same cost paid all at once: a heavy sweep's discovery + all-pairs routing solve + push scales super-linearly with fabric size, so on a large cluster the _first_ sweep — and every full reconfigure — is measured in seconds-to-minutes, the cold-start window where the fabric is real but not yet usable.
>
> **The SMA — the agent on every port.** Discovery and programming aren't magic: every switch and every HCA runs a tiny passive **SMA (Subnet Management Agent)** in its firmware that answers the master SM's management packets — reports `PortInfo`, accepts LID assignment, installs its LFT. This is the **node agent** of the pattern: a controller (SM) talking to a kubelet-like agent (SMA) on every device. Diagnostically it matters because a device whose SMA is wedged/buggy is _invisible or misprogrammed_ even though the link lights are on — the control plane can't enroll it, so it never becomes usable, and you debug it from the SM side (`ibnetdiscover`, SM logs showing a node that won't respond) not the data side.
>
> **Routing algorithms — why the SM's choice is a topology decision.** The SM's routing algorithm decides the LFTs, and the right choice is dictated by the physical topology (this is where [[C2 - Data Movement and RDMA]] meets [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]]):
>
> - **Min-hop** — shortest path by hop count. Correct but _topology-blind_: it will happily pile many flows onto the same link, creating hot spots, and it can create **credit loops** (see below). Fine for tiny/simple fabrics, dangerous at scale.
> - **Up/Down** — imposes a direction rule (assign each link an "up" or "down" sense relative to a root and forbid a down→up turn). By outlawing the turn that closes a cycle, it makes the fabric **deadlock-free** at the cost of some path efficiency. The canonical general-purpose IB routing.
> - **Fat-tree routing** — a topology-_aware_ algorithm for the fat-tree / rail-optimized **Clos** networks AI clusters actually use. It knows the tree structure and deliberately **spreads flows across the many equal-cost up-links** to balance load and preserve the full bisection bandwidth the topology paid for. On a fat-tree, min-hop wastes the very redundancy the money bought; fat-tree routing is what makes an all-reduce not collide with itself. Detail in [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]].
>
> > [!info] Credit loops — the deadlock the routing algorithm exists to prevent
> > IB is lossless via **credit-based flow control**: a sender may only transmit if the downstream port has advertised buffer credits. That safety property has a dark side — if the routing creates a **cyclic buffer dependency** (flow A waits on a buffer held by flow B, which waits on A, around a loop), no one can drain, credits never return, and the cycle **deadlocks permanently**: a hung region of fabric with zero packet loss and zero progress. This is _why_ deadlock-free routing (up/down, careful fat-tree routing) exists — not for performance but for correctness. **VLs (Virtual Lanes)** give the SM another lever: mapping service levels onto separate VLs breaks dependency cycles by giving traffic independent buffer pools. Diagnostically a credit loop looks bizarre — links `ACTIVE`, no errors, no drops, but traffic across a region simply stopped — and it points straight at a routing/SL-to-VL mistake, i.e. at the SM's configuration.
>
> **The diagnostic angle — what the SM looks like _as the problem_.** Everything above is background for the reflex a diagnostics engineer needs: a whole class of "fabric" incidents are actually **control-plane** incidents, and they present very differently from a bad cable.
>
> - **Missing / stale path records** — connection _setup_ fails or hangs while established connections keep working, because bring-up needs an SA answer and the fast path doesn't. Symptom: new jobs can't form QPs / MPI won't launch, but a running job is fine. Look at the SA / SM, not the wire.
> - **Routing loops or black holes** — a bad LFT push sends a LID's traffic to a port that doesn't lead there (drops) or around a cycle (loops). `ibtracert` a bad path; the switches are only guilty of executing what the SM wrote.
> - **Credit loops** — the silent full-stop above: `ACTIVE` links, clean error counters, dead traffic. Routing/VL misconfiguration.
> - **Flapping-port reconfiguration storms** — cluster-wide jitter sourced from one link, via repeated heavy sweeps (the callout above). Correlate a jitter onset with SM reconfigure events and a single port's up/down counter.
> - **No SM / dual SM** — ports stuck in `INIT` fabric-wide (none), or churning LIDs and thrashing routes (two). Check with `sminfo` / `saquery` that exactly one master is present and who it is.
>
> The through-line: on IB the switches are dumb executors and the SM is the brain, so "the fabric is misbehaving in a way that isn't a link error" should make you look _up_ at the control plane — the same instinct as suspecting the scheduler/controller, not the node, when a Kubernetes cluster misbehaves without any pod actually crashing.
>
> **Answer for yourself (subnet-manager edition)**
>
> > [!question] New QPs can't be established across the cluster, but every already-running job keeps moving data at full speed. Where do you look first, and why does that split isolate the layer?
> > The **SA / SM path-record service**, not the fabric. Connection _setup_ depends on an SA answer (path record → LID/MTU/SL); the RDMA _fast path_ does not touch the SM at all. So "setup broken, established flows fine" is the exact signature of a control-plane problem (SA slow/down, SM not master, stale records) and _rules out_ the data plane. Contrast with a bad link, which would hurt established flows too.
>
> > [!question] One transceiver in one rack starts flapping and the _entire_ cluster gets jittery. Explain the transmission mechanism, and say where the fix lives.
> > Each port state change fires a **trap** → the SM runs a **heavy sweep** → it recomputes and repushes LFTs to _every_ switch → cluster-wide reconfiguration latency/jitter on healthy flows. The blast radius is global because routing is centralized and reprogrammed wholesale. The fix is at the SM/ops layer — rate-limit reconfiguration and quarantine the flapping port — plus fixing the physical link; you don't fix it by touching the healthy racks that are merely suffering the reconfigures.
>
> > [!question] Two SMs are running and routing is thrashing. What guarantees is IB supposed to provide here, and what does "correct" look like?
> > IB elects a single **master SM** by **priority, GUID as tiebreak**, with the rest as silent **standbys** exchanging heartbeats — precisely to prevent the split-brain of two controllers writing conflicting LFTs/LIDs. "Correct" is exactly one master and N hot standbys with a deterministic priority/GUID ordering, so failover is clean and handover is unambiguous. Two _active_ masters means the election/heartbeat assumption was violated (management-plane partition or misconfig) — the cure is restoring single-master election, not tuning routing.

## How this connects

- **→ [[C3 - Fabric Behavior Under Load|C3]]** — C2's QP/MR/registration machinery is what C3's collectives and congestion control run _on top of_. The completion-status partition here (RNR ⇒ two-sided flow-control vs remote-access ⇒ one-sided addressing) is the **diagnostic fork C3 and [[C7 - The Actual Toolchain|C7]] both reuse**, and RC retry/RNR completions are the endpoint view of C3's flow control.
- **→ [[C5 - Linux as the Debug Surface|C5]]** — the doorbell (MMIO), MR pinning, and the userspace↔kernel seam introduced here are exactly the register / `mlx5` surface C5 teaches you to read; the GPUDirect topology checks (`nvidia-smi topo -m`, ACS) are its host-side isolation branch.
- **→ [[D2 - CUDA to Fabric - A Training Step on the Wire|D2]]** — D2 traces C2's verbs and GPUDirect _on the wire_: a gradient all-reduce **is** these registered-HBM transfers, and GPUDirect RDMA is 00's "fast paths reduce visibility" made concrete (D2 step 5).
- **Control plane** — the Subnet Manager is IB's control plane; **"setup broken, established flows fine" recurs in C3 and D2**, and always points up at the SM/SA, not the fast path.
- **See also:** [[C1 - The Fabric Map]] · [[C7 - The Actual Toolchain]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]

> [!question] Check yourself
> 1. Trace an RDMA WRITE from `post` to `completion`, naming who touches the WQE, the doorbell, the rkey, and the CQE. When has the _remote_ actually seen the data?
> 2. You get `IBV_WC_RNR_RETRY_EXC_ERR`. Which side of the one-sided/two-sided fork does that localize the bug to, and why can a one-sided WRITE never produce it?
> 3. Partition these into local-bug / capability-violation / fabric-or-peer: `IBV_WC_LOC_PROT_ERR`, `IBV_WC_REM_ACCESS_ERR`, `IBV_WC_RETRY_EXC_ERR`.
> 4. `ibv_reg_mr` on a GPU pointer returns NULL. Name three distinct layers that could be at fault, in the order you'd check them.
> 5. New QPs can't be established cluster-wide but running jobs move data fine. Where do you look first, and why does that split isolate the control plane?
> 6. Why does one flapping port make the _whole_ IB fabric jittery, and at what altitude does the fix live?

## Primary sources

- [NVIDIA RDMA Aware Networks Programming User Manual](https://docs.nvidia.com/rdma-aware-networks-programming-user-manual-1-7.pdf)
- [NVIDIA GPUDirect RDMA documentation](https://docs.nvidia.com/cuda/gpudirect-rdma/)
- [NVIDIA MLNX_OFED: On-Demand Paging](<https://docs.nvidia.com/networking/display/mlnxofedv23103220lts/On-Demand+Paging+(ODP)>)
- [NVIDIA Cumulus Linux: RoCE](https://docs.nvidia.com/networking-ethernet-software/cumulus-linux/Layer-1-and-Switch-Ports/Quality-of-Service/RDMA-over-Converged-Ethernet-RoCE/)

**← Previous:** [[C1 - The Fabric Map|C1]] · **Next:** [[C3 - Fabric Behavior Under Load|C3]] →
