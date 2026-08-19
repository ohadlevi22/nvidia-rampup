---
title: "D2 · CUDA to Fabric — A Training Step on the Wire"
tags:
  - nvidia
  - networking
  - diagnostics
  - deep-dive
  - cluster-d2
  - interview-prep
budget: ~4h
priority: core
---
# D2 · CUDA to Fabric — A Training Step on the Wire

*The synthesis note. It doesn't live in C2 or C3 — it walks THROUGH both. Read after [[C2 - Data Movement and RDMA]] and [[C3 - Fabric Behavior Under Load]].* Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]] #9.

## The bridge (start here)

You already know how to read a distributed trace. A user prompt hits your gateway, the orchestrator fans out N tool calls, you gather the results, you respond. When it's slow you open the waterfall and hunt for the one span that gated everything — the tool call that took 4s while the other nineteen finished in 200ms.

**A synchronous training step is that exact waterfall.** Only the spans are `CUDA kernel → NCCL AllReduce → verbs post → bytes on the wire → reassemble`, and the barrier at the end is a `Promise.all` where the *slowest span sets the wall-clock for the whole step*. Everything you know about reading traces transfers — you just have to learn the names of the layers.

Two mappings make the rest of this note click:

- **The agent fan-out/gather you build every day IS the collective.** `all-gather` is your gather (everyone ends up with everyone's data). `all-reduce` is gather-then-merge-then-broadcast (everyone ends up with the *sum*). `reduce-scatter` is the map-side combine (each rank owns one slice of the merged result).
- **The straggler that ruins a 25,000-GPU step is your monorepo build farm's slowest CI job gating the entire run.** One degraded link, multiplied by N ranks × millions of steps, is why "20% slower" funds a whole diagnostics team. That's the sentence that got you the interview; this note is the mechanism underneath it.

> [!important] The one idea to hold in your head
> A training step is a **fan-out → gather → barrier** with a hard synchronization point. The wall-clock is `max` over all ranks, not `mean`. So the entire discipline of this job is: *find the rank/link/hop that is the `max`, and prove why.* Every stall point below is a candidate for that `max`.

---

## Learn it — one synchronous training step, layer by layer

Picture a data-parallel step across N GPUs. Each GPU has a full copy of the model and a different slice of the batch. It runs forward, runs backward to produce **gradients**, then all N GPUs must agree on the *averaged* gradient before anyone takes an optimizer step. That agreement is the collective. Here is the whole round trip, top to bottom and back, with the failure mode named at every hop.

### 1. CUDA compute — the kernels that produce the gradient
The GPU runs forward + backward as a stream of **CUDA** kernels. The output is a gradient tensor sitting in **HBM** (GPU memory). Nothing has touched the network yet.
- **Where it stalls:** a **straggler** rank. If GPU #17 has a slightly hotter thermal profile and clocks down, or got a larger slice of a ragged batch, it *finishes its kernels late*. It hasn't even reached the network and it's already the `max`. This is the single most important failure in the whole note, and it's invisible to a network counter — the link is perfectly healthy; the compute is late.

### 2. NCCL — the collective library decides the plan
**NCCL** (NVIDIA Collective Communications Library) is the layer PyTorch calls. It doesn't move bytes itself; it *plans* the collective: which algorithm (**ring** vs **tree**), which peers talk to which, in what order. For gradient sync it runs **AllReduce**, typically decomposed as `ReduceScatter` (each rank sums one slice) + **AllGather** (broadcast the slices back) — the bandwidth-optimal shape.
- **Where it stalls:** the **barrier** semantics. NCCL will not let the step advance until every rank has contributed and received. If rank #17 is late (from step 1), *every other rank sits idle inside the AllReduce* waiting for it. NCCL faithfully converts one slow GPU into N idle GPUs. A wrong algorithm choice (tree when you needed ring for a huge message, or vice versa) also shows up here as "the collective is slower than it should be."

### 3. UCX — transport selection
Under NCCL, **UCX** (Unified Communication X) is the transport-abstraction layer that picks *how* two ranks actually talk: NVLink if they're in the same rack (scale-up), RDMA over InfiniBand/RoCE if they're across racks (scale-out), or a shared-memory copy if they're on the same host. It chooses the fastest available path per peer.
- **Where it stalls:** a **wrong or degraded transport selection**. If GPUDirect isn't available for a given pair (see step 5) UCX silently falls back to a staged host copy — correct, but slow, and it won't announce itself. A mis-detected topology can route a same-rack pair over the scale-out fabric instead of NVLink. The symptom is "this one pair of ranks is inexplicably slower than its peers."

### 4. libibverbs — post the work (WQE)
Once UCX picks RDMA, it drops to **libibverbs**, the userspace RDMA API from C2. The sender builds a **WQE** (Work Queue Entry) describing the transfer, places it in the send queue, and rings the **doorbell** — one MMIO write telling the NIC "new work." No syscall, no kernel TCP stack. When the transfer completes, the NIC posts a **CQE** (Completion Queue Entry) that the sender polls. *(This is the entire C2 fast path — see [[C2 - Data Movement and RDMA]].)*
- **Where it stalls:** a **memory-registration miss**. The NIC DMAs with physical addresses and can't take a page fault, so the gradient buffer must be *registered and pinned* first. If the buffer isn't in the registration cache, you eat a pinning syscall on the critical path; if a registered page was swapped or migrated, the NIC DMAs to a stale frame → silent corruption. Cold registration cache = a latency spike that looks like a network problem but is a memory-management problem.

### 5. PCIe & GPUDirect RDMA — get the bytes from HBM to the NIC
The gradient lives in GPU HBM; the NIC lives on the **PCIe** bus. **GPUDirect RDMA** lets the NIC DMA *directly* out of HBM, skipping the staging copy through a host bounce buffer (which would cost two extra PCIe crossings + CPU orchestration).
- **Where it stalls:** the **PCIe ceiling**. A 400G NIC behind an insufficient PCIe generation/width simply *cannot be fed fast enough* — the wire is starved from the host side, and you'll measure ~60% of line rate with a perfectly clean fabric. NUMA placement matters too: if the GPU and NIC hang off different CPU sockets, the DMA crosses the inter-socket link and loses bandwidth. This is the classic "the network looks fine but goodput is bad" trap — the bottleneck is the bus, not the link.

### 6. SerDes & optics — onto the physical link
The NIC's **SerDes** (serializer/deserializer) turns parallel bits into a high-speed serial lane; a pluggable optical transceiver turns that into light on fiber (or an AEC/DAC keeps it electrical for short hops).
- **Where it stalls:** a **degraded link**. A dying transceiver raises pre-FEC BER — the FEC engine still corrects it, so no data is lost *yet*, but latency and effective throughput sag on that one lane. This is the leading indicator the diagnostics job is built to catch: pre-FEC BER creeping up while post-FEC still reads clean. *(See [[C3 - Fabric Behavior Under Load]] and [[C4 - Physical Layer and Sideband]].)*

### 7. Leaf → spine → leaf — across the fabric
The packets traverse the scale-out topology: up from the source's leaf switch, across a spine, down to the destination's leaf. On a rail-optimized fat-tree the collective ideally stays on *one rail* so ranks don't contend. *(See [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]].)*
- **Where it stalls:** **congestion and reorder**. Two elephant flows can ECMP-hash onto the same uplink (collision → one link at 50%). Adaptive routing or packet spraying fixes the collision but delivers packets **out of order**, which the receiver must reassemble. Under load, ECN marks tell senders to slow (DCQCN); if congestion outruns that round-trip loop, PFC PAUSE kicks in and can propagate into a storm or, worst case, a deadlock cycle. *(All of C3's pathologies live in this one hop.)*

### 8. Remote NIC → reassemble → HBM
The destination NIC validates the **rkey** against its protection domain, DMAs the payload straight into the peer's registered gradient buffer (GPUDirect again, in reverse), reassembles any out-of-order packets, and posts a CQE. The remote CPU does *nothing* — it's never interrupted.
- **Where it stalls:** **reassembly pressure** from step 7's spraying, or a registration/rkey problem on the receive side mirroring step 4.

### 9. The reduction, then back — and the barrier
NCCL sums the slices (or the switch does it in-network via **SHARP**), then AllGathers the averaged gradient back out so every rank has the identical result. Only when the *last* rank has the full reduced gradient does the barrier release and every GPU take its optimizer step in lockstep.
- **Where it stalls:** the **barrier is the `max`**. `step_time = max over ranks(finish_time)`. Whichever of steps 1–8 was slowest, on whichever rank, *is* the step time — for all N GPUs, every step, for the entire multi-week run.

> [!tip] The diagnostic reflex this builds
> When a step is slow, you don't guess — you localize the `max` down the stack in order: **Is a rank's compute late (straggler)? Is a buffer unregistered (MR miss)? Is the host bus starved (PCIe/NUMA)? Is a link degrading (pre-FEC BER)? Is the fabric congested (ECN/PFC)?** That ordered walk *is* the job. Each layer has its own counter; the skill is knowing which counter proves which hop.

---

## The step as a trace waterfall (diagram)

```mermaid
sequenceDiagram
    autonumber
    participant PY as PyTorch/CUDA
    participant NC as NCCL (collective plan)
    participant UC as UCX (transport pick)
    participant IB as libibverbs (WQE/CQE)
    participant PC as PCIe + GPUDirect
    participant NET as SerDes → leaf/spine/leaf → remote NIC
    participant PEER as Remote rank

    PY->>NC: gradient in HBM, call AllReduce
    Note over PY: STALL: straggler rank finishes kernels late
    NC->>UC: plan ReduceScatter+AllGather (ring/tree)
    Note over NC: STALL: barrier — 1 late rank ⇒ N idle ranks
    UC->>IB: choose NVLink / RDMA / shmem
    Note over UC: STALL: wrong/degraded transport, silent host-copy fallback
    IB->>PC: post WQE, ring doorbell
    Note over IB: STALL: memory-registration miss (pin syscall / stale page)
    PC->>NET: DMA HBM → NIC (no host bounce)
    Note over PC: STALL: PCIe ceiling / NUMA-cross starves the wire
    NET->>PEER: bytes on the wire
    Note over NET: STALL: degraded link (pre-FEC BER) · congestion (ECN/PFC) · reorder
    PEER-->>NC: reduced slice DMAed into peer HBM, CQE
    NC-->>PY: AllGather result back to every rank
    Note over PY,PEER: BARRIER: step_time = max over ALL ranks — slowest hop gates everyone
```

> [!note] Read it like your waterfall
> Every `Note over` is a span that can become the critical path. In your world the fix is "find the slow tool call and cache it." Here the fix is "find the slow *hop on the slow rank* and prove it with the right counter." Same instinct, one layer down.

---

## Answer for yourself (talking points)

> [!question] Walk one synchronous training step from CUDA to the wire and back. Name each layer.
> **CUDA** kernels produce the gradient in HBM → **NCCL** plans the AllReduce (ReduceScatter + AllGather) → **UCX** picks the transport (NVLink/RDMA/shmem) → **libibverbs** posts a WQE and rings the doorbell → **PCIe/GPUDirect RDMA** DMAs bytes out of HBM into the NIC → **SerDes/optics** put them on the link → **leaf→spine→leaf** across the fabric → **remote NIC** validates the rkey, DMAs into peer HBM, reassembles, posts a CQE → NCCL reduces and AllGathers the result back → the **barrier** releases when the *last* rank has it. `step_time = max over ranks`.

> [!question] It's a data-parallel step and it's 20% slower than last week. Where do you look, in order?
> Localize the `max` down the stack. (1) **Straggler rank** — is one GPU finishing kernels late (thermal throttle, ragged batch, ECC retries)? Compute-side, invisible to network counters. (2) **Memory registration** — cold registration cache or a swapped pinned page causing pin-syscall spikes. (3) **PCIe/NUMA** — is a NIC behind the wrong socket or an insufficient PCIe gen, starving a 400G link from the host side? (4) **Degraded link** — pre-FEC BER creeping on one lane while post-FEC still reads clean. (5) **Fabric congestion** — ECN mark rate / PFC pause duration / ECMP collision on a hot uplink. First rule out compute and host bus; *then* blame the network.

> [!question] Why does the barrier turn one slow GPU into N idle GPUs?
> Synchronous training can't take an optimizer step until every rank agrees on the averaged gradient, and NCCL enforces that as a hard barrier: no rank exits the AllReduce until all have contributed and received. So the collective's wall-clock is the *slowest* participant's finish time. A single straggler — even one that's slow for a purely local reason like thermal throttling — imposes its latency on all N ranks, every step. It's `Promise.all`: the whole batch waits on the one lagging call.

> [!question] The collective is slow but every per-link counter is clean. What's your prime suspect?
> Something *off* the fabric. Most likely a **straggler rank** (late compute — check GPU clocks, ECC error counts, batch balance) or the **PCIe/host path** (a **memory-registration miss** forcing pin syscalls, or a NIC on the wrong NUMA node starving the DMA). A clean fabric with a slow collective is the signature that the bottleneck is *above the wire* — in CUDA compute or on the PCIe bus — not on the link. This is the trap that separates a network-only thinker from someone who reasons across the whole stack.

> [!question] Where exactly does GPUDirect RDMA sit in the step, and what does it save?
> Between HBM and the NIC (step 5). Without it, the gradient goes HBM →(PCIe copy 1)→ host bounce buffer →(PCIe copy 2)→ NIC: two copies, two PCIe crossings, CPU orchestration. With GPUDirect the NIC DMAs *directly* out of HBM: one crossing, no host staging, no CPU. It saves PCIe bandwidth, memory bandwidth, latency, and a CPU core — and it's exactly the pair where, if it silently *fails* to engage, UCX falls back to the slow host copy and you get an unexplained per-pair slowdown.

> [!question] Map the AI collectives to the fan-out/gather you already build.
> **AllGather** = your gather: every worker ends up holding every worker's result. **AllReduce** = gather-then-merge-then-broadcast: everyone ends up with the *reduced* (summed/averaged) value — this is the gradient-sync op run every step. **ReduceScatter** = the map-side combine: each worker owns one slice of the merged result, then an AllGather stitches the slices back. The barrier at the end is `await Promise.all(...)`. The straggler is your monorepo build farm's slowest CI job gating the whole run.

> [!question] Why is "one degraded link" a business problem worth a whole team?
> In a ring AllReduce the data flows through *every* link in sequence, so the ring's throughput equals its **slowest** link's throughput. One link at 200G in a fabric of 400G links halves the communication phase — for *all* N ranks, every step, for a multi-week run. The slow link's cost is multiplied by N × millions of steps. On a sold-out cluster, a few percent of recovered throughput is directly monetizable, so a diagnostics team that finds the degrading transceiver *before* it's lost data (pre-FEC BER, not post-FEC) is a profit center, not overhead. That's the whole thesis of this job.

## Related
[[C2 - Data Movement and RDMA]] · [[C3 - Fabric Behavior Under Load]] · [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]
