---
title: "Reading Path & Map"
tags:
  - nvidia
  - business
  - networking
  - reference
  - moc
last_validated: 2026-08-20
---

# Reading Path & Map

The spine of the whole site: the exact order to read in, why each note earns its place, and how every piece connects. Keep this open in a second tab. Part of [[00 - Networking Diagnostics MOC]].

> [!tip] One rule
> Read in the numbered order below. It is deliberately **not** alphabetical or code-ordered — the moat (B6) comes before the attacks on it (B4/B5), and positioning (C8) comes after the deep dives. Trust the order.

## The recommended reading path

_Chapter order is canonical (from `chapters.json`). One line each: why it earns its place._

**Start Here**

1. [[B0 - NVIDIA Business in One Page]] — the whole company on one page: product vs platform, who pays, the flywheel. Start here, return before the capstone.
2. [[00 - Big Picture - The AI Networking Ecosystem]] — why synchronized AI workloads made the *system*, not the chip, the product.
3. [[Study Guidelines & Roadmap]] — how to study this: recall loops, source checks, and what the capstone expects.

**Business Core**

4. [[B1 - How a Chip Gets Built]] — the fabless model end-to-end (design → foundry → HBM → packaging) and where supplier dependence bites.
5. [[B2 - From Chip to Rack to Cluster]] — the jump from selling a chip to designing the NVL72 rack, and why power/cooling became critical-path.
6. [[B3 - The Players and the Supply-Chain Map]] — the full ecosystem map upstream → NVIDIA → channel → demand, and how to test a claimed chokepoint.
7. [[B6 - Why It Holds - the CUDA Moat]] — the CUDA moat as a large-but-breakable software surface. Read the moat **before** the attacks on it.
8. [[B4 - The Competitive and Protocol War]] — competition across three scales and the interconnect protocol war (NVLink/UALink, IB/Ethernet).
9. [[B5 - The Customers Are the Threat]] — customers as complements *and* competitors: concentration facts and build-vs-buy silicon.
10. [[B7 - Strategy Risks and Scorecard]] — turns B1–B6 into a thesis: four bets, a risk register, and a quarterly scorecard.

**Technical Track**

11. [[C1 - The Fabric Map]] — the fabric map: three scales up/out/across and the product taxonomy the whole track hangs on.
12. [[C2 - Data Movement and RDMA]] — how bytes move without host copies: RDMA verbs, kernel bypass, GPUDirect.
13. [[C3 - Fabric Behavior Under Load]] — why congestion and stragglers destroy useful throughput (PFC/ECN/DCQCN, collectives).
14. [[C4 - Physical Layer and Sideband]] — how a marginal link fails before it goes down: SerDes/PAM4, the BER/FEC hierarchy, optics.
15. [[C5 - Linux as the Debug Surface]] — the Linux seams every counter is read through (perf/ethtool/sysfs, NUMA, mlx5).
16. [[C6 - Python as a Systems Language]] — the hardware-facing dialect of Python diagnostics tools are built in (FFI, struct parsing, the GIL).
17. [[C7 - The Actual Toolchain]] — the concrete tools and the four counter planes that isolate each layer.

**Deep Dives**

18. [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]] — the topology the fabric is wired into and the ceiling it sets on every collective.
19. [[D2 - CUDA to Fabric - A Training Step on the Wire]] — one gradient reduction traced compute → NCCL → RDMA → fabric, each step tagged with its stall.
20. [[D3 - Power and Cooling as Network Constraints]] — why power and cooling are network constraints that cap domain size and topology.

**Interview Prep**

21. [[C8 - Positioning]] — role positioning and the interview story bank. Depends on C6/C7 — not on the D-notes it happens to follow.

**Finish**

22. [[E1 - Business Familiarity Capstone]] — the closed-book capstone: prove you can walk the business and one diagnostic end-to-end.

## How it all connects — the global map

The one picture behind the whole site: NVIDIA sells completed-workload economics, delivered by a co-designed platform, whose networking is the three scales — which move data (C2), buckle under load (C3), and bottom out in physics (C4). Topology (D1) and power (D3) constrain them; tooling (C5/C6/C7) observes them; diagnostics (C8) is the job, proven in the capstone (E1).

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    ECON["Completed-workload economics<br/>(what customers actually buy)"]:::biz
    PLAT["Co-designed platform<br/>compute + networking + software + systems"]:::biz
    BTRACK["Business moat & competition<br/>B-track"]:::biz
    C1["Three scales up/out/across<br/>C1 · Fabric Map"]:::tech
    C2["RDMA data movement<br/>C2"]:::tech
    C3["Fabric behavior under load<br/>C3"]:::tech
    C4["Physical layer & optics<br/>C4"]:::tech
    D1["Topology / rail-optimized<br/>D1"]:::deep
    D2["Training step on the wire<br/>D2"]:::deep
    D3["Power & cooling<br/>D3"]:::deep
    C5["Linux debug surface<br/>C5"]:::tool
    C6["Python-over-C tooling<br/>C6"]:::tool
    C7["Toolchain & telemetry planes<br/>C7"]:::tool
    C8["Diagnostics role & positioning<br/>C8"]:::role
    E1["Capstone<br/>E1"]:::done

    ECON -->|is delivered by| PLAT
    PLAT -->|defended by| BTRACK
    PLAT -->|networking realized as| C1
    C1 -->|moves data via| C2
    C2 -->|under load becomes| C3
    C3 -->|bottoms out at| C4
    D1 -->|pre-decides pathologies of| C3
    C2 -->|integrated into| D2
    C3 -->|integrated into| D2
    C4 -->|integrated into| D2
    D3 -->|caps domain size / topology| C1
    C5 -->|hosts| C7
    C6 -->|builds| C7
    C7 -->|is the daily work of| C8
    BTRACK -->|gives business reason for| C8
    C8 -->|proven in| E1
    classDef biz fill:#76b900,color:#fff,stroke:#4a7500
    classDef tech fill:#2b6cb0,color:#fff,stroke:#1a4a80
    classDef deep fill:#805ad5,color:#fff,stroke:#553c9a
    classDef tool fill:#4a5568,color:#fff,stroke:#2d3748
    classDef role fill:#d69e2e,color:#fff,stroke:#a06d1a
    classDef done fill:#dd6b20,color:#fff,stroke:#9c4221
```

</div>

## Reading order ≠ prerequisite order

The path above is the order to *read*. The graph below is the order concepts actually *depend on* each other. They agree almost everywhere — but diverge in two spots worth knowing, so a note never feels like it assumes something you haven't met:

- **C1 is assumed by B4.** The three scales (C1) are a prerequisite for the protocol war (B4), even though you read B4 first. B4 gives you just enough of the three scales inline; C1 is where they are made rigorous.
- **C8 reaches back past the D-notes.** Positioning (C8) depends on the toolchain (C6/C7), not on D1–D3 that sit before it in reading order. When C8 assumes tool fluency, that fluency came from C6/C7.

Both crossings are drawn as **thick edges** below.

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    B0["B0 · Business One Page"]:::biz
    BIG["Big Picture"]:::biz
    SG["Study Guidelines"]:::biz
    B1["B1 · Chip Built"]:::biz
    B2["B2 · Rack to Cluster"]:::biz
    B3["B3 · Supply Chain"]:::biz
    B6["B6 · CUDA Moat"]:::biz
    B4["B4 · Protocol War"]:::biz
    B5["B5 · Customers"]:::biz
    B7["B7 · Risks & Scorecard"]:::biz
    C1["C1 · Fabric Map"]:::tech
    C2["C2 · RDMA"]:::tech
    C3["C3 · Under Load"]:::tech
    C4["C4 · Physical Layer"]:::tech
    C5["C5 · Linux Surface"]:::tech
    C6["C6 · Python"]:::tech
    C7["C7 · Toolchain"]:::tech
    D1["D1 · Topology"]:::deep
    D2["D2 · Step on the Wire"]:::deep
    D3["D3 · Power & Cooling"]:::deep
    C8["C8 · Positioning"]:::role
    E1["E1 · Capstone"]:::done

    B0 --> BIG
    B0 --> B1
    B1 --> B2
    B0 --> B2
    B1 --> B3
    B2 --> B3
    B0 --> B4
    C1 ==>|assumed by| B4
    B0 --> B5
    B4 --> B5
    B5 --> B6
    B0 --> B6
    B4 --> B7
    B5 --> B7
    B6 --> B7
    B2 --> C1
    BIG --> C1
    C1 --> C2
    C2 --> C3
    C1 --> C3
    C3 --> C4
    C1 --> C4
    C2 --> C5
    C4 --> C5
    C5 --> C6
    C3 --> C7
    C4 --> C7
    C6 --> C7
    C7 ==>|reaches back past D-notes| C8
    SG --> C8
    C1 --> D1
    C3 --> D1
    C2 --> D2
    C3 --> D2
    D1 --> D2
    B2 --> D3
    C4 --> D3
    B7 --> E1
    B0 --> E1
    D2 --> E1
    classDef biz fill:#76b900,color:#fff,stroke:#4a7500
    classDef tech fill:#2b6cb0,color:#fff,stroke:#1a4a80
    classDef deep fill:#805ad5,color:#fff,stroke:#553c9a
    classDef role fill:#d69e2e,color:#fff,stroke:#a06d1a
    classDef done fill:#dd6b20,color:#fff,stroke:#9c4221
```

</div>

_Thick edges = prerequisites met later in reading order than in dependency order. Every other edge points the same way you read._

## Cluster relation maps

Each cluster has its own relation map on the diagrams page:

- **B (business):** [[Diagrams & Visual Maps#24. B-cluster — business relation map]]
- **C (technical):** [[Diagrams & Visual Maps#25. C-cluster — technical relation map]]
- **D (deep dives):** [[Diagrams & Visual Maps#26. D-cluster — deep-dive relation map]]

## Related

[[index|Home]] · [[00 - Networking Diagnostics MOC]] · [[Diagrams & Visual Maps]] · [[Networking Diagnostics Glossary]] · [[Sources & Freshness]]
