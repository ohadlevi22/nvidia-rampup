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

> [!abstract] TL;DR
> NVIDIA does not fight one competitor; it fights on **three fronts at once**, one per *scale*. **Scale-up** (accelerators inside a box, glued by NVLink) is defended against the open **UALink** and Ethernet-derived scale-up chips. **Scale-out** (nodes across a cluster) is served by NVIDIA's own InfiniBand *and* Spectrum-X Ethernet, challenged by the multi-vendor **Ultra Ethernet** stack. **Scale-across** (data-center to data-center) is Spectrum-XGS versus routed/deep-buffer Ethernet. The recurring axis is **vertically co-designed (NVIDIA) vs open/merchant (Broadcom + consortia)**. Neither model wins by definition — the strategic seam is **proof**: co-design earns its premium only when it improves *completed-workload* economics, and open standards earn theirs only when *interoperable products actually ship*.

**Where you are:** Business Core · 8 of 22 — **Prerequisites:** [[B0 - NVIDIA Business in One Page|B0]], [[C1 - The Fabric Map|C1]] — **Next:** [[B5 - The Customers Are the Threat|B5]]

> [!question] Why you care (from your world → this world)
> In networking diagnostics you already know that "who has the fastest switch" is the wrong question — you judge a fabric by tail latency, congestion behavior, failure isolation, and time-to-complete a real job. This note is that same instinct applied to a *market*. Every competitor here is making a bet about which layer to own and which to open up, and every bet is ultimately settled by measurement. The metrics you produce (utilization, congestion, drops, workload completion time) are literally the evidence that decides these strategy fights. Read this to see where your diagnostics work sits in the commercial map before B5 shows you that the customers themselves are becoming the competitors.

## The skim path

- **Competition has a shape: three scales, not one battlefield.** Scale-up, scale-out, scale-across — never compare a product from one row against a product from another.
- **The real axis is co-design vs open/merchant.** NVIDIA integrates the stack (chip → NIC → switch → DPU → software); the open camp (consortia + Broadcom-style merchant silicon) distributes it across vendors.
- **Nine named standards live on one grid** — the Mermaid map below places every one of them at its scale and its side.
- **NVLink Fusion is the clever move:** it opens NVIDIA's scale-up ecosystem to *partner* silicon without surrendering NVLink to a consortium — a direct answer to the B5 custom-silicon threat.
- **Raw switch capacity has stopped being a differentiator** — Tomahawk 6 and Spectrum-6 both hit 102.4 Tb/s-class. The fight moved to congestion, software, operations, and completion time.
- **The tiebreaker is proof, and proof is measured** — which is where diagnostics (and [[C3 - Fabric Behavior Under Load|C3]]) enter.

---

_Competition occurs at several boundaries: accelerator, scale-up link, scale-out network, software stack, and full system. "Open versus proprietary" is a useful lens, but no real product is purely one or the other._ Part of [[00 - Networking Diagnostics MOC]].

## Start with the three scales

The single most useful move is to stop thinking "NVIDIA vs everyone" and start thinking in **scales** — the distance the data has to travel and how tightly the endpoints are coupled. Each scale is a different physics problem, a different product, and a different competitor.

- **Scale-up** — accelerator-to-accelerator *inside* one tightly coupled system (a rack-scale "one big GPU"). Communication looks like memory access: load, store, atomics. Latency and bandwidth are extreme; the domain is small (tens of GPUs).
- **Scale-out** — node-to-node and rack-to-rack *across* one AI cluster. This is the classic network: many endpoints, switches, congestion control, routing.
- **Scale-across** — facility-to-facility / campus-to-campus, stitching multiple buildings into one training job while preserving performance over long distances.

| Scale            | Problem                                                           | NVIDIA position                                           | Open / merchant alternatives                                                     |
| ---------------- | ----------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Scale-up**     | Accelerator-to-accelerator inside a tightly coupled system        | NVLink + NVLink Switch; NVLink Fusion for partner silicon | UALink; Ethernet-derived scale-up products such as Tomahawk Ultra                |
| **Scale-out**    | Node/rack communication across one AI cluster                     | Quantum InfiniBand and Spectrum-X Ethernet                | Ultra Ethernet, RoCE stacks, Broadcom/Arista/Cisco and other Ethernet ecosystems |
| **Scale-across** | Connect facilities/campuses while preserving workload performance | Spectrum-XGS Ethernet                                     | Deep-buffer/routed Ethernet platforms from multiple vendors                      |

Do not compare products from different rows as if they are substitutes. NVLink and InfiniBand solve different communication boundaries; Spectrum-X and Quantum are two NVIDIA scale-out choices, not rivals. This "three scales" framing is the **business** view of the same three scales that [[C1 - The Fabric Map|C1]] defines **technically** — if a term below feels thin, C1 is the reference.

## The competition grid

Everything in this note collapses onto one picture: the three scales as rows, NVIDIA's co-designed position versus the open/merchant alternative as columns, with all nine named standards placed at their scale and side.

<div style="overflow-x:auto;">

```mermaid
flowchart TB
    subgraph LEGEND[" "]
        direction LR
        NV["🟩 NVIDIA / co-designed"]
        OP["🟦 Open / merchant"]
    end

    subgraph SU["SCALE-UP · accelerator ↔ accelerator (in-box, memory-like)"]
        direction LR
        SU_NV["NVLink + NVLink Switch<br/><i>load/store GPU fabric</i>"]
        SU_FU["NVLink Fusion<br/><i>opens ecosystem to partner silicon</i>"]
        SU_OP["UALink<br/><i>open accelerator interconnect</i>"]
        SU_TU["Tomahawk Ultra<br/><i>Ethernet-derived scale-up</i>"]
    end

    subgraph SO["SCALE-OUT · node ↔ node (one cluster)"]
        direction LR
        SO_IB["Quantum InfiniBand<br/><i>purpose-built fabric</i>"]
        SO_SX["Spectrum-X Ethernet<br/><i>AI-tuned co-designed Ethernet</i>"]
        SO_UE["Ultra Ethernet (UET)<br/><i>multi-vendor open stack</i>"]
        SO_MS["Merchant Ethernet<br/><i>Broadcom / Arista / Cisco · RoCE</i>"]
    end

    subgraph SA["SCALE-ACROSS · facility ↔ facility (campus)"]
        direction LR
        SA_NV["Spectrum-XGS Ethernet<br/><i>distance-preserving</i>"]
        SA_OP["Routed / deep-buffer Ethernet<br/><i>multi-vendor WAN-class</i>"]
    end

    SU --> SO --> SA

    classDef nvidia fill:#c8e6c9,stroke:#2e7d32,color:#1b5e20;
    classDef open fill:#bbdefb,stroke:#1565c0,color:#0d47a1;
    classDef legend fill:#ffffff,stroke:#999,color:#333;
    class SU_NV,SU_FU,SO_IB,SO_SX,SA_NV nvidia;
    class SU_OP,SU_TU,SO_UE,SO_MS,SA_OP open;
    class NV,OP legend;
```

</div>

Read it left-to-right per row (NVIDIA-owned on the green side, open/merchant on the blue side) and top-to-bottom by scale. NVLink Fusion sits deliberately in the middle of the scale-up row: it is green (NVIDIA keeps ownership) but reaches toward the blue side (partners plug in). That single hybrid position is the strategic story of the whole note.

## Front 1 — scale-out: InfiniBand, Spectrum-X, and Ultra Ethernet

**Role in one line:** the node-to-node cluster network, where NVIDIA fields *two* products and the open camp fields a whole consortium stack.

> [!note]- Product detail — InfiniBand, Spectrum-X, Ultra Ethernet
> **InfiniBand** is a purpose-built fabric with RDMA transports, credit-based link flow control, centralized subnet management, and an established HPC/AI ecosystem. **RDMA** (Remote Direct Memory Access) lets one node write into another's memory without involving the remote CPU; **credit-based flow control** means a sender may only transmit when the receiver has advertised buffer space, so the fabric is lossless by design. NVIDIA controls a large portion of this end-to-end stack through the Mellanox acquisition.
>
> **Spectrum-X Ethernet** is NVIDIA's Ethernet platform for AI workloads, combining Spectrum switches, ConnectX/SuperNICs, BlueField DPUs, and software/telemetry. Its business proposition is not "Ethernet always equals InfiniBand"; it is that customers can retain Ethernet-ecosystem compatibility while buying a tuned, co-designed NVIDIA implementation.
>
> **Ultra Ethernet** is the open counter. The Ultra Ethernet Consortium (UEC) released its 1.0 specification in 2025. It defines a broad stack: the **Ultra Ethernet Transport (UET)** — a new transport layer that adds RDMA-style semantics, multipathing, and modern congestion control on top of standard Ethernet — plus APIs/software integration, congestion behavior, multipathing/packet spraying, reliability features, and link/physical enhancements. Link-layer retry and credit-based flow control are among the mechanisms, but reducing the spec to three features understates it. Its strategic *promise* is interoperability and a multi-vendor ecosystem; its strategic *burden* is execution — a spec must become shipping, interoperable adapters, switches, software, management, and production references.

## Front 2 — scale-up: NVLink, NVLink Fusion, and UALink

**Role in one line:** the in-box "one big GPU" fabric — NVIDIA's tightest moat, and the one the open camp most wants to pry open.

> [!note]- Product detail — NVLink, NVLink Fusion, UALink
> **NVLink** provides high-bandwidth, low-latency GPU communication with load/store-style memory access and NVLink Switch fabrics. NVIDIA's current Vera Rubin NVL72 material describes 72 GPUs joined into a single all-to-all scale-up domain — the whole rack behaving as one accelerator.
>
> **NVLink Fusion** lets partners integrate semi-custom CPUs or accelerators into NVIDIA's NVLink ecosystem. It expands the ecosystem *without* turning NVLink into a consortium-owned open standard — NVIDIA keeps the keys. Strategically it is the answer to customers who want their own custom silicon but still value NVIDIA's scale-up/networking infrastructure; that is exactly the tension [[B5 - The Customers Are the Threat|B5]] develops, so read the two as a pair.
>
> **UALink** is the open accelerator interconnect — the scale-up analogue to Ultra Ethernet. The 200G 1.0 specification supports load, store, atomic, and DMA-style operations across up to 1,024 accelerator endpoints. The consortium has since published additional common, data-link/physical, management, and chiplet specifications. As of this validation date the open question is production-ecosystem maturity, not whether a PDF exists.

## Front 3 — merchant silicon and full-stack systems

**Role in one line:** the *business-model* fight underneath all three scales — sell chips to everyone (merchant) versus sell the whole coordinated stack (co-designed).

> [!note]- Product detail — merchant silicon vs vertical co-design
> Broadcom and other silicon suppliers sell switch and connectivity chips into OEM, network-vendor, and white-box ecosystems. **Merchant silicon** means the chip vendor sells components and lets others build the box — the opposite of a vertically integrated platform. This model can create broad distribution, multi-vendor choice, and rapid standard adoption. NVIDIA's model integrates more of the stack and can optimize across workload, NIC, switch, DPU, and software.
>
> Neither model wins by definition:
>
> | Merchant / open ecosystem                                                  | Vertically co-designed platform                                        |
> | -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
> | Choice, interoperability, potential pricing pressure, independent roadmaps | Coordinated roadmap, validated combinations, unified telemetry/support |
> | Integration burden distributed across vendors/operator                     | More dependence on one platform and its release cadence                |
> | Can innovate quickly at one layer                                          | Can optimize bottlenecks across layers                                 |
>
> Broadcom's **Tomahawk 6** and NVIDIA **Spectrum-6** both reach **102.4 Tb/s-class Ethernet switching** in current vendor material — and Broadcom's **Tomahawk Ultra** pushes merchant Ethernet into the *scale-up* row (hence its place on the grid above). Raw switch capacity is therefore *not* a sufficient strategic comparison. Look instead at latency distribution, congestion, software, topology, power, reliability, operations, workload completion time, availability, and price.

> [!note]- Packet spraying — previewed here, mechanized in [[C3 - Fabric Behavior Under Load|C3]]
> Ultra Ethernet's multipathing rests on **packet spraying**, so it is worth pinning the term down. Classic **ECMP** (Equal-Cost Multi-Path) usually hashes an entire *flow* onto one path — every packet of a connection follows the same route, so a single elephant flow can hot-spot one link while others sit idle. **Packet spraying** instead distributes the packets of one transport flow across *many* paths, improving link utilization and reducing hash-collision hotspots. The cost: packets now arrive out of order, so the receiver/transport must reorder them and preserve correctness — a real tax paid in NIC/transport complexity and buffering.
>
> It *resembles* L4 load balancing conceptually, but it is not simply "L4 load balancing": the per-packet timing, the reordering burden, the congestion feedback, and the NIC transport behavior are all different. Use the analogy to orient, then explain the actual mechanism. **[[C3 - Fabric Behavior Under Load|C3]] supplies the reordering-tax mechanism** (how the transport copes under load), and **[[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]]** supplies the multi-path topology packet spraying actually runs on.

## What the business decision looks like

A buyer evaluates:

- workload performance and tail behavior;
- accelerator and software portfolio;
- interoperability and vendor concentration;
- price, supply, and power;
- operational skills and installed network;
- telemetry, failure isolation, and support boundaries;
- migration cost and roadmap control.

The strategic seam is **proof**. Co-design has value only when it demonstrably improves completed-workload economics or operations. Open standards have value only when interoperable products actually ship and reduce integration/switching cost.

Diagnostics supports that proof by measuring utilization, congestion, failures, and workload completion time. It is *evidence* for product and customer decisions — not the sole foundation of NVIDIA's entire corporate moat (that moat is the subject of [[B6 - Why It Holds - the CUDA Moat|B6]]).

## How this connects

- **B4's three scales *are* C1's three scales.** This note is the commercial reading of the technical map — every product here is a bet placed on a boundary [[C1 - The Fabric Map|C1]] defines. If a scale confuses you as *business*, go read it as *fabric* first.
- **NVLink Fusion is the hinge into B5.** It is NVIDIA's pre-emptive answer to the custom-silicon threat, so [[B5 - The Customers Are the Threat|B5]] and this note's Front 2 are a matched pair — the threat and the countermeasure.
- **Packet spraying forward-references C3 and D1.** Previewed here as a strategy feature of Ultra Ethernet/UET; [[C3 - Fabric Behavior Under Load|C3]] gives the reordering-tax mechanism and [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]] gives the topology it depends on.
- **The whole "proof" argument leans on B6.** Co-design's premium is only defensible if the moat is real; [[B6 - Why It Holds - the CUDA Moat|B6]] is where that durability is argued.

**Relation map:**

```mermaid
flowchart LR
    B4["B4 · Competition &<br/>the three scales"]
    C1["C1 · The Fabric Map"]
    B5["B5 · Customers<br/>are the Threat"]
    B6["B6 · The CUDA Moat"]
    C3["C3 · Fabric Behavior<br/>Under Load"]
    D1["D1 · Topologies"]

    C1 -. "same 3 scales,<br/>technical view" .-> B4
    B4 -- "NVLink Fusion<br/>answers the threat" --> B5
    B4 -- "packet spraying →<br/>reordering tax" --> C3
    B4 -- "multipath needs<br/>the topology" --> D1
    B4 -. "co-design premium<br/>rests on the moat" .-> B6
```

## Answer for yourself

> [!question] InfiniBand versus Spectrum-X in one sentence?
> Both are NVIDIA scale-out platforms: InfiniBand is a purpose-built fabric, while Spectrum-X is an AI-tuned Ethernet stack for customers choosing the Ethernet ecosystem.

> [!question] What threatens NVLink?
> Open scale-up ecosystems such as UALink and merchant/Ethernet-derived designs (e.g. Tomahawk Ultra) can reduce dependence and broaden supplier choice — *if* they reach competitive, interoperable production systems.

> [!question] What is NVLink Fusion strategically?
> A way to let partner/custom silicon participate in NVIDIA's interconnect ecosystem without making NVLink a consortium-owned open standard.

> [!question] Why is "who has the biggest switch" a bad comparison?
> Because Tomahawk 6 and Spectrum-6 are already both 102.4 Tb/s-class — capacity has saturated as a differentiator, so the decision moves to congestion, tail latency, software, operations, and workload completion time.

> [!question] What would prove the open ecosystem is winning?
> Multiple interoperable production systems, strong software/management support, real workload economics, and sustained customer deployment — not member lists or specifications alone.

## Check yourself

> [!question] Can you place all nine standards on the grid from memory?
> Scale-up: NVLink, NVLink Fusion (NVIDIA) vs UALink, Tomahawk Ultra (open). Scale-out: InfiniBand, Spectrum-X (NVIDIA) vs Ultra Ethernet, merchant Ethernet (open). Scale-across: Spectrum-XGS (NVIDIA) vs routed/deep-buffer Ethernet (open). If you can draw the rows and sides, you have the note.

> [!question] Why does NVLink Fusion sit in the *middle* of its row rather than fully on NVIDIA's side?
> Because it is a deliberate hybrid: NVIDIA retains ownership (green) but lets partner silicon plug in (reaching toward blue). It answers the custom-silicon threat without opening the standard.

> [!question] What is the single tiebreaker between co-design and open, and who supplies it?
> Proof — measured evidence of completed-workload economics or shipped interoperability. Diagnostics (utilization, congestion, failures, completion time) supplies it.

## Primary sources

- [Ultra Ethernet 1.0 specification](https://ultraethernet.org/uec-1-0-spec).
- [UALink specifications](https://ualinkconsortium.org/specification/) and [UALink overview](https://ualinkconsortium.org/about-ualink/).
- [NVIDIA NVLink and NVLink Fusion](https://www.nvidia.com/en-us/data-center/nvlink/).
- [NVIDIA Spectrum-6](https://blogs.nvidia.com/blog/nvidia-spectrum-six-arrives-in-gigascale-ai-factories/) and [Spectrum-6 hardware specifications](https://networking-docs.nvidia.com/sn6000hw/specifications).
- [Broadcom Tomahawk Ultra](https://www.broadcom.com/company/news/product-releases/63341) — primary vendor description of merchant scale-up Ethernet.

## Related

[[B2 - From Chip to Rack to Cluster]] · [[B5 - The Customers Are the Threat]] · [[B6 - Why It Holds - the CUDA Moat]] · [[C1 - The Fabric Map]] · [[C3 - Fabric Behavior Under Load]]

---

**← Previous:** [[B6 - Why It Holds - the CUDA Moat|B6]] · **Next:** [[B5 - The Customers Are the Threat|B5]] →
