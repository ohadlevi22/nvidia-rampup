---
title: "Study Guidelines & Roadmap"
tags:
  - nvidia
  - business
  - networking
  - study-plan
last_validated: 2026-08-20
---

# Study Guidelines & Roadmap

Part of [[00 - Networking Diagnostics MOC]]. This curriculum is optimized for **recall, explanation, and judgment**, not page completion.

## The guided path

Read in this order — it is canonical (from `chapters.json`) and deliberately non-obvious: the moat (B6) comes before the attacks on it (B4/B5), and positioning (C8) comes after the deep dives. One line each. The full version, the prerequisite graph, and the per-cluster maps live on [[Reading Path & Map]].

**Start Here**

1. [[B0 - NVIDIA Business in One Page]] — the whole company on one page; start here, return before the capstone.
2. [[00 - Big Picture - The AI Networking Ecosystem]] — why synchronized workloads made the system, not the chip, the product.
3. [[Study Guidelines & Roadmap|Study Guidelines & Roadmap (this page)]] — how to study for recall and source-checking.

**Business Core**

4. [[B1 - How a Chip Gets Built]] — the fabless model and where supplier dependence bites.
5. [[B2 - From Chip to Rack to Cluster]] — chip → NVL72 rack, and why power/cooling went critical-path.
6. [[B3 - The Players and the Supply-Chain Map]] — the ecosystem map and how to test a chokepoint claim.
7. [[B6 - Why It Holds - the CUDA Moat]] — the moat as a breakable software surface; read it before the attacks.
8. [[B4 - The Competitive and Protocol War]] — competition on three scales and the interconnect standards war.
9. [[B5 - The Customers Are the Threat]] — customers as complements and competitors; build-vs-buy silicon.
10. [[B7 - Strategy Risks and Scorecard]] — bets, risk register, and a quarterly scorecard.

**Technical Track**

11. [[C1 - The Fabric Map]] — three scales up/out/across and the product taxonomy the track hangs on.
12. [[C2 - Data Movement and RDMA]] — moving bytes without host copies: verbs, kernel bypass, GPUDirect.
13. [[C3 - Fabric Behavior Under Load]] — how congestion and stragglers kill useful throughput.
14. [[C4 - Physical Layer and Sideband]] — how a marginal link fails before it goes down.
15. [[C5 - Linux as the Debug Surface]] — the Linux seams every counter is read through.
16. [[C6 - Python as a Systems Language]] — the hardware-facing Python diagnostics are built in.
17. [[C7 - The Actual Toolchain]] — the concrete tools and the four counter planes.

**Deep Dives**

18. [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]] — the topology the fabric is wired into.
19. [[D2 - CUDA to Fabric - A Training Step on the Wire]] — one gradient reduction traced end-to-end.
20. [[D3 - Power and Cooling as Network Constraints]] — power/cooling as constraints on domain size and topology.

**Interview Prep**

21. [[C8 - Positioning]] — role positioning and the story bank; depends on C6/C7, not the D-notes it follows.

**Finish**

22. [[E1 - Business Familiarity Capstone]] — the closed-book capstone that proves the whole model.

## The study loop

1. **Preview:** read the chapter's questions first.
2. **Learn:** read once and redraw its main diagram.
3. **Close it:** answer aloud without notes.
4. **Explain a mechanism:** replace “it is faster” with why, where, and under which constraint.
5. **Check the source:** for any number, roadmap, customer claim, or regulation, verify the date and source class in [[Sources & Freshness]].
6. **Retest:** return 2–3 days later. Mark done only after cold recall.

## Recommended 3-week business path

| Week              | Chapters                            | Output                                                   |
| ----------------- | ----------------------------------- | -------------------------------------------------------- |
| **1 · Model**     | B0, Big Picture, B1, B2             | A five-minute platform explanation and chip→rack drawing |
| **2 · Ecosystem** | B3, B6, B4, B5                      | Supply map plus moat/competition debate                  |
| **3 · Judgment**  | B7, selected technical chapters, E1 | Balanced thesis, scorecard, and 15-minute capstone       |

Budget **14–18 hours** for the business core. Add **20–30 hours** for C1–C7 and selected deep dives.

## Self-test tiers

- **Tier 1 — Definition:** “What is NVLink?” You can state it.
- **Tier 2 — Mechanism:** “Why does scale-up improve workload economics?” You can trace the causal chain.
- **Tier 3 — Judgment:** “When could an open alternative win?” You can state tradeoffs, evidence, and what would change your mind.

For business familiarity, reach Tier 2 everywhere and Tier 3 in business model, moat, competition, and risks. For the diagnostics role, add Tier 3 in RDMA, congestion, physical layer, and isolation methodology.

## Two notebooks, even if they are one file

Maintain two sections:

### Durable model

Architecture, value chain, customer problem, competitive mechanism, and diagnostic reasoning. These change slowly.

### Current facts

Revenue, margin, product status, specifications, customer mix, regulations, and named partnerships. Every entry needs an **as-of date** and a source. Update this section after filings; do not rewrite the durable model every quarter.

## Anti-patterns

- Memorizing a product list without a customer problem.
- Treating NVIDIA marketing as neutral benchmarking.
- Calling every Data Center dollar “GPU revenue.”
- Guessing customer identities behind unnamed concentration figures.
- Treating a purchase announcement as installed, utilized capacity.
- Saying RDMA “requires zero packet loss”; reliable transports can recover loss, though loss can be extremely expensive.
- Blaming “the network” without separating workload, host, scale-up, scale-out, congestion, and physical layers.

## Final review

Before attempting E1, make sure you can:

- [ ] Explain what NVIDIA sells at six layers.
- [ ] Distinguish reportable segments from market-platform and product disclosures.
- [ ] Draw the supply and channel map.
- [ ] Explain the software and co-design moat without saying “lock-in” as the whole answer.
- [ ] Compare GPU, custom accelerator, and open-interconnect strategies fairly.
- [ ] Name the deployment constraints between an order and useful capacity.
- [ ] Give a bull case, bear case, disconfirming evidence, and scorecard.
- [ ] Trace one performance problem through technical and business impact.

Then complete [[E1 - Business Familiarity Capstone]].
