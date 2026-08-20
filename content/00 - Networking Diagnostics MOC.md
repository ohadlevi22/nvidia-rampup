---
title: "NVIDIA Ecosystem — Map of Content"
tags:
  - nvidia
  - business
  - networking
  - moc
last_validated: 2026-08-20
---

# NVIDIA Ecosystem — Map of Content

The compact map. For explanations and time estimates, use the [[index|home page]]; for the full guided path, prerequisite graph, and cluster maps, use [[Reading Path & Map]].

```mermaid
flowchart TD
    START["START<br/>B0 · Business in One Page"] --> WHY["Big Picture<br/>workload → AI factory"]
    WHY --> VALUE["B1–B3<br/>silicon → system → ecosystem"]
    VALUE --> STRATEGY["B6 → B4 → B5 → B7<br/>moat → attacks → customers → scorecard"]
    STRATEGY --> CHOICE{"Need engineering depth?"}
    CHOICE -->|"No"| FINISH["FINISH<br/>E1 · Business Capstone"]
    CHOICE -->|"Yes"| TECH["C1–C7<br/>fabric → RDMA → load → physics → tools"]
    TECH --> DEEP["D1–D3<br/>selected deep dives"]
    DEEP --> FINISH
```

## The guided path

Grouped by curriculum stage, in canonical reading order. One line each — why read it. Full version, prerequisite graph, and cluster maps: [[Reading Path & Map]].

### Start Here

1. [[B0 - NVIDIA Business in One Page]] — the whole company on one page; start here and return before the capstone.
2. [[00 - Big Picture - The AI Networking Ecosystem]] — why synchronized workloads made the system, not the chip, the product.
3. [[Study Guidelines & Roadmap]] — how to study for recall and source-checking.

### Business Core

4. [[B1 - How a Chip Gets Built]] — the fabless model and where supplier dependence bites.
5. [[B2 - From Chip to Rack to Cluster]] — chip → NVL72 rack, and why power/cooling went critical-path.
6. [[B3 - The Players and the Supply-Chain Map]] — the ecosystem map and how to test a chokepoint claim.
7. [[B6 - Why It Holds - the CUDA Moat]] — the moat as a breakable software surface; read it before the attacks.
8. [[B4 - The Competitive and Protocol War]] — competition on three scales and the interconnect standards war.
9. [[B5 - The Customers Are the Threat]] — customers as complements and competitors; build-vs-buy silicon.
10. [[B7 - Strategy Risks and Scorecard]] — bets, risk register, and a quarterly scorecard.

### Technical Track

11. [[C1 - The Fabric Map]] — three scales up/out/across and the product taxonomy the track hangs on.
12. [[C2 - Data Movement and RDMA]] — moving bytes without host copies: verbs, kernel bypass, GPUDirect.
13. [[C3 - Fabric Behavior Under Load]] — how congestion and stragglers kill useful throughput.
14. [[C4 - Physical Layer and Sideband]] — how a marginal link fails before it goes down.
15. [[C5 - Linux as the Debug Surface]] — the Linux seams every counter is read through.
16. [[C6 - Python as a Systems Language]] — the hardware-facing Python diagnostics are built in.
17. [[C7 - The Actual Toolchain]] — the concrete tools and the four counter planes.

### Deep Dives

18. [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]] — the topology the fabric is wired into.
19. [[D2 - CUDA to Fabric - A Training Step on the Wire]] — one gradient reduction traced end-to-end.
20. [[D3 - Power and Cooling as Network Constraints]] — power/cooling as constraints on domain size and topology.

### Interview Prep

21. [[C8 - Positioning]] — role positioning and the story bank; depends on C6/C7, not the D-notes it follows.

### Finish

22. [[E1 - Business Familiarity Capstone]] — the closed-book capstone that proves the whole model.

## References and personal preparation

- [[Reading Path & Map]] — reading order, prerequisite graph, and cluster relation maps.
- [[Networking Diagnostics Glossary]]
- [[Diagrams & Visual Maps]]
- [[Sources & Freshness]]

> [!important] Completion rule
> Reading is input. The deliverable is the [[E1 - Business Familiarity Capstone]].
