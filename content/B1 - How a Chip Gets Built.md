---
title: "B1 · How a Chip Gets Built"
tags:
  - nvidia
  - business
  - manufacturing
  - supply-chain
budget: ~2h
priority: business-core
last_validated: 2026-08-20
---

# B1 · How a Chip Gets Built

_From design to a usable accelerator package—and why a fabless model creates both attractive economics and supplier dependence._ Part of [[00 - Networking Diagnostics MOC]].

> [!abstract] TL;DR
> NVIDIA is **fabless**: it designs the chip, the software, and the whole system, then rents the hard physical steps—wafer fabrication, memory, packaging, assembly, and test—from partners. That buys great economics (no leading-edge fab to own) and real dependence (capacity, schedule, and yield live at third parties). The number that actually ships is **not** "CoWoS slots × HBM." It is the **minimum** of six parallel supply constraints—good dies, qualified memory, package yield, substrates, assembly/test, and system qualification—and the *binding* one moves by product and quarter. Just like a network path, the slowest stage sets the rate.

**Where you are:** Business Core · 4 of 22 — **Prerequisites:** [[B0 - NVIDIA Business in One Page|B0]] — **Next:** [[B2 - From Chip to Rack to Cluster|B2]]

> [!question] Why you care (from your world → this world)
> You debug systems where one slow stage caps the whole path—a saturated link, a mis-negotiated lane, a queue that backs up behind the weakest hop. **Chip supply is the same shape, one layer down.** A perfect compute die that can't be paired with qualified memory and packaged at yield ships *nothing*—the way a flawless NIC behind a bad cable moves no traffic. This note gives you the "throughput = min(stages)" mental model for the physical supply chain, so that when B2 stacks chips into racks and B3 maps who supplies what, you already know where a single vendor or process step can throttle the entire platform.

## The skim path

- **Fabless = design in-house, build at partners.** NVIDIA owns architecture, software, and system design; foundries (TSMC, Samsung) own the wafers.
- **"3nm/4nm" are marketing labels, not measurements.** What matters is density, power, yield, cost, and schedule—not a literal nanometer.
- **Packaging is part of the product, not an afterthought.** A die only becomes an accelerator once it is joined with memory, an interposer, substrate, and power under extreme constraints.
- **The one model to keep:** usable output = **min(** good dies, qualified HBM, package yield, substrates, assembly/test, system qual **)**. The binding constraint moves.
- **"AI is memory-bound" needs a qualifier.** Decode stresses memory bandwidth; training can be compute-bound; collectives can be network-bound. Measure, don't sloganize.
- **The balance sheet shows the risk:** billions in inventory and non-cancellable supply commitments made *before* demand is certain.

## Start with the business model: fabless

NVIDIA designs chips and platforms but uses partners for wafer fabrication, assembly, testing, and packaging. Its FY2026 filing calls this a **fabless and contract-manufacturing strategy** and names TSMC and Samsung among the foundries it uses.

```mermaid
flowchart LR
    NV["NVIDIA<br/>architecture · RTL · software · system design"] --> FAB["Foundry<br/>wafer fabrication"]
    FAB --> PKG["Advanced packaging<br/>compute dies + HBM + interconnect"]
    HBM["Memory suppliers<br/>HBM stacks"] --> PKG
    PKG --> TEST["Assembly + test"]
    TEST --> SYSTEM["Board / server / rack<br/>NVIDIA + manufacturing partners"]
```

### Why companies choose fabless

- Avoid owning the enormous fixed cost and process risk of leading-edge fabs.
- Use specialist manufacturing partners across multiple products.
- Concentrate internal investment on architecture, software, systems, and market development.

### What the model gives up

- Manufacturing capacity and schedule depend on third parties.
- A particular product can depend on a specific node, package, memory generation, substrate, or test flow.
- Long lead times require forecasts and non-cancellable commitments before demand is certain.
- Geographic and supplier concentration becomes operational and geopolitical risk.

At FY2026 year-end, NVIDIA reported **$21.4B of inventory** and **$95.2B of inventory-purchase plus long-term supply/capacity obligations**. That is the balance-sheet side of rapid platform growth: capital committed against forecasts, well ahead of certain demand.

## Wafer fabrication, without the mythology

A design is converted into physical layers on a silicon wafer through repeated lithography, deposition, etch, implantation, cleaning, and metrology steps. Advanced layers use **EUV (Extreme Ultraviolet) lithography**—the tooling supplied almost exclusively by ASML—while other layers and processes use additional tools from a broader semiconductor-equipment ecosystem.

"3nm," "4nm," and similar node names are process-family labels, **not** a literal measurement of one transistor feature. Their business significance is density, performance, power, yield, cost, and schedule—not a single nanometer number.

The **reticle limit** is the maximum area a lithography tool can expose in one shot (roughly ~858 mm² today). It caps how big a single **die**—one continuous piece of silicon cut from the wafer—can be. Designers work around that ceiling by splitting the design into multiple **chiplets** (smaller dies, each within the reticle limit) and joining them inside a package. NVIDIA's current Rubin architecture, for example, describes a GPU built from **two reticle-limited compute dies** joined through its **NV-HBI (NVIDIA High-Bandwidth Interface)** inter-die link—so the "chip" you think of as one thing is already two pieces stitched together.

## Why packaging is part of the product

An AI accelerator package integrates far more than a logic die:

- compute dies (the chiplets above);
- **HBM** stacks;
- a high-density **interposer**—a silicon (or organic) layer that sits under the dies and carries the thousands of tiny wires connecting logic to memory;
- package substrate and power delivery; and
- thermal and mechanical interfaces.

Advanced packaging must deliver huge bandwidth, power, signal integrity, thermal performance, yield, and service life *simultaneously*. **A good wafer die that cannot be paired with qualified HBM and packaged at yield is not a sellable accelerator.** This is why "the chip" and "the package" are one product, not two stages you can reason about separately.

### The one model to keep: usable output is a MIN of parallel constraints

Do not reduce supply to one unsupported equation or allocation percentage (the classic bad one is `CoWoS slots × HBM = GPUs`, where **CoWoS = Chip-on-Wafer-on-Substrate**, TSMC's advanced-packaging flow). Real output is gated by whichever parallel stream runs out first:

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    A["Good compute dies<br/>wafer yield × reticle-limited die"] --> M{{"MIN( )<br/>binding constraint"}}
    B["Qualified HBM<br/>stacks that pass qual"] --> M
    C["Advanced-package yield<br/>CoWoS capacity"] --> M
    D["Substrates + other components"] --> M
    E["Assembly / test throughput"] --> M
    F["System-level qualification"] --> M
    M --> OUT["Usable accelerators shipped"]
    M -. "moves by product & quarter" .-> A
    M -. "or here" .-> C
    M -. "or here" .-> B
```

</div>

Read it like a network path: **the slowest stage sets the rate**, and the bottleneck is not fixed—it migrates. One quarter it is package yield; the next, HBM qualification; the next, substrates. Demand can also be the constraint; "supply always caps revenue" is not a durable law. The whole skill is identifying *which* stream is binding right now, not assuming it is the one that was binding last time.

## HBM: capacity and bandwidth are different

**HBM (High Bandwidth Memory)** stacks DRAM dies vertically and places them right next to the accelerator, connected through a very wide interface (that is what the interposer carries).

- **Capacity** determines how much model state, **KV cache** (the running key/value tensors an LLM caches per token so it doesn't recompute past context), and data can stay close to compute.
- **Bandwidth** determines how quickly that state can feed compute.
- **Achieved bandwidth** depends on workload access patterns, controllers, software, and locality—**not** only the peak number on the datasheet.

NVIDIA's current Rubin material states **up to 288GB of HBM4** (the fourth HBM generation) and **up to 22TB/s peak bandwidth per GPU**. Those are preliminary/vendor specifications and should be refreshed when final production documentation changes.

The statement "AI is memory-bound" needs a workload qualifier. Decode-heavy inference often stresses memory bandwidth; dense training kernels can be compute-bound; collectives can be network-bound; poorly placed devices can be PCIe/NUMA-bound. Use a **roofline** model—the chart that plots achievable performance against arithmetic intensity to show whether you are limited by compute or by memory movement—or an actual measurement, not a slogan.

## Quantization as the bridge

**Quantization** means representing weights (and sometimes activations) in fewer bits—e.g. FP16 down to 4-bit. Lower precision can reduce bytes moved and stored, raise effective bandwidth, and use specialized compute paths. But "FP16 to 4-bit equals exactly four times faster" is **not** guaranteed: dequantization overhead, accuracy constraints, KV cache, batching, kernel implementation, and other bottlenecks all shape the real result.

The business lesson is broader: customers buy **completed workload economics**, so value can come from compute, memory, packaging, networking, or software—whichever removes the current bottleneck.

> [!note]- Supply-chain reasoning — the six-question checklist (expand for the deep detail)
> For each platform, work through these before trusting any capacity or "GPUs shippable" number:
>
> 1. **Sourcing:** Which parts are sole-sourced, dual-sourced, or interchangeable?
> 2. **Provenance of the numbers:** Which allocation figures are company disclosures versus analyst estimates?
> 3. **Elasticity:** What is the lead time to add capacity or qualify another supplier?
> 4. **Yield compounding:** Where does yield multiply across dies, memory, and packaging? (Each stage's yield is a fraction; they multiply, so three 90% stages give ~73%, not 90%.)
> 5. **Commitment risk:** What inventory or purchase commitment is made before end demand is certain?
> 6. **Downstream readiness:** Does the customer have power, cooling, networking, and software ready when systems ship?
>
> Every one of these maps to a stream in the MIN diagram above. A "no" or an unknown on any line is a candidate binding constraint.

## How this connects

- **B1's package is B2's building block.** The die + HBM + interposer package you just assembled is exactly the "compute die" box that [[B2 - From Chip to Rack to Cluster|B2]]'s nesting diagram lifts into a board, a tray, and a rack. B1 builds the unit; B2 replicates and connects it.
- **The bottleneck-that-moves is a recurring theme.** "The binding constraint can shift to memory, packaging, or network" is the supply-side twin of [[00 - Networking Diagnostics MOC|00]]'s core idea that *every layer can be the one producing slowness*. Same diagnostic instinct, different domain.
- **Fabless concentration is the top of B3's map.** The supplier dependence described here is the upstream half of [[B3 - The Players and the Supply-Chain Map|B3]]'s who-supplies-whom picture—B3 names the vendors behind each MIN stream.

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    MOC["00 · Networking<br/>Diagnostics MOC"] <--> B1["B1 · How a<br/>Chip Gets Built"]
    B1 --> B2["B2 · Chip →<br/>Rack → Cluster"]
    B1 --> B3["B3 · Players &<br/>Supply-Chain Map"]
```

</div>

## Check yourself

> [!question] Why can a fabless model support high returns and still be risky?
> NVIDIA avoids owning leading-edge fabs and concentrates on differentiated design/software, but depends on third parties and must commit capital against long manufacturing lead times.

> [!question] Why is advanced packaging not "just assembly"?
> It integrates compute and HBM under extreme bandwidth, power, signal-integrity, thermal, and yield constraints. Package performance and yield determine whether good dies become useful products.

> [!question] Correct "memory bandwidth, not FLOPS, is the AI bottleneck."
> The bottleneck is workload- and configuration-dependent. Decode often stresses memory movement; training may be compute or communication bound. Measure achieved compute, memory, interconnect, and network utilization with a roofline, not a slogan.

> [!question] What is the right replacement for `CoWoS slots × HBM = GPUs`?
> Usable output is the **minimum** of qualified supply and yield across compute dies, HBM, packaging, substrates/components, assembly/test, and system qualification; the binding constraint moves by product and quarter.

## Primary sources

- [NVIDIA FY2026 Form 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm) — fabless strategy, named foundries, inventory, commitments, and supply risks.
- [NVIDIA Rubin architecture](https://developer.nvidia.com/blog/inside-nvidia-rubin-gpu-architecture-powering-the-era-of-agentic-ai/) — two reticle-limited dies and current HBM4 capacity/bandwidth claims.
- [NVIDIA Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/) — current preliminary platform specifications.
- [ASML lithography principles](https://www.asml.com/en/technology/lithography-principles) — primary overview of lithography and EUV.

## Related

[[B0 - NVIDIA Business in One Page]] · [[B2 - From Chip to Rack to Cluster]] · [[B3 - The Players and the Supply-Chain Map]] · [[Sources & Freshness]]

**← Previous:** [[Study Guidelines & Roadmap]] · **Next:** [[B2 - From Chip to Rack to Cluster|B2]] →
