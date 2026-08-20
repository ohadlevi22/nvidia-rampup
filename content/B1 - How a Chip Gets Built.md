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

At FY2026 year-end, NVIDIA reported **$21.4B of inventory** and **$95.2B of inventory-purchase plus long-term supply/capacity obligations**. That is the balance-sheet side of rapid platform growth.

## Wafer fabrication, without the mythology

A design is converted into physical layers on a silicon wafer through repeated lithography, deposition, etch, implantation, cleaning, and metrology steps. Advanced layers use **EUV lithography** equipment supplied by ASML; other layers and processes use additional tools from a broader semiconductor-equipment ecosystem.

“3nm,” “4nm,” and similar node names are process-family labels, not a literal measurement of one transistor feature. Their business significance is density, performance, power, yield, cost, and schedule—not a single nanometer number.

The **reticle limit** bounds the area exposed in one lithography field. Designers can work around die-size and yield limits by integrating multiple compute dies or chiplets, then connecting them inside a package. NVIDIA's current Rubin architecture description, for example, says the GPU uses two reticle-limited compute dies joined through its NV-HBI inter-die link.

## Why packaging is part of the product

An AI accelerator package integrates more than a logic die:

- compute dies;
- HBM stacks;
- a high-density interconnect/interposer or related packaging structure;
- package substrate and power delivery; and
- thermal and mechanical interfaces.

Advanced packaging must deliver huge bandwidth, power, signal integrity, thermal performance, yield, and service life simultaneously. A good wafer die that cannot be paired with qualified HBM and packaged at yield is not a sellable accelerator.

Do not reduce supply to one unsupported equation or allocation percentage. A more useful model is:

```text
usable accelerator output = min(
  good compute dies,
  qualified HBM,
  advanced-package capacity and yield,
  substrates and other components,
  assembly/test throughput,
  system-level qualification
)
```

The binding constraint can move by product and quarter. Demand can also be the constraint; “supply always caps revenue” is not a durable law.

## HBM: capacity and bandwidth are different

**High Bandwidth Memory (HBM)** stacks DRAM dies and places them close to the accelerator through a very wide interface.

- **Capacity** determines how much model state, KV cache, and data can remain close to compute.
- **Bandwidth** determines how quickly that state can feed compute.
- **Achieved bandwidth** depends on workload access patterns, controllers, software, and locality—not only the peak number.

NVIDIA's current Rubin material states **up to 288GB of HBM4** and **up to 22TB/s peak bandwidth per GPU**. Those are preliminary/vendor specifications and should be refreshed when final production documentation changes.

The statement “AI is memory-bound” needs a workload qualifier. Decode-heavy inference often stresses memory bandwidth; dense training kernels can be compute-bound; collectives can be network-bound; poorly placed devices can be PCIe/NUMA-bound. Use a roofline or measurement, not a slogan.

## Quantization as the bridge

Lower-precision weights can reduce bytes moved and storage, increase effective bandwidth, and use specialized compute paths. But “FP16 to 4-bit equals exactly four times faster” is not guaranteed: dequantization, accuracy constraints, KV cache, batching, kernel implementation, and other bottlenecks affect the result.

The business lesson is broader: customers buy **completed workload economics**, so value can come from compute, memory, packaging, networking, or software depending on the bottleneck.

## Supply-chain reasoning

For each platform, ask:

1. Which parts are sole-sourced, dual-sourced, or interchangeable?
2. Which allocation numbers are company disclosures versus analyst estimates?
3. What is the lead time to add capacity or qualify another supplier?
4. Where does yield compound across dies, memory, and packaging?
5. What inventory or purchase commitment is made before end demand is certain?
6. Does the customer have power, cooling, networking, and software ready when systems ship?

## Answer for yourself

> [!question] Why can a fabless model support high returns and still be risky?
> NVIDIA avoids owning leading-edge fabs and concentrates on differentiated design/software, but depends on third parties and must commit capital against long manufacturing lead times.

> [!question] Why is advanced packaging not “just assembly”?
> It integrates compute and HBM under extreme bandwidth, power, signal-integrity, thermal, and yield constraints. Package performance and yield determine whether good dies become useful products.

> [!question] Correct “memory bandwidth, not FLOPS, is the AI bottleneck.”
> The bottleneck is workload- and configuration-dependent. Decode often stresses memory movement; training may be compute or communication bound. Measure achieved compute, memory, interconnect, and network utilization.

> [!question] What is the right replacement for `CoWoS slots × HBM = GPUs`?
> Usable output is the minimum of qualified supply and yield across compute dies, HBM, packaging, substrates/components, assembly/test, and system qualification; the binding constraint moves.

## Primary sources

- [NVIDIA FY2026 Form 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm) — fabless strategy, named foundries, inventory, commitments, and supply risks.
- [NVIDIA Rubin architecture](https://developer.nvidia.com/blog/inside-nvidia-rubin-gpu-architecture-powering-the-era-of-agentic-ai/) — two reticle-limited dies and current HBM4 capacity/bandwidth claims.
- [NVIDIA Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/) — current preliminary platform specifications.
- [ASML lithography principles](https://www.asml.com/en/technology/lithography-principles) — primary overview of lithography and EUV.

## Related

[[B0 - NVIDIA Business in One Page]] · [[B2 - From Chip to Rack to Cluster]] · [[B3 - The Players and the Supply-Chain Map]] · [[Sources & Freshness]]
