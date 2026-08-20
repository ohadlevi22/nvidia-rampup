---
title: "D2 · CUDA to Fabric — A Training Step on the Wire"
tags:
  - nvidia
  - networking
  - diagnostics
  - deep-dive
budget: ~3h
priority: core
last_validated: 2026-08-20
---

# D2 · CUDA to Fabric — A Training Step on the Wire

_A representative trace that connects compute, NCCL, peer memory, RDMA, and the physical fabric. Read after C2 and C3._ Part of [[00 - Networking Diagnostics MOC]].

> [!abstract] TL;DR
> One synchronous gradient reduction is a **nine-step trace** from a CUDA buffer in HBM all the way to a remote rank and back: CUDA produces data → the framework schedules a collective → NCCL picks topology/transport → a verbs path posts work → GPUDirect RDMA avoids host staging → the NIC and link transmit → the routed fabric carries it → the destination NIC places it → the collective dependency completes. Every step has a characteristic way to stall, and **clean link counters can coexist with a slow collective** because the late dependency may live in compute, power, PCIe/NUMA, memory registration, topology selection, or software scheduling — above or beside the fabric. The [waterfall diagram](#the-map-one-collective-as-a-waterfall) is the map; the nine steps annotate it; the [ordered isolation plan](#-ordered-isolation-plan-collapsed) is the procedure you run when a previously baselined step gets slower.

> [!info] **Where you are:** Deep Dives · 19 of 22 — **Prerequisites:** [[C2 - Data Movement and RDMA|C2]], [[C3 - Fabric Behavior Under Load|C3]], [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]] — **Next:** [[D3 - Power and Cooling as Network Constraints|D3]]

> [!question] Why you care (from your world → this world)
> You already know how to read a **distributed request trace**: a request fans out into spans, each span is a hop or a dependency, and one slow span at the tail drags the whole trace's latency even when every other service looks healthy. A synchronous training step is the same shape. The "request" is one gradient AllReduce; the "spans" are the nine steps below; the "services" are CUDA, NCCL, the transport, the NIC, the fabric, and the remote rank. And just like a trace where the p99 is set by one straggler downstream call, a training step's wall-clock is set by the **slowest required rank** — `step_time ≈ max(rank time)`. The diagnostic discipline is identical to reading a flame graph: don't trust the aggregate ("the network looks fine"); walk the spans until you find the one that grew. This note gives you the span list and the order to walk it in.

## The skim path

The nine steps, one line each — read these top to bottom for the shape, then use the waterfall as the map and drop into any step for depth:

1. **CUDA produces data in GPU memory** — forward/backward kernels leave gradient buffers in HBM.
2. **The framework schedules a collective** — usually AllReduce for data-parallel gradient sync.
3. **NCCL selects topology and transport paths** — discovers GPUs/PCIe/NVLink/NICs and picks a transport (UCX is optional, not universal).
4. **A verbs path submits work** — queue pairs, registered memory, doorbells, completion queues.
5. **GPUDirect RDMA avoids host staging** — a PCIe peer path lets the NIC touch GPU memory directly.
6. **The NIC and physical link transmit** — packetize and drive SerDes lanes over DAC/AEC/optics.
7. **The routed fabric carries the traffic** — leaf/spine or rail-oriented, with ECMP/adaptive routing.
8. **The destination NIC places data** — validates keys/access and writes per the transport's completion semantics.
9. **The collective dependency completes** — NCCL finishes the algorithm; the framework respects stream/event dependencies before consuming the buffer.

> [!important] Scope
> This trace uses synchronous data-parallel gradient reduction as a teaching case. Real training can combine data, tensor, pipeline, and expert parallelism; NCCL transport and algorithms vary by topology, version, message size, and configuration.

## The map: one collective as a waterfall

This is the map the nine steps annotate. Read it once end to end, then let each numbered step below expand one of these arrows. The `Note over` lines are the *stall questions* — the same questions the per-step collapsibles answer in detail.

<div style="overflow-x:auto;">

```mermaid
sequenceDiagram
    participant FW as Framework/CUDA
    participant NC as NCCL
    participant TR as Internal transport / plugin
    participant NIC as NIC + peer DMA
    participant NET as Physical + routed fabric
    participant PEER as Remote rank

    FW->>NC: Collective on GPU buffer
    Note over FW: Late compute / power / workload?
    NC->>TR: Algorithm + topology + transport
    Note over NC,TR: Wrong path / poor overlap / plugin skew?
    TR->>NIC: Register memory + post work
    Note over TR,NIC: MR/QP/CQ / PCIe / GPUDirect?
    NIC->>NET: Packets on wire
    Note over NIC,NET: FEC / optics / congestion / routing?
    NET->>PEER: Place data through selected transport
    PEER-->>NC: Required progress/completion
    NC-->>FW: Stream dependency satisfied
```

</div>

Map the six participants back to the nine steps: **FW→NC** is steps 1–2, **NC→TR** is step 3, **TR→NIC** is steps 4–5, **NIC→NET** is step 6, **NET→PEER** is steps 7–8, and the two return arrows are step 9. Each step below annotates one arrow.

## 1. CUDA produces data in GPU memory

Forward and backward kernels run on CUDA streams and produce gradient buffers in HBM.

> [!note]- Possible stall — step 1
> One rank arrives late because of workload imbalance, GPU clocks, thermal/power limits, ECC behavior, or earlier pipeline work. The fabric can be perfectly healthy. This is the step that most often hands off to [[D3 - Power and Cooling as Network Constraints|D3]]: a rank that keeps throttling on power or temperature will keep arriving late, and no amount of fabric tuning fixes it.

## 2. The framework schedules a collective

The framework calls NCCL, often with AllReduce for data-parallel gradient synchronization. A bandwidth-efficient implementation can be viewed as reduce-scatter followed by all-gather, though NCCL may choose ring, tree, hierarchical, or other patterns.

> [!note]- Possible stall — step 2
> Algorithm/topology mismatch, late ranks, poor overlap, or a dependency that serializes compute and communication.

## 3. NCCL selects topology and transport paths

NCCL discovers GPUs, PCIe, NVLink, NICs, and network paths. It has internal peer-to-peer/shared-memory, InfiniBand-verbs, and socket transports and can load external network plugins.

**UCX** (Unified Communication X) is a portable communication framework that abstracts over transports (InfiniBand verbs, shared memory, TCP, and others) and picks one at runtime. It is a *possible* layer under NCCL — reached through a plugin/integration — **not a universal one**. NCCL's own built-in transports do not go through UCX. So if an environment uses UCX, inspect that path explicitly with its own diagnostics; otherwise do not draw it into the picture by habit, because assuming a layer that isn't there sends you debugging the wrong thing.

> [!note]- Possible stall — step 3
> Disabled peer access or GPUDirect, plugin/version skew, incorrect topology discovery, or an unexpected socket/host-staging path. Use NCCL topology and debug logs (for example `NCCL_DEBUG=INFO` with subsystem selection) to verify the selected path — the selected transport and algorithm are printed, so you can compare against a known-good run instead of guessing.

## 4. A verbs path submits work

When the selected network path uses RDMA verbs, NCCL's internal transport or a plugin creates queue pairs and registered memory, posts work requests, notifies the NIC through a doorbell mechanism, and polls completion queues.

Pinned/registered memory exists because an RDMA device cannot resolve an ordinary CPU page fault in the middle of DMA — the pages must be locked and their addresses handed to the NIC ahead of time. GPU-memory registration is the harder case. It relies on the **peer-memory / DMA-BUF path**: a kernel mechanism by which one device (the GPU) exports a buffer that another device (the NIC) can import and DMA into, without the CPU copying it. Historically this was NVIDIA's `nvidia-peermem`/`nv_peer_mem` kernel module; the mainline-kernel equivalent is **DMA-BUF**, where the GPU driver acts as the exporter and the RDMA driver as the importer. Either way, registering GPU memory for RDMA additionally depends on the CUDA peer-memory/DMA-BUF path being present, the drivers, device support, IOMMU/topology, and permissions — any one of which missing silently forces a slower fallback.

> [!note]- Possible stall — step 4
> Registration/cache misses, QP state or retry errors, receive-buffer starvation for two-sided operations, completion errors, or excessive software polling/serialization.

## 5. GPUDirect RDMA avoids host staging

GPUDirect RDMA enables a PCIe peer path between the NIC and GPU memory. Without it, a transport may stage through host memory (GPU → host DRAM → NIC, doubling the PCIe traffic and burning CPU and memory bandwidth); with it, the NIC can access registered GPU memory directly (GPU ↔ NIC).

Two platform mechanisms decide whether that peer path is even allowed:

- **ACS** (Access Control Services) is a PCIe feature that can force peer-to-peer transactions to be routed *up* to the root complex for translation/checking instead of taking the direct switch-local path. With ACS redirection enabled on the switch ports between NIC and GPU, "GPUDirect" traffic is quietly detoured through the root complex — still correct, but slower and higher-latency. Disabling ACS on the relevant path (a deliberate, security-aware choice) is a common enablement step.
- **IOMMU** (the I/O memory management unit; Intel VT-d / AMD-Vi) translates device addresses. Certain IOMMU modes interfere with peer-to-peer DMA or add translation overhead. Whether it helps or hurts depends on platform and mode, so it is something to *check*, not blindly disable.

**Root complex traversal** is the geometry underneath all of this. The root complex is the top of the PCIe tree that connects the CPU to the PCIe switches and devices. A NIC and GPU under the *same* PCIe switch can talk switch-locally; ones on *different* switches or different root complexes may have to route their peer transaction up toward the root complex (and possibly across a CPU-to-CPU link). That path length — not a fixed number — is what determines the real cost.

> [!note]- Possible stall — step 5
> Devices do not share a supported PCIe/root-complex topology, peer-memory support is absent, ACS/IOMMU settings interfere, or the NIC/GPU path has insufficient PCIe bandwidth. Do not memorize "exactly one versus two PCIe crossings." Root complexes, PCIe switches, GPUs, NICs, and platform wiring determine the actual traversals.

## 6. The NIC and physical link transmit

The NIC packetizes transport data and sends it through SerDes lanes over a DAC, AEC, or optical path.

> [!note]- Possible stall — step 6
> Negotiated speed/width below expectation, PCIe starvation, rising pre-FEC errors, FEC correction pressure, signal integrity, a dirty/lossy optical path, firmware issues, or a hard link event. This is the layer [[C4 - Physical Layer and Sideband|C4]] covers in depth — the counters that distinguish a marginal-but-correcting link from a failing one live here.

## 7. The routed fabric carries the traffic

Packets traverse the actual topology—often leaf/spine or a rail-oriented variant. ECMP, adaptive routing, or transport multipathing determines path use.

> [!note]- Possible stall — step 7
> Congestion, incast, ECN/DCQCN tuning, PFC pause propagation in lossless Ethernet mode, hot paths, oversubscription, reordering, or a topology/placement mismatch. This is [[C3 - Fabric Behavior Under Load|C3]]'s and [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]]'s territory: the routed topology you chose shapes exactly which of these can bite.

## 8. The destination NIC places data

The destination validates keys/access and places data according to the transport. With GPUDirect RDMA, the target can be registered GPU memory.

Completion semantics differ:

- a local completion says local work reached a defined transport stage;
- one-sided RDMA WRITE does not automatically create an ordinary completion on the remote CPU;
- SEND/RECV consumes a posted receive and produces a receive completion; and
- memory visibility/ordering can require API- and platform-specific synchronization.

Packet reordering behavior also depends on the transport and NIC configuration; do not assume every receiver "reassembles sprayed packets" in the same way.

## 9. The collective dependency completes

NCCL completes the selected reduction/distribution algorithm.

Some supported InfiniBand configurations can offload reductions with **SHARP** (Scalable Hierarchical Aggregation and Reduction Protocol). SHARP moves part of the reduction *into the switches*: instead of every rank shipping full gradient buffers around a ring, the switch tree aggregates partial results in-network, cutting the data that has to cross the fabric and the number of hops on the critical path. It is a real accelerator for AllReduce-style collectives, but it is **not present in every network** — it needs the right switches, firmware, and configuration — so its presence or absence changes both performance and where you look when a collective is slow.

The framework must respect **stream/event dependencies** before consuming the reduced buffer. On a CUDA stream, work is ordered; a CUDA *event* records a point on one stream that other streams (or the host) can wait on. NCCL's collective is enqueued as stream work, and the consuming compute kernel must not read the reduced buffer until the event marking "reduction complete" has been reached — that dependency is what makes the step *synchronous*. In a synchronous step, a late required rank delays dependent work across peers. Compute/communication overlap means `step_time = max(rank time)` is a helpful first model, not a complete performance equation.

> [!note]- Ordered isolation plan (collapsed)
> When a previously baselined step is slower, walk the waterfall in order — this is the same span-walk discipline from "Why you care," and it is exactly the procedure the diagnostic-case deliverable in [[E1 - Business Familiarity Capstone|E1]] asks you to reproduce:
>
> 1. **Change and scope:** what changed, and is the slowdown global, job-specific, node-specific, or rank-specific?
> 2. **Compute arrival:** compare rank timelines, clocks, power/thermal state, ECC, batch balance, and kernel duration.
> 3. **NCCL selection:** inspect topology/algorithm/transport logs and compare against the known-good run.
> 4. **Host/peer path:** verify GPU–NIC locality, PCIe generation/width/errors, GPUDirect activation, registration behavior, and NUMA placement.
> 5. **Physical health:** compare link speed, FEC/BER, lane/optic telemetry, and peer ends.
> 6. **Fabric behavior:** inspect per-port utilization, ECN/CNP, PFC, queue occupancy, routing balance, drops/retries, and topology.
> 7. **Controlled reproduction:** run point-to-point, collective, and workload tests at several sizes/scales to separate latency, bandwidth, topology, and application effects.

## Business interpretation

A slowdown reduces useful output from installed infrastructure and can affect workload cost, SLA, deployment acceptance, support cost, and future purchasing confidence. Diagnostics creates value by reducing time to root cause and recovering utilization.

Avoid the claim "every 1% recovered becomes NVIDIA revenue." The commercial impact depends on ownership, contracts, capacity, retention, and whether the result changes buying or utilization.

## How this connects

This note is the seam where the C-series parts become one story, and it feeds forward into the D- and E-series:

- **It threads the whole stack you have already read.** D2 pulls together [[C1 - The Fabric Map|C1]]'s stack, [[C2 - Data Movement and RDMA|C2]]'s verbs and GPUDirect, [[C3 - Fabric Behavior Under Load|C3]]'s collective-and-congestion behavior, [[C4 - Physical Layer and Sideband|C4]]'s physical link, and [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]]'s routed topology into a single trace — which is why it is placed *after* all of them.
- **"Clean counters, slow collective" is a cross-note discipline.** The idea that healthy link counters can coexist with a slow collective is [[C3 - Fabric Behavior Under Load|C3]]'s and [[C5 - Linux as the Debug Surface|C5]]'s method applied end to end: measure the dependency, not just the layer you suspect.
- **The isolation plan is a portfolio procedure.** The [ordered isolation plan](#-ordered-isolation-plan-collapsed) is the exact reproduction procedure the diagnostic-case deliverable in [[E1 - Business Familiarity Capstone|E1]] asks the reader to run and document.
- **Step 1 hands off to power and cooling.** A "late rank from power/thermal" in step 1 is where this trace connects forward to [[D3 - Power and Cooling as Network Constraints|D3]]: a throttling rank looks like a network problem but is a power/cooling constraint.

**Relation map:** D2 threads **C1 · C2 · C3 · C4 · D1** into one trace → isolation plan reproduces in **E1** → step-1 late rank continues into **D3**; discipline shared with **C5**.

> [!question] Check yourself
> - **Walk the trace without assuming UCX.** CUDA buffer → NCCL algorithm/topology → internal transport or plugin → verbs when selected → NIC/GPUDirect peer path → physical/routed fabric → destination placement → NCCL/framework dependency. Where in that chain does UCX *only sometimes* appear, and how would you confirm it?
> - **Why can clean link counters coexist with a slow collective?** The late dependency may be compute, power, PCIe/NUMA, registration, topology selection, or software scheduling above or beside the fabric — not on the wire.
> - **What exactly does GPUDirect RDMA save, and what can quietly defeat it?** It enables direct NIC↔GPU peer access and avoids host-memory staging and the associated CPU/memory traffic; ACS redirection, IOMMU mode, or a cross-root-complex topology can detour or slow that peer path even when it is "enabled."
> - **Why is a local completion not the same as remote application visibility?** Completion meanings depend on the operation and transport, and memory ordering/visibility can require separate remote notification or synchronization.
> - **Given `step_time ≈ max(rank time)`, which of the nine steps would you probe first for a single slow rank, and why?** (Hint: scope first — is it one rank, one node, or global?)

## Answer for yourself

> [!question] Walk the trace without assuming UCX.
> CUDA buffer → NCCL algorithm/topology → internal transport or plugin → verbs when selected → NIC/GPUDirect peer path → physical/routed fabric → destination placement → NCCL/framework dependency.

> [!question] Why can clean link counters coexist with a slow collective?
> The late dependency may be compute, power, PCIe/NUMA, registration, topology selection, or software scheduling above/beside the fabric.

> [!question] What exactly does GPUDirect RDMA save?
> It enables direct NIC↔GPU peer access and avoids host-memory staging and associated CPU/memory traffic; exact path length depends on platform topology.

> [!question] Why is a local completion not the same as remote application visibility?
> Completion meanings depend on operation/transport, and memory ordering/visibility can require separate remote notification or synchronization.

## Primary sources

- [NCCL user guide](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/) and [NCCL network plugin selection](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/env.html#nccl-net-plugin).
- [GPUDirect RDMA documentation](https://docs.nvidia.com/cuda/gpudirect-rdma/).
- [RDMA Aware Networks Programming User Manual](https://docs.nvidia.com/rdma-aware-networks-programming-user-manual-1-7.pdf).

## Related

[[C1 - The Fabric Map]] · [[C2 - Data Movement and RDMA]] · [[C3 - Fabric Behavior Under Load]] · [[C4 - Physical Layer and Sideband]] · [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]]

---

**← Previous:** [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]] · **Next:** [[D3 - Power and Cooling as Network Constraints|D3]] →
