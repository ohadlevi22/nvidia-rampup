---
title: "C8 · Positioning"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-c8
  - positioning
  - interview-prep
priority: load-bearing
---

# C8 · Positioning

_Load-bearing. Do not skip. The technical prep gets you to the table; this decides the outcome._ Part of [[00 - Networking Diagnostics MOC]].

> [!warning] The technical clusters earn you the right to have this conversation. This cluster wins or loses the offer. Decide these answers **before** you talk to anyone — don't improvise them live.

## Decide these before you talk to anyone

### Why leave a TL role for IC?

Must be **affirmative**, never an escape. Interviewers hear the difference instantly.

- ✅ "I want to be back in the deep technical work, at the hardware/software boundary, building things with my own hands."
- ❌ "Management is tiring / political / not for me."
  Frame the move _toward_ mastery, not _away_ from management.

### Why NVIDIA / why networking / why diagnostics? (three separate answers)

- **NVIDIA:** the company where the network _is_ the compute; the codesigned platform is the most interesting systems problem in the industry right now.
- **Networking:** it's the current bottleneck of AI scale — the highest-leverage systems layer.
- **Diagnostics** (the one people fumble): I genuinely like **validation and root-causing** — the detective work of reconciling counters, telemetry, and physics into one true story. It sits at the intersection of every layer, so you never stop learning the whole system. Have a _real_ reason here.

### Do you want to manage again later?

Answer it **honestly for yourself first**. Then decide what you say. Don't let the question catch you unrehearsed.

### Level & comp

Know the **Senior SWE band** vs your current TL scope. Decide **before** the conversation whether a title/scope step is acceptable. Don't negotiate against yourself live.

### Story bank (collect from day one — see [[Study Guidelines & Roadmap]])

- [ ] **Performance-debugging** story (with numbers).
- [ ] **Root-cause-under-pressure** story.
- [ ] **Tool-I-built-that-others-adopted** story.
- [ ] **Cross-team-friction** story.
- [ ] **Real-failure-with-a-lesson** story.

### Reframe Deeper Dive in _their_ vocabulary

High-throughput, latency-sensitive, production-scale. Bring **actual numbers**: QPS, latency budgets (p99), data volume, fleet size. They respect numbers. Map "I ran a large-scale, latency-sensitive backend" → "I already think in the exact terms your fabric performance work needs."

### The AI-tooling pitch (your differentiator)

Diagnostics teams have enormous **test-infrastructure surface area**. Your Claude Code / a5c babysitter / loop-engineering work is a concrete edge almost no other candidate brings. Prep it as a **two-minute story with a throughput result** — e.g., "I built an agent-orchestrated pipeline that did X in Y time, replacing Z hours of manual work." Ties directly to [[C7 - The Actual Toolchain]]'s AI-tooling question.

### Name your gaps (confidence about gaps reads as senior)

- "I haven't written a production kernel driver. My PCIe knowledge is from my BSc and I've been actively refreshing it — here's what I re-learned in the last three weeks: [LTSSM, AER, x8-vs-x16 downtrain]."
  Hiding gaps reads as junior; owning them + showing you closed them reads as senior.

## Answer for yourself

> [!question] Why is your embedded/networking BSc an asset, not trivia? (a through-line, not an excuse)
> Through-line: "I started at the wire — SerDes, PCIe, signal integrity — then spent years building and leading high-throughput, latency-sensitive backend systems at scale. This role sits exactly on that seam: it needs someone who can reason from a PAM4 eye diagram _up_ to a stalled AllReduce, and from a customer's 'training is slow' _down_ to a clear-on-read counter. Most candidates have one half; I have the full stack, and diagnostics is where both halves are required at once."

> [!question] Honest version of what you'd miss as a TL, and what you'd gain?
> **Miss:** growing people, shaping team direction, the leverage of multiplying through others. **Gain:** depth and craft — being hands-on at the hardware boundary, personal technical mastery, and the specific satisfaction of _root-causing something no one else could_. Naming both honestly is more convincing than pretending you'd miss nothing.

> [!question] If offered the role at a level below your current scope, what would you say?
> Decide the number/threshold **now**. A composed answer: "Title matters less to me than the work and the trajectory; I'd want to understand the growth path and how scope expands. If the work is the deep technical problem I'm after and there's a clear path, a lateral title step is something I'd seriously consider — let's talk about the whole package." (Then know your actual walk-away line privately.)

> [!question] What do you want to be doing in three years, and does this move you toward it?
> Have a coherent arc: e.g., "Becoming the person who deeply understands NVIDIA's fabric end-to-end and builds the tooling the whole team relies on — and yes, this role is the direct on-ramp to that." Make it consistent with your IC-vs-management answer above; contradictions here are what interviewers probe.

## Questions to ask them (shows you already think like the team)

- [ ] Team size, and the split between **new-silicon bring-up** vs **sustaining** existing platforms.
- [ ] What fraction of the work is **field escalations** vs **planned development**?
- [ ] How much **C** is actually in the codebase, in practice?
- [ ] **Lab access**, hardware availability, on-call expectations.
- [ ] What does the **first six months** look like for a strong hire?
- [ ] How does the team decide **what to build next** — HW roadmap-driven or customer-pain-driven?

## Related

[[Study Guidelines & Roadmap]] · [[C7 - The Actual Toolchain]] · [[C1 - The Fabric Map]] · [[00 - Networking Diagnostics MOC]]
