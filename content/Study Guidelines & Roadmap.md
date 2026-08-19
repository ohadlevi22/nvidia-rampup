---
title: "Study Guidelines & Roadmap"
tags:
  - nvidia
  - networking
  - diagnostics
  - study-plan
  - interview-prep
---
# Study Guidelines & Roadmap

Part of [[00 - Networking Diagnostics MOC]].

## The one rule
You are not preparing to *recognize* answers; you are preparing to *produce* them cold. The interview is "here's a broken system, debug it," not multiple choice. So the study loop is:

1. **Read** the cluster note to build the model.
2. **Close it.** Answer the cluster's self-test questions out loud, as if to an interviewer, with no notes.
3. **Sketch.** If a question says "draw" or "trace," physically draw it. If you can't draw it, you don't know it.
4. **Mark** `[x]` in the source prep map only when step 2 was clean.
5. **Re-test cold** 2–3 days later. Spaced repetition beats re-reading.

## Your starting position (leverage it)
- **BSc embedded + networking** → C4 (Physical Layer) is your moat. Most Python-strong candidates can't touch SerDes, BER, PCIe LTSSM. Lean in.
- **Python-strong** → C6 is home turf; frame it as the *hardware-facing dialect* (ctypes, struct, mmap of BARs), not web Python.
- **Backend/systems TL** → you already think in latency budgets, telemetry, tail latency. Map your Deeper Dive experience into their vocabulary (see [[C8 - Positioning]]).

## Time budget (~36h core, spread over ~3 weeks)
```mermaid
gantt
    title Suggested 3-week ramp
    dateFormat  X
    axisFormat  %s
    section Week 1
    C1 Fabric Map (2h)        :a1, 0, 2
    C2 RDMA core (8h)         :a2, 2, 10
    C5 Linux surface (6h)     :a3, 2, 8
    section Week 2
    C3 Under load (6h)        :b1, 10, 16
    C7 Toolchain (4h)         :b2, 16, 20
    C4 Physical layer (5h)    :b3, 20, 25
    section Week 3
    C6 Python (5h, spread)    :c1, 0, 25
    C8 Positioning + stories  :c2, 22, 28
```

## Weaving in the business layer & deep dives
- **Business & ecosystem layer (B1→B6)** — treat as low-effort context, read early (before or alongside the Big Picture). Don't self-test it to Tier 3; it exists to give the technical clusters a market/supply-chain frame, and to arm you for "why does this role exist / where does NVIDIA make its money" conversation.
- **Deep dives (D1–D3)** — second-pass material. Do the first read of the relevant cluster, self-test it, *then* come back for mechanism-level depth. [[D2 - CUDA to Fabric - A Training Step on the Wire]] is the **capstone synthesis** — attempt it only once C2/C3 feel solid; being able to trace one training step from CUDA down to the wire and back is a Tier 3 demonstration.
- **Appended `## Deep dive` sections** inside C1 (DPU/DOCA), C2 (RDMA verbs + Subnet Manager), C3 (congestion internals + NCCL), C4 (optics failure modes), and C7 (telemetry & counters) — read these on the **second pass** through each cluster, to push from Tier 2 toward Tier 3 on your differentiators.

## Self-test tiers
Grade each answer honestly:
- **Tier 1 — Definition.** "What is DCQCN?" You can state it. *Table stakes.*
- **Tier 2 — Mechanism.** "*How* does DCQCN's control loop react, and how fast?" You can explain the causal chain. *This is where senior lives.*
- **Tier 3 — Judgment.** "Your DCQCN tuning made p99 worse. What did you change and why?" You have an opinion and a tradeoff. *This is what gets the offer.*

Aim for Tier 2 everywhere, Tier 3 in C2/C3/C4 (your differentiators).

## Story bank (start day one — see [[C8 - Positioning]])
Collect as you study; you'll pattern-match your own history onto their problems:
- [ ] A performance-debugging story (with numbers)
- [ ] A root-cause-under-pressure story
- [ ] A tool-I-built-that-others-adopted story
- [ ] A cross-team-friction story
- [ ] A real-failure-with-a-lesson story

## Red flags in your own answers
- "It's slower" without a **mechanism** → Tier 1 fail.
- Naming a tool without knowing **which field matters** → looks rehearsed.
- Blaming "the network" without an **ordered isolation plan** → junior tell.
- No **numbers** when describing your own past work → they respect numbers.

## Related
[[00 - Networking Diagnostics MOC]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]
