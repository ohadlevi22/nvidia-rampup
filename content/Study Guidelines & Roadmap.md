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
