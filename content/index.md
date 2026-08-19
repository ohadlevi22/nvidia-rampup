---
title: "NVIDIA Networking Diagnostics"
tags:
  - nvidia
  - networking
  - diagnostics
  - moc
  - interview-prep
role: 'Senior SWE - Networking Platforms, Diagnostics Tools & Performance'
req: JR2015633
---
<!-- nv-progress-dashboard -->

Ramp-up kit for the **Senior Software Engineer – Networking Platforms, Diagnostics Tools & Performance** role (Tel Aviv, JR2015633). Start with the Big Picture, learn how to study, then work the eight clusters and the deep dives. Keep the Glossary and the Diagrams open as references throughout.

> [!important] Read order
> **1.** [[00 - Big Picture - The AI Networking Ecosystem]] — start here; the story that makes everything else make sense (no jargon required). *(Optionally skim the Business & ecosystem layer, B1→B6, before or alongside it for the market/supply-chain context.)* **2.** [[Study Guidelines & Roadmap]] — how to study. **3.** Then the clusters C1→C8. **4.** The Deep dives (D1–D3 + the appended cluster sections) on the second pass. Keep [[Networking Diagnostics Glossary]] and [[Diagrams & Visual Maps]] open as references throughout.

> [!tip] How to use this vault
> The **questions are the deliverable**. Read the cluster note to *learn* the material, then close it and answer the "Answer for yourself" questions out loud, unprepared. Flip `[ ]` → `[x]` in the source map only when you can answer without notes.

## Orientation & core references
- [[00 - Big Picture - The AI Networking Ecosystem]] — **read first** · what this world is, why it's hard, what it's for, who the customers are
- [[Study Guidelines & Roadmap]] — how to study, sequence, time budget, self-test method
- [[Networking Diagnostics Glossary]] — every acronym and term, defined
- [[Diagrams & Visual Maps]] — the fabric map, data paths, stacks, all as diagrams

## Business & ecosystem layer (the down-the-stream context)
> [!note] Read this before **or alongside** the Big Picture
> Coming from up the stack (backend/systems), this is the "why this world exists / who the players are" layer — the market, the supply chain, and the moat that makes a networking-diagnostics role at NVIDIA matter. It's low-effort context, not a substitute for the clusters. Skim it early so the technical clusters land in a business frame.

- [[B1 - How a Chip Gets Built]] — from RTL to tape-out to silicon: how a GPU actually comes into existence
- [[B2 - From Chip to Rack to Cluster]] — how one die scales up to a rack (NVLink) and out to a cluster (the fabric)
- [[B3 - The Players and the Supply-Chain Map]] — TSMC, HBM, CoWoS, foundries, hyperscalers — who does what and where the bottlenecks are
- [[B4 - The Competitive and Protocol War]] — InfiniBand vs Ethernet/UEC, NVLink vs the alternatives, the standards fight
- [[B5 - The Customers Are the Threat]] — why the hyperscalers who buy the GPUs are also building their own silicon
- [[B6 - Why It Holds - the CUDA Moat]] — the software lock-in that keeps the whole ecosystem defensible

## Deep dives
> [!tip] Second-pass depth
> Three standalone deep-dive notes, plus appended `## Deep dive — …` sections inside existing clusters. Read the parent cluster first; return to the deep dive on your second pass for mechanism-level (Tier 2/3) depth.

- [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]] — why AI fabrics are rail-optimized, and the fat-tree vs dragonfly tradeoff
- [[D2 - CUDA to Fabric - A Training Step on the Wire]] — **capstone synthesis**: follow one training step from CUDA kernel down to bytes on the fabric and back
- [[D3 - Power and Cooling as Network Constraints]] — how power and cooling budgets shape topology, density, and optics choices

Appended deep-dive sections now living inside existing clusters:
- **C1** → `## Deep dive` on DPU/DOCA offload
- **C2** → `## Deep dive` on RDMA verbs + the Subnet Manager
- **C3** → `## Deep dive` on congestion internals + NCCL collectives
- **C4** → `## Deep dive` on optics failure modes
- **C7** → `## Deep dive` on the telemetry & counter surface

*(The [[Diagrams & Visual Maps]] note has also grown to 23 diagrams to cover the above.)*

## The eight clusters
| # | Cluster | Focus | Budget |
|---|---------|-------|--------|
| C1 | [[C1 - The Fabric Map]] | Orientation — do first | ~2h |
| C2 | [[C2 - Data Movement and RDMA]] | The conceptual core | ~8h |
| C3 | [[C3 - Fabric Behavior Under Load]] | The "Performance" in the title | ~6h |
| C4 | [[C4 - Physical Layer and Sideband]] | Your BSc differentiator | ~5h |
| C5 | [[C5 - Linux as the Debug Surface]] | They will probe this | ~6h |
| C6 | [[C6 - Python as a Systems Language]] | Your daily work | ~5h |
| C7 | [[C7 - The Actual Toolchain]] | Highest signal/hour | ~4h |
| C8 | [[C8 - Positioning]] | Load-bearing, decides outcome | — |

## Suggested sequence
0. **Business & ecosystem layer (B1→B6)** — skim before or alongside the Big Picture; cheap context, not a cluster substitute
1. **Big Picture** — the why, before the what
2. **C1** — orientation, cheap, unlocks everything
3. **C2 + C5** in parallel — deep conceptual core + hands-on surface
4. **C3** — builds directly on C2
5. **C7** — converts theory into "I've seen this"
6. **C4** — your differentiator, do when you have energy for detail
7. **C6** — spread across the whole period, home turf
8. **C8** — final week, but collect stories from day one
- **Deep dives (D1–D3 + the appended cluster sections)** — second-pass depth after the first read of the relevant cluster; save [[D2 - CUDA to Fabric - A Training Step on the Wire]] as the capstone that ties it all together

## Out of scope (don't burn time)
CUDA / GPU kernel programming · NCCL internals beyond "what it does" · writing kernel drivers from scratch · switch ASIC microarchitecture · LeetCode grinding *(this is a "debug this broken system" interview, not "invert this tree")*.
