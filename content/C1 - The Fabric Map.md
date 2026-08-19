---
title: "C1 · The Fabric Map"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-c1
  - interview-prep
budget: ~2h
priority: do-first
---
# C1 · The Fabric Map

*Orientation. Do this first. ~2h. Everything else hangs off it.* Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]] diagrams 1–3.

## Learn it

### The three scales
This is the org chart of the whole product line. Memorize the split.

| Scale | Interconnect | Semantic | Unit | Product |
|---|---|---|---|---|
| **Scale-up** | NVLink 6 / NVSwitch | **memory** (load/store) | GPUs inside a rack (NVL72) | NVSwitch |
| **Scale-out** | InfiniBand *or* Ethernet | **message** (send/recv) | node-to-node | Quantum-X800 (IB) / Spectrum-6 (Eth) |
| **Scale-across** | Spectrum-XGS | message | DC-to-DC | Spectrum-XGS |

The semantic distinction is the key. Scale-up is *memory-semantic*: a GPU issues a load/store and the fabric fetches remote HBM as if it were local — no software message, no protocol handshake per access. Scale-out is *message-semantic*: you post a send/receive or an RDMA op; there's a queue, a completion, addressing. Memory-semantic is lower latency and tighter coupling but doesn't scale past a rack; message-semantic scales to tens of thousands of nodes.

### Product taxonomy (know each in one sentence)
- **ConnectX-9 SuperNIC** — the host network adapter; RDMA/RoCE/IB engine at the endpoint.
- **BlueField-4 DPU** — ConnectX-9 + Grace Arm cores on one card; runs its own OS, offloads networking/storage/security.
- **Quantum-X800** — InfiniBand switch (the premium, SM-managed, lossless-by-design fabric).
- **Spectrum-6** — Ethernet switch, 200G/lane PAM4; the Ethernet path for AI (Spectrum-X = Ethernet tuned for RDMA).
- **LinkX** — the cables and optics; the physical layer you diagnose in [[C4 - Physical Layer and Sideband]].

### The Rubin platform as codesign
Rubin GPU + Vera CPU + NVLink 6 Switch + ConnectX-9 + BlueField-4 + Spectrum-6 ship as a *codesigned* whole. "Codesign" is marketing, but technically it means: matched capabilities across the stack on a shared roadmap — e.g., the NIC's message rate, the switch's SHARP support, and NCCL's collective algorithms are tuned together so no layer is the surprise bottleneck. The diagnostic implication: a regression can live in *any* codesigned component, and they're versioned together.

### Software stack (who lives where)
`Firmware → driver (mlx5) → OFED/DOCA userspace → UCX → NCCL → framework`. Your tooling lives mostly at the **driver / userspace-verbs seam**, but must *observe* firmware counters below and NCCL-level symptoms above. See [[Diagrams & Visual Maps]] #3.

### What "diagnostics" actually covers (five products, five constraints)
1. **New-silicon bring-up** — nothing works yet; you can't trust any layer.
2. **Manufacturing/production test** — high throughput, pass/fail, cost-per-second-of-test matters.
3. **Field escalation debug** — one customer, one weird symptom, limited access.
4. **Continuous telemetry** — always-on, low-overhead, must not perturb the workload.
5. **Performance regression detection** — "20% slower than last week"; needs baselines.

### Team position
You sit **between** HW/FW/driver teams (upstream) and customers (downstream). You are the **translation layer** — turning a customer's "training is slow" into a HW/FW-actionable root cause, and turning silicon quirks into diagnosable signals.

## Answer for yourself (talking points)

> [!question] Draw the full path a gradient tensor takes from GPU A rack 1 → GPU B rack 2.
> See [[Diagrams & Visual Maps]] #2. GPU A HBM → NVLink 6 → NVSwitch (intra-rack) → ConnectX-9 NIC (via PCIe; GPUDirect avoids host copy) → LinkX optic → leaf switch → spine → leaf → LinkX → remote ConnectX-9 → NVLink/NVSwitch → GPU B HBM. Name every hop; each is a diagnostic point.

> [!question] If InfiniBand exists, why does NVLink exist?
> **Semantics, not just bandwidth.** NVLink is memory-semantic (load/store into remote HBM, cache-coherent-ish, no message protocol) → far lower latency and tighter coupling for the intra-rank sharing a training step needs. IB is message-semantic (post/complete, addressed) → scales out to thousands of nodes but with per-message overhead NVLink doesn't pay. You use NVLink where you can (in a rack) and IB where you must (across racks).

> [!question] NIC vs SuperNIC vs DPU — what can BlueField-4 do that ConnectX-9 can't?
> ConnectX-9 is a (super)NIC: a fast RDMA data-mover with fixed-function offloads. BlueField-4 adds **Grace Arm cores running an independent OS** → it can run infrastructure (virtual switching, storage target, security/firewall, telemetry) *isolated from the host*. A cloud provider cares because it moves tenant-untrusted infra off the host CPU onto a separate trust domain — isolation, offload, and a control point the tenant can't see.

> [!question] "My training run is 20% slower than last week." Which products could be at fault? First three questions?
> **Culprits:** any codesigned layer — a flapping LinkX cable, a NIC firmware change, a switch congestion event, an NVLink degradation, a driver/OFED update, or a workload/placement change. **First three questions:** (1) What changed? — firmware, driver, topology, code, scale. (2) Is it *all* ranks or specific ones? — localizes to a link/node vs global. (3) What does NCCL/`all_reduce_perf` show now vs the baseline, and do the per-link telemetry counters show errors or congestion? Establish "changed vs always-slow" and "local vs global" first.

> [!question] What does a switch diagnostic need that a NIC diagnostic doesn't?
> **No host CPU** to run on → must work in-band or via out-of-band management (BMC/rshim/console). **Massive fan-out** → per-port health across dozens/hundreds of ports, not one link. **In-band vs out-of-band access** — you may only reach it through the fabric it's part of (chicken-and-egg when the fabric is broken). And **co-packaged optics** on Spectrum-6 remove the swap-a-module escape hatch.

> [!question] Why is networking suddenly NVIDIA's second-biggest business? (one-minute answer)
> Because AI training turned the network into the compute. A frontier model is one synchronous job across tens of thousands of GPUs; the collective (AllReduce) runs every step, so fabric bandwidth and tail latency directly cap training throughput. GPUs got so fast that the interconnect became the bottleneck — so NVIDIA sells the *whole* codesigned system (Mellanox acquisition → InfiniBand + Spectrum + BlueField + NVLink), and networking scaled with the GPU business into a multi-billion-dollar line. It shows I understand the company's thesis, not just the JD.

## Related
[[C2 - Data Movement and RDMA]] · [[C7 - The Actual Toolchain]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[00 - Networking Diagnostics MOC]]

## Deep dive — DPU/DOCA offload model (BlueField vs host)

A **BlueField DPU** is a sidecar for the host, in the service-mesh sense you already deploy: it runs infrastructure — networking, storage, security, telemetry — in a separate trust domain on its own **Grace** Arm cores running its own OS, so the application CPU stays on business logic, the same reason you push TLS/routing/policy into an Envoy sidecar. **DOCA** is that sidecar's runtime SDK ('the CUDA of the DPU'). The offload design question — what runs on the DPU's Arm cores vs the host — is the same line you draw between the sidecar and the app: put it on the DPU when you want it isolated from tenant-untrusted code and off the host's critical path (the receptionist taking the calls so the CEO keeps working).

The [[#Product taxonomy (know each in one sentence)|product-taxonomy line]] above is the *what*. This section is the *where things run and how they fail* — the part a diagnostics engineer actually inspects.

### NIC → SmartNIC → DPU: the three rungs
The distinction is **who owns the control plane**, not raw speed.

| Rung | What it is | Programmable control plane? | Runs an OS you can log into? |
|---|---|---|---|
| **Foundational NIC** | Fixed-function adapter: checksum, RSS, maybe SR-IOV. The host driver drives everything. | No | No |
| **SmartNIC** | NIC + programmable *datapath* offload (**FPGA** or fixed-function flow engine). Accelerates packet processing but the host still owns the control logic. | Datapath only | No |
| **DPU** (BlueField) | SmartNIC **plus general-purpose Arm cores running a full OS** — a computer on the NIC that owns its own control plane. | Yes, full | **Yes** — the diagnostic difference |

The jump that matters for you is the last one: a **DPU** can run a control plane the host never sees. That is what turns "a faster NIC" into "a second, independent computer sitting on the host's PCIe bus" — with its own kernel, its own counters, its own failure modes, and its own attack surface. Everything below follows from that one fact.

### BlueField architecture — two engines on one card
Physically, BlueField fuses two things the primer's [[#Product taxonomy (know each in one sentence)|taxonomy]] lists separately:

- The **ConnectX** networking engine — the same RDMA/RoCE/InfiniBand data-mover that ships as the standalone [[C2 - Data Movement and RDMA|ConnectX SuperNIC]]. This is the *fast path*: wire-speed packet movement, RDMA transport, hardware flow steering. It is ASIC-fixed and does not run your code.
- A cluster of **Grace Arm cores** with their own DRAM, running a full Linux (NVIDIA's **DOCA-OS** / Ubuntu-based **BFB** image). This is the *slow path / control path*: it runs services, orchestration, policy, and anything you write.

Between them sits an internal switch (the **embedded Switch / eSwitch**) that steers traffic among three destinations: straight through to the host over PCIe, up to the Arm cores, or back out to the wire. **Deciding which traffic hits the Arm cores vs stays on the ConnectX fast path is the whole performance game** — a rule that accidentally routes bulk data through the Arm cores ("exception path" / "slow path punt") is one of the classic offload-gone-wrong signatures.

> [!note] The two-CPU mental model
> A BlueField host is **two computers**: the x86 host (tenant/application domain) and the Arm DPU (infrastructure domain), joined by PCIe and the eSwitch. They have separate kernels, separate `ethtool` counters, separate clocks, separate logs. Half of DPU diagnostics is just remembering which of the two computers you are actually looking at.

### What actually offloads (and onto which engine)
Not everything "offloads" the same way. Some work lands on the fixed ConnectX engine (free, wire-speed); some runs as software on the Arm cores (flexible, but costs Arm CPU). Knowing which is which is the offload model:

- **RDMA/RoCE transport** → ConnectX engine. Queue-pair processing, retransmission, congestion response ([[C2 - Data Movement and RDMA|DCQCN]]) execute in hardware. See [[C2 - Data Movement and RDMA]] for the verbs/QP machinery this accelerates.
- **Software-defined networking datapath** → ConnectX flow tables, *programmed by* Arm-side software. **OVS** (Open vSwitch) is the canonical case: the control plane (`ovs-vswitchd`) runs on the Arm cores; the megaflow/datapath rules are **offloaded into ConnectX hardware** via `TC-flower` / `ASAP²` so packets never touch the Arm CPU. When offload *fails*, those packets fall back to the Arm software datapath — visible as a spike in Arm CPU and a latency cliff.
- **Storage virtualization / NVMe-oF** → the DPU emulates a local NVMe drive to the host (**SNAP**), while the actual blocks live on remote **NVMe-oF** targets. The host thinks it has a disk; the DPU is doing network storage behind its back.
- **Security / encryption** → line-rate **IPsec/TLS** crypto on the ConnectX engine; stateful firewall and micro-segmentation policy on the Arm cores. Because this runs in the *infrastructure* trust domain, a compromised tenant host cannot see or disable it.
- **Telemetry** → the DPU is a measurement vantage point the host can't tamper with: per-flow counters, RoCE congestion events, and packet timestamps collected on the DPU and streamed out-of-band. This is the DPU-as-observer role that matters directly to a diagnostics tools team.

### The DOCA SDK surface
**DOCA** is to the DPU what CUDA is to the GPU: the layer you program the offloads through, so you are not writing raw firmware. The surface you'd name in an interview:

- **DOCA Flow** — program the ConnectX hardware flow/steering tables (the SDN datapath) from Arm-side code.
- **DOCA libraries** — Comch, DMA, RDMA, Crypto, Storage/SNAP, App Shield (host-memory introspection for security).
- **Built on DPDK + DOCA-OS** — under DOCA Flow sits **DPDK** poll-mode drivers and `rte_flow`; DOCA is the higher-level, BlueField-aware wrapper. When you drop below DOCA to debug, you land in DPDK and `TC-flower` territory (see the diagnostic angle below).
- **DPU offloaded to different generations** — the SDK is the stable contract across BlueField generations, the same codesign logic as the [[#The Rubin platform as codesign|Rubin platform]]: matched capability on a shared roadmap.

### Why cloud providers deploy it — multi-tenant isolation
The killer use-case, and the reason this is a first-class product line rather than a NIC feature: **move the entire infrastructure stack off the host CPU and into a domain the tenant cannot reach.** In a bare-metal cloud you rent a customer the *whole* x86 host — no hypervisor to hide behind. The DPU becomes the hypervisor's replacement: virtual switching, virtual storage, encryption, firewalling, and the cloud's control agents all run on the Arm cores, isolated from tenant code by a hardware trust boundary. Benefits, in the order a cloud architect ranks them: (1) **security isolation** — infra runs where a rooted tenant VM can't touch it; (2) **CPU reclamation** — the "datacenter tax" (~20–30% of host cores that used to run networking/storage) is handed back to the paying tenant; (3) **bare-metal performance with cloud manageability**. This is the deployment AWS Nitro pioneered and BlueField generalizes.

### The diagnostic angle — when the offload path misbehaves
This is the job. When "the offload is slow/broken," the failure hides *because* the work moved off the host — the host looks healthy while the DPU is on fire, or vice versa. What you inspect:

- **Two sets of counters, and cross-check them.** Host-side `ethtool -S` / `mlx5` counters describe what the host *thinks* it sent; DPU-side counters describe what the ConnectX engine and Arm datapath *actually* did. A gap between them localizes the fault to the PCIe/eSwitch seam. Don't trust one side alone.
- **Is traffic on the fast path or being punted to slow path?** The single most common offload pathology: flows that should be hardware-steered are falling back to the Arm software datapath. Signature = Arm cores pegged, throughput capped, latency up. Check `TC-flower` / `ASAP²` offload state — are rules actually *in hardware*, or only in software? (`tc filter show ... skip_sw` vs `skip_hw`; OVS `dump-flows` showing `offloaded:yes/no`.)
- **Log into the DPU's own OS.** The Arm side is reachable out-of-band via **rshim** (a management channel over PCIe/USB, independent of the data fabric — the same out-of-band principle as the switch BMC/console). When the datapath is broken you may *only* reach the DPU this way. From there: its `dmesg`, its `systemd` services, its DPDK/`doca` logs.
- **DPDK / flow-steering internals.** Below DOCA the datapath is DPDK poll-mode drivers and `rte_flow` rules programming the ConnectX steering tables. Offload bugs live here: a malformed flow rule, a table that's full (hardware flow-table exhaustion → silent software fallback), or a mismatch between the OVS control plane and the hardware it programmed.
- **Firmware/version skew across the two computers.** BlueField firmware, DOCA-OS image (BFB), and host `mlx5` driver version together — a mismatch is a codesign regression exactly like the ones in [[#What "diagnostics" actually covers (five products, five constraints)|field escalation debug]]. See [[C7 - The Actual Toolchain]] for the concrete tools (`mlxconfig`, `mst`, `flint`, DOCA telemetry) you'd reach for.

> [!question] A tenant reports their bare-metal instance's network throughput halved overnight, but the host CPU looks idle. Where do you look first, and why is "host CPU idle" a *clue* rather than a dead end?
> Idle host CPU is consistent with the work being where it belongs — on the DPU. Log into the DPU via rshim and check whether flows are still hardware-offloaded (`ASAP²`/`TC-flower` state, OVS `offloaded:yes`) or have fallen back to the Arm software datapath — look for pegged Arm cores and a full/exhausted hardware flow table. Cross-check host-side vs DPU-side counters to confirm the drop is at the offload seam, not the wire.

> [!question] Where exactly is the trust boundary in a BlueField deployment, and what does that buy a cloud provider that a SmartNIC can't?
> The boundary is between the x86 host (tenant domain) and the Arm cores (infrastructure domain), enforced in hardware via the eSwitch/PCIe seam — the tenant owns the host OS but cannot see or disable what runs on the DPU. A SmartNIC offloads the *datapath* but has no independent OS to host the control plane, so the cloud's infra logic still has to live somewhere the tenant can reach. The DPU gives bare-metal tenancy without surrendering the control point.

> [!question] Name one piece of work that belongs on the fixed ConnectX engine and one that belongs on the Arm cores — and explain what goes wrong if you put each on the other.
> RDMA/RoCE transport and line-rate crypto belong on ConnectX (wire-speed, no per-packet CPU); the OVS control plane / firewall policy belongs on the Arm cores (needs general compute and mutable state). Put bulk datapath on the Arm cores and you get the slow-path-punt latency cliff; try to run stateful control logic in the fixed engine and it can't — it has no general OS, which is the whole SmartNIC-vs-DPU line.
