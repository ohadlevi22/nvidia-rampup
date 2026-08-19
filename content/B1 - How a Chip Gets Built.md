---
title: "B1 · How a Chip Gets Built"
tags:
  - nvidia
  - networking
  - diagnostics
  - supply-chain
  - interview-prep
budget: ~3h
priority: orientation
---
# B1 · How a Chip Gets Built

*Sand to GPU: fabless design, the TSMC foundry, the EUV chokepoint, CoWoS-L packaging, and HBM stacking — and why the number of GPUs that exist this year is set by a factory, not by demand.* Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]].

> [!tip] Why this note exists for you specifically. The rest of the kit is about moving bytes between chips. This one is about where the chip — and its memory bandwidth — physically comes from. Get this and the phrase "memory bandwidth is the bottleneck" stops being a slogan and becomes a supply chain you can point at.

---

## From your world → this world

In the world you already own, compute is **elastic**. You need more throughput, you spin up more replicas behind an API, and the only ceiling you ever feel is a quota or a `429`. You retry, you scale horizontally, the wall is soft.

Down here the wall is concrete. "More replicas" bottoms out at physical hardware you cannot retry past, and there is a single equation that governs how much of it exists:

```
CoWoS packaging slots  ×  HBM bits available  =  GPUs that exist this year
```

NVIDIA already books roughly **60% of TSMC's entire 2026 CoWoS-L packaging capacity**. That is the hard `429` — except no amount of backoff gets you more. This note is the story of every term in that equation.

The second half of the bridge is the one that actually earns you points in the interview, because it connects to something you *already* understand from serving LLMs:

> [!important] You already know the HBM story — you just call it quantization.
> You know that FP16 → 4-bit inference is faster **mostly because you move a quarter as many bytes**, not because the arithmetic got easier. That is the *whole* memory-bandwidth argument. To generate one token, the GPU streams the model's weights out of memory — hundreds of GB — **every single token**. The multiply-accumulate units sit idle waiting to be fed. The constraint is **bandwidth, not FLOPs**. That is *exactly* why **HBM** (a warehouse bolted onto the kitchen with a hundred loading docks) is a bottleneck worth building an entire industry around — and why three companies on Earth being able to make it is a geopolitical fact, not a footnote.

Hold those two ideas — the physical GPU ceiling, and bandwidth-over-FLOPs — and the rest of the note is just mechanism.

---

## 1. NVIDIA doesn't build anything (**fabless**)

NVIDIA employs thousands of engineers and owns **zero** chip factories. It designs the blueprint and hands it to someone else to manufacture. That business model is called **fabless** — you do the design, you outsource the fabrication.

> **Metaphor.** NVIDIA is the *architect*. **TSMC** is the *construction company*. The architect draws a skyscraper in obsessive detail — every beam, every pipe — but never pours concrete. TSMC owns the concrete plants, and there is essentially no other construction company that can build at this height.

A **foundry** is a factory — a **fab** (fabrication plant) — that manufactures chips designed by *other* people. **TSMC** (Taiwan) is dominant; Samsung and Intel try, and mostly trail.

### Why "3nm" matters
A chip is *printed*, like photography. Light shines through a patterned mask onto a silicon wafer coated in a light-sensitive chemical (**photoresist**); where the light lands, the chemistry changes, and the pattern is etched in. "3nm" (Rubin runs on TSMC's **N3** node) is marketing shorthand for how *fine* the printing is — smaller features → more transistors in the same area → more compute per watt.

The machine that does the finest printing — **EUV** (Extreme Ultraviolet) **lithography** — is made by **exactly one company on Earth: ASML** in the Netherlands. The previous generation, **DUV** (Deep Ultraviolet), is more widely available; EUV is the chokepoint.

> [!important] Chokepoint before the chokepoint.
> NVIDIA depends on TSMC → TSMC depends on ASML. If you are hunting for the single most fragile link in the entire AI supply chain, it is one EUV vendor in the Netherlands feeding one foundry in Taiwan.

---

## 2. A modern AI "chip" is not one chip

Open a Blackwell or Rubin package and you do **not** find one slab of silicon. You find a **compute die** (the actual GPU logic), surrounded by **stacks of memory**, all mounted on a shared slab of silicon that wires them together.

> **Metaphor.** Picture a motherboard — CPU here, RAM sockets there, copper traces between. Now shrink that whole motherboard down and make it out of a *single piece of silicon*, so the "wires" are microscopic and a thousand times faster.

That silicon mini-motherboard is the **interposer**. The process of building it and mounting everything on top is **CoWoS** (Chip-on-Wafer-on-Substrate). NVIDIA's variant is **CoWoS-L**.

### The reticle limit — why this is genuinely hard
The lithography machine can only expose one rectangle at a time — roughly **26mm × 33mm**. That is the biggest single "stamp" physics allows; it is called the **reticle limit**.

NVIDIA's interposer is **bigger than the stamp**. So TSMC must stitch multiple exposures together with sub-micron alignment across the seam — **multi-reticle stitching**, which is the "-L" in CoWoS-**L**. Rubin's interposer is a **4×-reticle** part.

> **Metaphor.** You are printing a mural but your printer only prints A4. You print four sheets and align them so perfectly that no one can see the seams — at a tolerance finer than a wavelength of light. That is multi-reticle stitching.

### Why packaging is *the* bottleneck
- NVIDIA can order more **wafers**. It **cannot** easily order more **packaging**.
- Exactly one company (TSMC) has the CoWoS-L process at scale.
- A new packaging line takes **18–24 months** to stand up.
- NVIDIA holds roughly **60% of TSMC's 2026 CoWoS-L capacity** — around half of the entire world's supply of this one process, pre-booked by one customer. [^cowos]

> [!important] Demand does not limit NVIDIA's revenue. **Stamping capacity does.** This is the single most counterintuitive fact in the whole business, and it is the top half of the master equation.

After the interposer is built, the whole thing still needs a **substrate** under it (an **ABF substrate** — Ajinomoto Build-up Film, the resin carrier the package sits on) and final assembly-and-test. Where a package isn't finished inside the foundry, that back-end assembly step is done by an **OSAT** (Outsourced Semiconductor Assembly and Test) house. For NVIDIA's most advanced parts, TSMC keeps most of that in-house — which is *why* the CoWoS line, not an external OSAT, is the throttle.

---

## 3. Why memory is the *other* bottleneck (**HBM**)

**HBM** = High Bandwidth Memory. Regular RAM sits in sticks a few centimetres from the processor. HBM is DRAM dies stacked **vertically** like a tower block — 8, 12, or 16 layers — with vertical copper wires drilled straight *through* every layer. Those wires are **TSVs** (Through-Silicon Vias). The tower sits *millimetres* from the GPU, on the interposer.

> **Metaphor.** Regular RAM is a warehouse across town on a two-lane road. **HBM** is a warehouse bolted onto the kitchen with a hundred loading docks. Same goods — utterly different throughput.

### Why AI specifically needs it
Covered in the bridge above, and worth repeating because it *is* the interview point: generating a token streams the model's weights out of memory **every token**; the math units idle waiting for data; the constraint is **bandwidth, not FLOPs**. HBM is how you widen the pipe. The three companies on Earth who can make it are **SK Hynix, Samsung, and Micron** — SK Hynix supplies the majority of NVIDIA's HBM4.

> [!important] The Rubin capacity correction — get this number right.
> Rubin is **~288 GB** per GPU, from **8 HBM4 stacks** (~36 GB each). The primer's "~576 GB" is **wrong** — that 576GB / 1TB-class figure belongs to the *later* **Rubin Ultra** (16 stacks). What *is* correct for Rubin: **8 stacks**, **TSMC N3**, and **~22 TB/s** of memory bandwidth. [^rubin]

### The master equation, drawn out
```mermaid
flowchart TB
    EUV["ASML EUV litho<br/>(sole source, NL)"]:::src --> FAB["TSMC fab<br/>compute die on N3 wafer"]:::src
    HBMV["HBM4 stacks<br/>SK Hynix / Samsung / Micron"]:::mem --> PKG
    FAB --> PKG["CoWoS-L packaging<br/>(THE throttle)<br/>interposer + stitching"]:::throttle
    PKG --> EQ{{"CoWoS slots  ×  HBM bits"}}:::eq
    EQ --> OUT["= GPUs that exist this year"]:::out
    OUT --> DOWN["everything downstream<br/>racks · clusters · your fabric"]:::down
    classDef src fill:#2b6cb0,color:#fff
    classDef mem fill:#38a169,color:#fff
    classDef throttle fill:#e53e3e,color:#fff
    classDef eq fill:#d69e2e,color:#000
    classDef out fill:#805ad5,color:#fff
    classDef down fill:#4a5568,color:#fff
```

Two independent scarce inputs — packaging slots and HBM bits — multiply to set the world's annual GPU supply. Neither can be conjured by scaling horizontally. That is the wall your elastic-compute intuition doesn't have.

---

## 4. Sand → chip → package, end to end

```mermaid
flowchart LR
    SAND["silicon wafer<br/>(purified sand)"] --> RESIST["coat with<br/>photoresist"]
    RESIST --> LITHO["EUV lithography<br/>print pattern<br/>(reticle limit: 26×33mm)"]
    LITHO --> DIE["etch + dope →<br/>compute die"]
    DIE --> STITCH["CoWoS-L interposer<br/>multi-reticle stitching"]
    HBM["HBM4 stacks<br/>(DRAM + TSVs)"] --> STITCH
    STITCH --> SUB["mount on ABF substrate"]
    SUB --> PKG["finished GPU package<br/>~288GB, ~22 TB/s"]
    PKG --> RACK["→ B2: chip to rack"]
```

Read left to right: purified sand becomes a wafer; the wafer is coated and printed; the print is etched into a compute die; the die and the **HBM** stacks are mounted together on a stitched **CoWoS-L** interposer; that sits on an **ABF substrate**; out comes a finished package. The hard, capacity-limited steps are the two in the middle — printing (EUV) and stitching (CoWoS-L) — which is exactly why they are where the money and the geopolitics concentrate.

Where the package goes next — board → NVL72 rack → cluster — is [[B2 - From Chip to Rack to Cluster]]. Who owns each tier of this pipeline is [[B3 - The Players and the Supply-Chain Map]].

---

## Answer for yourself (talking points)

> [!question] Why is NVIDIA "fabless," and what does that make TSMC and ASML to them?
> NVIDIA designs; it owns **zero fabs**. TSMC is the **foundry** — the construction company that actually builds the design — and there is effectively no substitute at this node. TSMC in turn depends on **ASML**, the sole maker of **EUV** lithography machines. So the dependency chain is NVIDIA → TSMC → ASML, and the most fragile single link is one EUV vendor in the Netherlands. "Fabless" means NVIDIA captures the design margin while outsourcing the capital-crushing fab, but it also means its ceiling is set by *someone else's* factory.

> [!question] State the master equation and explain why it means demand doesn't cap NVIDIA's revenue.
> `CoWoS packaging slots × HBM bits available = GPUs that exist this year.` Both inputs are physically scarce and slow to expand: TSMC is the only shop with CoWoS-L at scale (new lines take 18–24 months), and only three firms make HBM. NVIDIA has pre-booked ~60% of 2026 CoWoS-L capacity. So the binding constraint on revenue is **packaging + memory supply**, not customer appetite — the opposite of an elastic-compute business where you just add replicas.

> [!question] What is the reticle limit, and how does CoWoS-L get around it?
> Lithography can expose only ~26mm × 33mm in one shot — the **reticle limit**. NVIDIA's interposer is larger than that stamp, so TSMC uses **multi-reticle stitching**: multiple exposures aligned across the seam to sub-micron tolerance (the "-L" in CoWoS-**L**; Rubin is a 4×-reticle part). It's the "print a mural on an A4 printer with invisible seams" trick — and its difficulty is a big reason packaging, not wafers, is the throttle.

> [!question] Why is memory bandwidth — not FLOPs — the AI bottleneck, and how is that the same thing as quantization?
> Generating each token streams the entire model's weights out of memory; the arithmetic units mostly idle, waiting to be fed. So the limiter is **how fast you can move bytes = bandwidth**, which is what **HBM** (stacked DRAM + **TSVs**, millimetres from the die) exists to maximise. It's identical to why **FP16 → 4-bit quantization** speeds things up: you move a quarter of the bytes, not because the math got cheaper. Same root cause, two vocabularies.

> [!question] What are Rubin's real specs — and which primer number is wrong?
> Rubin: **TSMC N3**, **8 HBM4 stacks**, **~22 TB/s** bandwidth, and **~288 GB** capacity. The commonly-quoted "~576 GB" is **wrong for Rubin** — that class belongs to **Rubin Ultra** (16 stacks). If asked, correct it: 8 stacks ≈ 36 GB each ≈ 288 GB.

> [!question] Give the whole path from a grain of sand to a finished GPU package in one breath.
> Purified-silicon wafer → coat with **photoresist** → **EUV** lithography prints the pattern (bounded by the reticle limit) → etch/dope into a **compute die** → mount die + **HBM** stacks on a stitched **CoWoS-L** **interposer** → seat on an **ABF substrate** → finished ~288GB / ~22 TB/s package. The two capacity-limited steps in the middle — EUV printing and CoWoS-L stitching — are where the industry's scarcity and geopolitics live.

## Related
[[00 - Networking Diagnostics MOC]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[B2 - From Chip to Rack to Cluster]] · [[B3 - The Players and the Supply-Chain Map]] · [[C4 - Physical Layer and Sideband]]

[^cowos]: NVIDIA booking ~60% of TSMC's 2026 CoWoS-L capacity corroborated across DigiTimes (Dec 2025) and TrendForce (Jun 2026); total 2026 CoWoS ~800–850k+ wafers. The exact wafer-count split (~515k vs ~595k for NVIDIA's share) varies by source and is unsettled, but the ~60% figure is well supported.
[^rubin]: Rubin architecture: TSMC N3, eight HBM4 stacks on a 4×-reticle CoWoS-L interposer, 22 TB/s bandwidth, **~288GB** per GPU. The ~576GB/1TB-class capacity belongs to the later Rubin Ultra (16 stacks). Source: TechPowerUp, "NVIDIA Details the Rubin Architecture," accessed 2026-08-19.
