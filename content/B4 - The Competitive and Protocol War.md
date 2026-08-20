---
title: "B4 · Competition & the Interconnect Standards"
tags:
  - nvidia
  - business
  - networking
  - competition
budget: ~2h
priority: business-core
last_validated: 2026-08-20
---

# B4 · Competition & the Interconnect Standards

_Competition occurs at several boundaries: accelerator, scale-up link, scale-out network, software stack, and full system. “Open versus proprietary” is useful, but no real product is purely one or the other._ Part of [[00 - Networking Diagnostics MOC]].

## Start with the three scales

| Scale            | Problem                                                           | NVIDIA position                                           | Open / merchant alternatives                                                     |
| ---------------- | ----------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Scale-up**     | Accelerator-to-accelerator inside a tightly coupled system        | NVLink + NVLink Switch; NVLink Fusion for partner silicon | UALink; Ethernet-derived scale-up products such as Tomahawk Ultra                |
| **Scale-out**    | Node/rack communication across one AI cluster                     | Quantum InfiniBand and Spectrum-X Ethernet                | Ultra Ethernet, RoCE stacks, Broadcom/Arista/Cisco and other Ethernet ecosystems |
| **Scale-across** | Connect facilities/campuses while preserving workload performance | Spectrum-XGS Ethernet                                     | Deep-buffer/routed Ethernet platforms from multiple vendors                      |

Do not compare products from different rows as if they are substitutes. NVLink and InfiniBand solve different communication boundaries; Spectrum-X and Quantum are two NVIDIA scale-out choices.

## Front 1 — scale-out: InfiniBand, Spectrum-X, and Ultra Ethernet

### InfiniBand

InfiniBand is a purpose-built fabric with RDMA transports, credit-based link flow control, centralized subnet management, and an established HPC/AI ecosystem. NVIDIA controls a large portion of the end-to-end stack through the Mellanox acquisition.

### Spectrum-X Ethernet

Spectrum-X is NVIDIA's Ethernet platform for AI workloads, combining Spectrum switches, ConnectX/SuperNICs, BlueField, and software/telemetry. Its business proposition is not “Ethernet is always equal to InfiniBand”; it is that customers can retain Ethernet ecosystem compatibility while buying a tuned, co-designed NVIDIA implementation.

### Ultra Ethernet

The Ultra Ethernet Consortium released its 1.0 specification in 2025. It defines a broader stack that includes the Ultra Ethernet Transport, APIs/software integration, congestion behavior, multipathing/packet spraying, reliability features, and link/physical enhancements. Link-layer retry and credit-based flow control are among the mechanisms, but reducing the specification to three features understates it.

Ultra Ethernet's strategic promise is interoperability and a multi-vendor ecosystem. Its strategic burden is execution: specifications must become shipping, interoperable adapters, switches, software, management, and production references.

## Front 2 — scale-up: NVLink, NVLink Fusion, and UALink

### NVLink

NVLink provides high-bandwidth, low-latency GPU communication with load/store-style access and NVLink Switch fabrics. NVIDIA's current Vera Rubin NVL72 material describes 72 GPUs in an all-to-all scale-up domain.

### NVLink Fusion

NVLink Fusion lets partners integrate semi-custom CPUs or accelerators with NVIDIA's NVLink ecosystem. It expands the ecosystem without turning NVLink into a consortium-owned open standard. Strategically, it is an answer to customers that want custom silicon but still value NVIDIA scale-up/networking infrastructure.

### UALink

UALink is an open accelerator interconnect. The 200G 1.0 specification supports load, store, atomic, and DMA-style operations and up to 1,024 accelerator endpoints. The consortium has since published additional common, data-link/physical, management, and chiplet specifications. As of this validation date, the key question is production ecosystem maturity, not whether a PDF exists.

## Front 3 — merchant silicon and full-stack systems

Broadcom and other silicon suppliers sell switch and connectivity chips into OEM, network-vendor, and white-box ecosystems. This model can create broad distribution, multi-vendor choice, and rapid standard adoption. NVIDIA's model integrates more of the stack and can optimize across workload, NIC, switch, DPU, and software.

Neither model wins by definition:

| Merchant / open ecosystem                                                  | Vertically co-designed platform                                        |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Choice, interoperability, potential pricing pressure, independent roadmaps | Coordinated roadmap, validated combinations, unified telemetry/support |
| Integration burden distributed across vendors/operator                     | More dependence on one platform and its release cadence                |
| Can innovate quickly at one layer                                          | Can optimize bottlenecks across layers                                 |

Broadcom's Tomahawk 6 and NVIDIA Spectrum-6 both reach **102.4Tb/s-class Ethernet switching** in current vendor material. Raw switch capacity is therefore not a sufficient strategic comparison. Look at latency distribution, congestion, software, topology, power, reliability, operations, workload completion time, availability, and price.

## Packet spraying, accurately

Classic ECMP usually hashes a flow onto one path. Packet spraying can distribute packets from one transport flow across multiple paths, improving utilization and reducing hash collisions. The receiver/transport must handle reordering and maintain correctness.

It resembles load balancing conceptually, but it is not simply “L4 load balancing”: the timing, per-packet reordering, congestion feedback, and NIC transport behavior are different. Use the analogy to orient, then explain the actual mechanism.

## What the business decision looks like

A buyer evaluates:

- workload performance and tail behavior;
- accelerator and software portfolio;
- interoperability and vendor concentration;
- price, supply, and power;
- operational skills and installed network;
- telemetry, failure isolation, and support boundaries;
- migration cost and roadmap control.

The strategic seam is **proof**. Co-design has value only when it improves completed workload economics or operations. Open standards have value only when interoperable products ship and reduce integration/switching cost.

Diagnostics supports that proof by measuring utilization, congestion, failures, and workload completion time. It is evidence for product and customer decisions—not the sole foundation of NVIDIA's entire corporate moat.

## Answer for yourself

> [!question] InfiniBand versus Spectrum-X in one sentence?
> Both are NVIDIA scale-out platforms: InfiniBand is a purpose-built fabric, while Spectrum-X is an AI-tuned Ethernet stack for customers choosing the Ethernet ecosystem.

> [!question] What threatens NVLink?
> Open scale-up ecosystems such as UALink and merchant/ethernet-derived designs can reduce dependence and broaden supplier choice if they reach competitive, interoperable production systems.

> [!question] What is NVLink Fusion strategically?
> A way to let partner/custom silicon participate in NVIDIA's interconnect ecosystem without making NVLink a consortium-owned open standard.

> [!question] What would prove the open ecosystem is winning?
> Multiple interoperable production systems, strong software/management support, real workload economics, and sustained customer deployment—not member lists or specifications alone.

## Primary sources

- [Ultra Ethernet 1.0 specification](https://ultraethernet.org/uec-1-0-spec).
- [UALink specifications](https://ualinkconsortium.org/specification/) and [UALink overview](https://ualinkconsortium.org/about-ualink/).
- [NVIDIA NVLink and NVLink Fusion](https://www.nvidia.com/en-us/data-center/nvlink/).
- [NVIDIA Spectrum-6](https://blogs.nvidia.com/blog/nvidia-spectrum-six-arrives-in-gigascale-ai-factories/) and [Spectrum-6 hardware specifications](https://networking-docs.nvidia.com/sn6000hw/specifications).
- [Broadcom Tomahawk Ultra](https://www.broadcom.com/company/news/product-releases/63341) — primary vendor description of merchant scale-up Ethernet.

## Related

[[B2 - From Chip to Rack to Cluster]] · [[B5 - The Customers Are the Threat]] · [[B6 - Why It Holds - the CUDA Moat]] · [[C1 - The Fabric Map]] · [[C3 - Fabric Behavior Under Load]]
