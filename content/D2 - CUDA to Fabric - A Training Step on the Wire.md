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

> [!important] Scope
> This trace uses synchronous data-parallel gradient reduction as a teaching case. Real training can combine data, tensor, pipeline, and expert parallelism; NCCL transport and algorithms vary by topology, version, message size, and configuration.

## 1. CUDA produces data in GPU memory

Forward and backward kernels run on CUDA streams and produce gradient buffers in HBM.

**Possible stall:** one rank arrives late because of workload imbalance, GPU clocks, thermal/power limits, ECC behavior, or earlier pipeline work. The fabric can be perfectly healthy.

## 2. The framework schedules a collective

The framework calls NCCL, often with AllReduce for data-parallel gradient synchronization. A bandwidth-efficient implementation can be viewed as reduce-scatter followed by all-gather, though NCCL may choose ring, tree, hierarchical, or other patterns.

**Possible stall:** algorithm/topology mismatch, late ranks, poor overlap, or a dependency that serializes compute and communication.

## 3. NCCL selects topology and transport paths

NCCL discovers GPUs, PCIe, NVLink, NICs, and network paths. It has internal peer-to-peer/shared-memory, InfiniBand-verbs, and socket transports and can load external network plugins.

**UCX is optional**, not a universal layer beneath NCCL. If an environment uses UCX through a plugin/integration, inspect that path; otherwise do not put it in the diagram by habit.

**Possible stall:** disabled peer access or GPUDirect, plugin/version skew, incorrect topology discovery, or an unexpected socket/host-staging path. Use NCCL topology and debug logs to verify the selected path.

## 4. A verbs path submits work

When the selected network path uses RDMA verbs, NCCL's internal transport or a plugin creates queue pairs and registered memory, posts work requests, notifies the NIC through a doorbell mechanism, and polls completion queues.

**Possible stall:** registration/cache misses, QP state or retry errors, receive-buffer starvation for two-sided operations, completion errors, or excessive software polling/serialization.

Pinned/registered memory exists because an RDMA device cannot resolve an ordinary CPU page fault in the middle of DMA. GPU-memory registration additionally depends on the CUDA peer-memory/DMA-BUF path, drivers, device support, IOMMU/topology, and permissions.

## 5. GPUDirect RDMA avoids host staging

GPUDirect RDMA enables a PCIe peer path between the NIC and GPU memory. Without it, a transport may stage through host memory; with it, the NIC can access registered GPU memory directly.

**Possible stall:** devices do not share a supported PCIe/root-complex topology, peer-memory support is absent, ACS/IOMMU settings interfere, or the NIC/GPU path has insufficient PCIe bandwidth.

Do not memorize “exactly one versus two PCIe crossings.” Root complexes, PCIe switches, GPUs, NICs, and platform wiring determine the actual traversals.

## 6. The NIC and physical link transmit

The NIC packetizes transport data and sends it through SerDes lanes over a DAC, AEC, or optical path.

**Possible stall:** negotiated speed/width below expectation, PCIe starvation, rising pre-FEC errors, FEC correction pressure, signal integrity, a dirty/lossy optical path, firmware issues, or a hard link event.

## 7. The routed fabric carries the traffic

Packets traverse the actual topology—often leaf/spine or a rail-oriented variant. ECMP, adaptive routing, or transport multipathing determines path use.

**Possible stall:** congestion, incast, ECN/DCQCN tuning, PFC pause propagation in lossless Ethernet mode, hot paths, oversubscription, reordering, or a topology/placement mismatch.

## 8. The destination NIC places data

The destination validates keys/access and places data according to the transport. With GPUDirect RDMA, the target can be registered GPU memory.

Completion semantics differ:

- a local completion says local work reached a defined transport stage;
- one-sided RDMA WRITE does not automatically create an ordinary completion on the remote CPU;
- SEND/RECV consumes a posted receive and produces a receive completion; and
- memory visibility/ordering can require API- and platform-specific synchronization.

Packet reordering behavior also depends on the transport and NIC configuration; do not assume every receiver “reassembles sprayed packets” in the same way.

## 9. The collective dependency completes

NCCL completes the selected reduction/distribution algorithm. Some supported InfiniBand configurations can offload reductions with SHARP; this is not present in every network.

The framework must respect stream/event dependencies before consuming the reduced buffer. In a synchronous step, a late required rank delays dependent work across peers. Compute/communication overlap means `step_time = max(rank time)` is a helpful first model, not a complete performance equation.

## Representative waterfall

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

## Ordered isolation plan

When a previously baselined step is slower:

1. **Change and scope:** what changed, and is the slowdown global, job-specific, node-specific, or rank-specific?
2. **Compute arrival:** compare rank timelines, clocks, power/thermal state, ECC, batch balance, and kernel duration.
3. **NCCL selection:** inspect topology/algorithm/transport logs and compare against the known-good run.
4. **Host/peer path:** verify GPU–NIC locality, PCIe generation/width/errors, GPUDirect activation, registration behavior, and NUMA placement.
5. **Physical health:** compare link speed, FEC/BER, lane/optic telemetry, and peer ends.
6. **Fabric behavior:** inspect per-port utilization, ECN/CNP, PFC, queue occupancy, routing balance, drops/retries, and topology.
7. **Controlled reproduction:** run point-to-point, collective, and workload tests at several sizes/scales to separate latency, bandwidth, topology, and application effects.

## Business interpretation

A slowdown reduces useful output from installed infrastructure and can affect workload cost, SLA, deployment acceptance, support cost, and future purchasing confidence. Diagnostics creates value by reducing time to root cause and recovering utilization.

Avoid the claim “every 1% recovered becomes NVIDIA revenue.” The commercial impact depends on ownership, contracts, capacity, retention, and whether the result changes buying or utilization.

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
