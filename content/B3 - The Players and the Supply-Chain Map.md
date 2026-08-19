---
title: "B3 · The Players and the Supply-Chain Map"
tags:
  - nvidia
  - networking
  - diagnostics
  - business
  - interview-prep
priority: context
---
# B3 · The Players and the Supply-Chain Map

Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]]. Builds on [[B1 - How a Chip Gets Built]] and feeds [[B4 - The Competitive and Protocol War]].

---

## The bridge from your world

You already read a dependency tree for a living. `npm ls`, a Maven dependency tree, `go mod graph` — you run them precisely to find the **transitive dep with a single maintainer**: the one un-forkable node that, if it breaks or goes hostile, gates your entire release. The log4j moment was exactly this — one library, one small volunteer team, and half the internet's release pipeline held hostage for a weekend. So you learned to audit for single points of failure, because the graph's *depth* is not the risk; its *thinnest node* is.

NVIDIA's bill of materials **is that dependency graph, drawn in silicon** — and several nodes have exactly one provider:

- **ASML** is the only source of **EUV** lithography scanners on Earth.
- **TSMC** is effectively the only source of advanced-node fabrication *and* advanced packaging at this volume.
- **HBM** is a three-vendor oligopoly with no fourth.

Reading this map is **supply-chain SCA (software composition analysis) for hardware**: walk the tree, find the single-maintainer packages, because that is precisely where the whole ecosystem's *throughput ceiling* and *geopolitical risk* live. A GPU is not gated by how many customers want one — it is gated by its thinnest supplier node, the same way your ship date is gated by the one dep you cannot fork.

> [!important] The one-line takeaway
> The AI-compute supply chain is a dependency tree with **single-maintainer packages you cannot fork**: ASML (sole EUV), TSMC (foundry + CoWoS-L packaging), and a three-vendor HBM oligopoly. Every GPU inherits all three chokepoints transitively — and so does every network you will diagnose.

---

## Learn it

### The life metaphor, made precise

| Software you know | Hardware chokepoint |
|---|---|
| A transitive dep with **one maintainer** | A tier with **one supplier** |
| You cannot fork it (no source, no substitute) | You cannot second-source it (no fab, no scanner) |
| `npm audit` / SCA flags it | This note flags it (🔴 below) |
| log4j: one library gates every release | ASML: one scanner gates every advanced chip |
| A registry everyone silently depends on | Japan's ~95% grip on **EUV** photoresist |

The move is identical: you do not fear the big, visible dependency (TSMC is the "React" of this graph — huge, but everyone watches it). You fear the *quiet, deep, single-source* node that nobody prices in until it fails.

### The full tier map (top of the tree → finished rack)

Read this top-to-bottom as a dependency chain: each tier depends on everything above it. 🔴 marks a **single-source / near-single-source chokepoint** — the un-forkable nodes.

| Tier | Function | Players | Chokepoint? |
|---|---|---|---|
| **Lithography** | EUV / DUV scanners | **ASML** (sole EUV source) | 🔴 **Only EUV vendor on Earth** |
| **Materials** | Photoresist, gases, CMP slurry | Tokyo Ohka Kogyo, JSR, Shin-Etsu | 🔴 Japan ~95% of EUV **photoresist** |
| **Fab tools** | Etch, deposition, metrology | Applied Materials, Lam Research, KLA, Tokyo Electron | 🟠 4-vendor oligopoly per step |
| **Foundry** | Wafer fab (N3, 4NP) | **TSMC** | 🔴 Only advanced-node fab at volume |
| **Packaging** | **CoWoS**-L interposer | **TSMC** | 🔴 ~60% of 2026 CoWoS capacity → NVIDIA |
| **Memory** | HBM3E / **HBM4** | **SK Hynix** (~62–66% of NVIDIA HBM4), Samsung, Micron | 🔴 3 vendors, no fourth |
| **Substrates** | **ABF substrate** carriers | Ibiden, Unimicron | 🟠 2-vendor concentration |
| **Optics** | Lasers, transceivers, CPO | Lumentum ($2B NVIDIA stake), Coherent, Fabrinet, Innolight | 🟠 Thin laser supply |
| **Signal integrity** | Retimers, **AEC**s, cables | Astera Labs, Credo, Amphenol, Luxshare | 🟢 Competitive |
| **Power & cooling** | PSU, liquid cooling | Delta Electronics, Vertiv, Boyd | 🟢 Competitive, capacity-limited |
| **Assembly** | Board + rack build (**OSAT**-style) | Foxconn, Quanta, Wistron, Wiwynn, Inventec | 🟢 Many **ODM**s |
| **CPU IP** | **Arm** architecture licence | Arm (NVIDIA acquisition failed 2020–22) | 🟠 Sole ISA licensor |

> [!note] Notation
> On first use I **bold** the acronym: **EUV** (extreme ultraviolet lithography), **DUV** (deep ultraviolet, the older/cheaper light source), **CoWoS** (Chip-on-Wafer-on-Substrate, TSMC's advanced packaging), **HBM** (high-bandwidth memory), **ABF substrate** (Ajinomoto Build-up Film — the organic carrier the package sits on), **OSAT** (Outsourced Semiconductor Assembly and Test), **AEC** (Active Electrical Cable — a copper cable with retimer silicon inside). See [[Networking Diagnostics Glossary]] for the networking-side terms.

### The chokepoints, one level deeper

**🔴 ASML — the chokepoint before the chokepoint.** Everyone says "TSMC is the bottleneck." True, but TSMC itself has a single-maintainer dep: the **EUV** scanner. ASML in the Netherlands is the *only* company that makes them — a ~$200M+ machine with a supply chain of its own (Zeiss optics, Cymer light source). So the real dependency edge is **ASML → TSMC → NVIDIA → every hyperscaler**. If you only audit one layer deep you miss it — exactly the log4j lesson, where the vulnerable node was two levels down the tree, not in your direct dependencies.

**🔴 Materials — Japan's ~95% grip on EUV photoresist.** This is the npm registry everyone silently depends on. **Photoresist** is the light-sensitive coating the EUV pattern is printed into; the chemistry fine enough for EUV comes almost entirely from three Japanese firms (Tokyo Ohka Kogyo, JSR, Shin-Etsu). It is deep, invisible, and un-forkable — you cannot "just make photoresist" any more than you can re-implement a crypto library over a weekend.

**🔴 TSMC — foundry *and* packaging, two chokepoints in one vendor.** TSMC is the only fab that fabricates the compute die at N3 *and* the only one doing **CoWoS**-L advanced packaging at scale. NVIDIA has booked ~**60% of TSMC's 2026 CoWoS capacity** — which means the number of top-end GPUs that can *physically exist* this year is set by a packaging slot count at one company, not by demand. (This is the master supply equation from [[B1 - How a Chip Gets Built]]: `CoWoS slots × HBM bits = GPUs/year`.)

**🔴 HBM — a three-vendor oligopoly.** The memory stacked next to the GPU comes from exactly three firms: **SK Hynix** (~62–66% of NVIDIA's **HBM4** by most analyst estimates — a wide spread, ~54% to ~70% depending on who is counting), Samsung, and Micron. There is no fourth. Memory bandwidth is the AI bottleneck (again, see [[B1 - How a Chip Gets Built]]), so this is a chokepoint on the exact resource that matters most — and it is an oligopoly, not a monopoly, which is the *slightly* healthier version of single-source.

**🟠 Optics — where your world starts.** This tier is the one the diagnostics job actually touches. Lasers and transceivers come from a thin set of vendors — Lumentum, Coherent, Fabrinet, Innolight — and NVIDIA de-risked it the way a company buys out a critical maintainer: a **$2B strategic investment in Lumentum** (March 2026) plus a multibillion-dollar laser-component purchase commitment, part of ~$4B across Lumentum + Coherent. That is NVIDIA looking at a thin node in its own dependency tree and *funding the maintainer* so the package never stalls. The optics you diagnose in [[C4 - Physical Layer and Sideband]] are the output of this tier.

**🟠 Signal integrity — the retimer/AEC layer.** As line rates hit 200G-per-lane the copper reach shrinks, so **AEC**s (active electrical cables, retimer silicon baked into the cable) and standalone retimers from Astera Labs, Credo, and Amphenol keep the signal alive. Healthily competitive today — worth knowing because it is adjacent to the physical-layer telemetry you would own.

**🟠 Arm — the sole ISA licensor.** The paired CPU (Vera) is **Arm**-architecture. NVIDIA tried to *buy* Arm outright (2020–22) and regulators blocked it — the clearest possible signal that NVIDIA itself viewed this as a dependency worth owning. It settled for a licence, i.e. it stayed a consumer of a package it could not acquire.

### Diagram 1 — the tiered supply chain, chokepoints in red

```mermaid
flowchart TB
    subgraph UPSTREAM["Upstream — deep, invisible, single-source"]
        ASML["🔴 ASML<br/>sole EUV scanner"]:::red
        RESIST["🔴 Photoresist<br/>Japan ~95% (TOK/JSR/Shin-Etsu)"]:::red
        TOOLS["🟠 Fab tools<br/>AMAT · Lam · KLA · TEL"]:::amber
    end
    subgraph CORE["Core silicon — the visible chokepoints"]
        TSMC["🔴 TSMC<br/>foundry (N3) + CoWoS-L packaging<br/>~60% of 2026 CoWoS → NVIDIA"]:::red
        HBM["🔴 HBM4 oligopoly<br/>SK Hynix ~62–66% · Samsung · Micron"]:::red
        ABF["🟠 ABF substrate<br/>Ibiden · Unimicron"]:::amber
    end
    subgraph SYSTEM["System build — competitive tiers"]
        OPTICS["🟠 Optics<br/>Lumentum ($2B stake) · Coherent · Fabrinet"]:::amber
        SI["🟢 Signal integrity<br/>Astera · Credo · Amphenol"]:::green
        PWR["🟢 Power & cooling<br/>Delta · Vertiv · Boyd"]:::green
        ASSY["🟢 Assembly / ODM<br/>Foxconn · Quanta · Wistron"]:::green
    end
    ARM["🟠 Arm CPU IP<br/>sole ISA licensor"]:::amber

    ASML --> TSMC
    RESIST --> TSMC
    TOOLS --> TSMC
    TSMC --> PKG["Finished GPU package"]:::hub
    HBM --> PKG
    ABF --> PKG
    ARM --> PKG
    PKG --> BOARD["HGX board / NVL72 rack"]:::hub
    OPTICS --> BOARD
    SI --> BOARD
    PWR --> BOARD
    ASSY --> BOARD
    BOARD --> CUST["5 hyperscaler customers"]:::cust

    classDef red fill:#c53030,color:#fff,stroke:#742a2a
    classDef amber fill:#d69e2e,color:#fff,stroke:#975a16
    classDef green fill:#38a169,color:#fff,stroke:#22543d
    classDef hub fill:#2b6cb0,color:#fff,stroke:#1a365d
    classDef cust fill:#805ad5,color:#fff,stroke:#44337a
```

### Diagram 2 — the chokepoint chain, annotated

The thin path that gates the entire industry — read it as a dependency edge list where the arrows are "cannot exist without":

```mermaid
flowchart LR
    A["🔴 ASML<br/>only EUV scanner"]:::red
    --> B["🔴 TSMC<br/>only advanced foundry<br/>+ ~60% CoWoS to NVIDIA"]:::red
    --> C["NVIDIA<br/>fabless architect"]:::hub
    --> D["~5 hyperscalers<br/>(who also build their own ASICs)"]:::cust
    H["🔴 HBM4 trio<br/>SK Hynix ~62–66%"]:::red --> C
    R["🔴 JP photoresist ~95%"]:::red --> B
    classDef red fill:#c53030,color:#fff,stroke:#742a2a
    classDef hub fill:#2b6cb0,color:#fff,stroke:#1a365d
    classDef cust fill:#805ad5,color:#fff,stroke:#44337a
```

> [!warning] Structural risks that flow straight from the map
> Every risk below is a *single-maintainer* risk — the un-forkable node made real:
> - **Single-foundry + single-packaging-process** dependency on TSMC / CoWoS-L.
> - **HBM oligopoly** — three suppliers, no fourth; a fire or yield miss at one moves the whole industry.
> - **Taiwan geopolitical concentration** — the foundry *and* packaging chokepoint sit on one island.
> - **Japan materials concentration** — ~95% of EUV photoresist from three firms.
> - **Power & grid capacity** becoming the binding deployment constraint (see [[B2 - From Chip to Rack to Cluster]] / D3).
> - **Customer concentration** — ~5 buyers who are each building their own silicon (the whole thesis of [[B4 - The Competitive and Protocol War]] and B5).

> [!tip] Why this matters for the interview
> When someone says "the supply chain is constrained," the *senior* answer names **which node** and **why it is un-forkable** — "it's CoWoS packaging slots at TSMC, and NVIDIA already booked ~60% of 2026, so it's a physical throttle, not a demand story." That is the same instinct as pointing at the one transitive dep gating a release instead of hand-waving "dependencies are hard." Naming the thin node *is* the skill.

---

## Answer for yourself (talking points)

> [!question] What is the single-maintainer analogy, in one breath?
> A transitive dependency with one maintainer that you cannot fork is a single-source supplier tier you cannot second-source. log4j gating every release = ASML gating every advanced chip. Audit for the thin node, not the deep tree.

> [!question] Name the three red chokepoints and why each is un-forkable.
> **ASML** — the only EUV scanner maker on Earth. **TSMC** — the only advanced-node foundry *and* the only CoWoS-L packager at volume (NVIDIA booked ~60% of 2026 capacity). **HBM** — a three-vendor oligopoly (SK Hynix ~62–66% of NVIDIA's HBM4, then Samsung, Micron) with no fourth entrant.

> [!question] Why is "chokepoint before the chokepoint" the sharp point?
> Because the naïve audit stops at TSMC. TSMC itself depends on ASML (EUV) and on Japanese photoresist (~95%). The real risk edge is two levels down — ASML → TSMC → NVIDIA — exactly like the log4j vuln living in a transitive, not a direct, dependency.

> [!question] What did the $2B Lumentum investment actually accomplish, in dependency-tree terms?
> NVIDIA spotted a thin node (optics/lasers) in its own BOM and *funded the maintainer* — a $2B stake plus a multibillion-dollar purchase commitment — so the package never stalls on laser supply. It is the hardware version of paying a critical open-source maintainer to keep the lights on.

> [!question] Where does the diagnostics job sit on this map, and why is that lucky?
> At the optics and signal-integrity tiers — Lumentum/Coherent transceivers and Astera/Credo AECs — which are the physical layer you inspect in [[C4 - Physical Layer and Sideband]]. It is the one part of the chain that is competitive (not single-source) *and* the part where a marginal component silently degrades a sold-out fabric — i.e. directly monetizable to diagnose.

> [!question] Given the map, what is NVIDIA's biggest structural risk?
> Pick a lane and defend it: **concentration** (foundry + packaging + Taiwan all one island) or **customer concentration** (~5 buyers all building their own ASICs). The map makes the case that NVIDIA is squeezed on *both* the supply side (single-source upstream) and the demand side (its customers are its competitors) — which is exactly the tension B4 and B5 explore.

---

## Related
[[00 - Networking Diagnostics MOC]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[B1 - How a Chip Gets Built]] · [[B4 - The Competitive and Protocol War]] · [[C4 - Physical Layer and Sideband]]
