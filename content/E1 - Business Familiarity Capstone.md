---
title: "E1 · Business Familiarity Capstone"
tags:
  - nvidia
  - business
  - capstone
  - self-test
budget: ~3h
priority: finish-here
last_validated: 2026-08-20
---

# E1 · Business Familiarity Capstone

> [!abstract] TL;DR
> This is the capstone self-test for the whole course: five deliverables — a 15-minute walkthrough, draw-the-ecosystem, twelve board questions, a diagnostic-case-as-business-case, and a scorecard refresh — plus a rubric.
> Do it **closed-book first**. The deliverables _are_ the test; only open the notes afterward, to repair the specific gaps they expose.

**Where you are:** Finish · 22 of 22 — **Prerequisites:** all of B + C + D (esp. [[B7 - Strategy Risks and Scorecard|B7]], [[B0 - NVIDIA Business in One Page|B0]], [[D2 - CUDA to Fabric - A Training Step on the Wire|D2]]) — **Next:** _(end — loop back to [[B0 - NVIDIA Business in One Page|B0]])_

_This is the endpoint. Do it closed-book first; use the notes only to repair gaps._ Part of [[00 - Networking Diagnostics MOC]].

## How to use this

Run all five deliverables **closed-book** in one sitting — say the answers aloud, draw the map on blank paper, write the scorecard from memory. Only when you finish do you go **open-book**, returning to the notes below to fill the exact gaps you hit. Re-test a week later; recognition is not recall.

> [!success] Definition of done
> You are familiar with NVIDIA's business when you can explain the company from workload → system → ecosystem → economics → risks, answer follow-ups without hiding behind acronyms, and identify which facts are time-sensitive.

## Deliverable 1 — the 15-minute walkthrough

Give this aloud, without notes:

1. **Customer problem (2 min):** Why accelerated computing exists; training versus inference; why workload output matters more than peak FLOPS.
2. **Platform map (3 min):** GPU/CPU, HBM, NVLink, scale-out networking, rack, software, and partner ecosystem.
3. **Business model (3 min):** What NVIDIA sells, who pays, direct versus indirect customers, and how a fabless company reaches the market.
4. **Moat and strategy (3 min):** CUDA/libraries, co-design, developer and partner ecosystem, cadence, and workload economics.
5. **Competition and risks (3 min):** AMD, custom silicon, open interconnects, concentration, supply, power, capital, and regulation.
6. **Your view (1 min):** One bullish mechanism, one bearish mechanism, and the metrics you would watch.

Record yourself. Any sentence containing “obviously,” “always,” “only,” or an unexplained acronym is a prompt to tighten the answer.

## Deliverable 2 — draw the ecosystem from memory

Start with a blank page and reproduce this shape, adding product and company examples:

```mermaid
flowchart LR
    SUPPLY["Tools · foundry · HBM<br/>packaging · assembly"] --> NV["NVIDIA platform<br/>compute · networking · software"]
    NV --> CHANNEL["Clouds · OEMs · ODMs<br/>integrators · distributors"]
    CHANNEL --> USERS["Labs · neoclouds · enterprises<br/>industries · sovereigns"]
    DEVELOPERS["Frameworks · ISVs · models<br/>developers · researchers"] <--> NV
    DEVELOPERS <--> USERS
    USERS --> CONSTRAINTS["Power · cooling · capital<br/>regulation · utilization"]
```

Then mark:

- where NVIDIA earns revenue;
- where it depends on partners;
- where a custom accelerator substitutes;
- where CUDA and libraries create pull;
- where networking multiplies compute value;
- where deployment can stall after an order is announced.

## Deliverable 3 — answer the board-level questions

Answer each in 60–90 seconds:

1. What business is NVIDIA in?
2. Why did Data Center become the center of gravity?
3. How is an NVL72 different strategically from selling a GPU?
4. Why is networking part of compute economics?
5. What does “fabless” improve, and what risk does it create?
6. Why is CUDA more than a programming language?
7. Which customers are also credible competitors, and why?
8. InfiniBand, Spectrum-X, Ultra Ethernet, NVLink, and UALink: which problem does each address?
9. How should gross margin change when the business shifts toward full systems?
10. Which three metrics would you update after the next earnings filing?
11. What could make announced AI infrastructure fail to become utilized capacity?
12. What evidence would falsify your view of NVIDIA's moat?

## Deliverable 4 — one diagnostic case as a business case

Use this prompt:

> A large training cluster is completing steps 8% slower than its acceptance baseline. Link health is mixed, the customer blames the network, and a software update landed last week. Explain the technical isolation plan **and** the business impact.

A complete response should connect:

- baseline and change control;
- compute, PCIe, NVLink, RDMA, fabric, optics, and collective layers;
- telemetry that separates congestion, physical degradation, topology, and application causes;
- idle accelerator time, customer economics, SLA/renewal risk, and proof of the co-design claim;
- the difference between recovering utilization and claiming new revenue.

## Deliverable 5 — refresh the scorecard

Open the latest NVIDIA 10-Q or 10-K and update a private copy of this table:

| Question                                                         | Current answer | Direction | Evidence                          |
| ---------------------------------------------------------------- | -------------- | --------- | --------------------------------- |
| How fast are Data Center and its customer submarkets growing?    |                | ↑ / → / ↓ | Filing                            |
| Is networking attach strengthening?                              |                | ↑ / → / ↓ | Filing / earnings materials       |
| What is happening to GAAP gross margin, and why?                 |                | ↑ / → / ↓ | Filing                            |
| Is customer concentration improving?                             |                | ↑ / → / ↓ | 10-K / 10-Q                       |
| Are inventory and supply commitments healthy relative to demand? |                | ↑ / → / ↓ | Filing                            |
| Are platform shipments and customer data centers on schedule?    |                | ↑ / → / ↓ | Primary announcements + filing    |
| Are custom silicon and open interconnects reaching production?   |                | ↑ / → / ↓ | Vendor/consortium primary sources |
| Has export-control exposure changed?                             |                | ↑ / → / ↓ | Filing / regulation               |

## Rubric

| Level              | Evidence                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| **Not yet**        | Recites product names but cannot connect them to customers, economics, or risks                    |
| **Familiar**       | Gives the 15-minute walkthrough, draws the map, and answers 9/12 board questions cleanly           |
| **Strong**         | Adds mechanisms, tradeoffs, and primary-source numbers; separates fact from inference              |
| **Operator-level** | Handles the diagnostic case, updates the scorecard, and states what evidence would change the view |

Do not mark this chapter done until you reach **Familiar** without notes. Re-test a week later; recognition is not recall.

## How this connects

This is the map back into the course. When a deliverable stalls, the gap tells you which note to reopen — that is the whole point of doing it closed-book first.

Each deliverable is a synthesis of specific notes. If one felt shaky:

- **Deliverable 2 — draw the ecosystem** reuses the shape from [[B3 - The Players and the Supply-Chain Map|B3]] and [[00 - Big Picture - The AI Networking Ecosystem|Big Picture]].
- **Deliverable 4 — the diagnostic case** reuses the ordered isolation plan from [[D2 - CUDA to Fabric - A Training Step on the Wire|D2]].

And the gap-to-note table:

| Gap                           | Return to                                                                                                                     |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Business model / financials   | [[B0 - NVIDIA Business in One Page]] · [[B7 - Strategy Risks and Scorecard]]                                                  |
| Supply chain                  | [[B1 - How a Chip Gets Built]] · [[B3 - The Players and the Supply-Chain Map]]                                                |
| Systems and networking value  | [[B2 - From Chip to Rack to Cluster]] · [[C1 - The Fabric Map]]                                                               |
| Competition                   | [[B4 - The Competitive and Protocol War]] · [[B5 - The Customers Are the Threat]]                                             |
| Software moat                 | [[B6 - Why It Holds - the CUDA Moat]]                                                                                         |
| Data movement and performance | [[C2 - Data Movement and RDMA]] · [[C3 - Fabric Behavior Under Load]] · [[D2 - CUDA to Fabric - A Training Step on the Wire]] |
| Fact freshness                | [[Sources & Freshness]]                                                                                                       |

## Finish

When you can complete the deliverables, you can fairly say:

> “I understand how NVIDIA turns accelerated workloads into a full-stack platform business, how the ecosystem delivers it, why networking and software matter to the economics, and which competitive, supply, deployment, and regulatory signals could change the story.”

---

**← Previous:** [[C8 - Positioning|C8]] · **Next:** _(you're done — revisit [[B0 - NVIDIA Business in One Page|B0]])_
