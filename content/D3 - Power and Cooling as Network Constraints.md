---
title: "D3 · Power and Cooling as Network Constraints"
tags:
  - nvidia
  - networking
  - power
  - cooling
  - deep-dive
budget: ~90m
priority: differentiator
last_validated: 2026-08-20
---

# D3 · Power and Cooling as Network Constraints

_Power does not single-handedly “create” the network, but it shapes system density, topology, deployment timing, and useful throughput._ Part of [[00 - Networking Diagnostics MOC]].

> [!abstract] TL;DR
> Power and cooling are not a facilities footnote — they are networking constraints. The power/thermal budget of a rack silently caps how many GPUs can share a short, fast interconnect, which decides your topology. Once running, the sharpest payoff is diagnostic: a single GPU that gets **power-throttled or runs hot slows its clocks, reaches a synchronous collective late, and makes every healthy peer sit idle waiting on it** — so a power event shows up on your dashboards looking exactly like a network or collective slowdown. The discipline is to correlate GPU clocks/power and coolant telemetry with fabric counters and workload timing *before* blaming the network. Along the way: NVL72 racks draw ~120–142kW (not “1MW” — that number belongs to rows and sites), direct liquid cooling and CPO are power-driven design responses, and “performance per megawatt” is the real objective when site power is fixed.

**Where you are:** Deep Dives · 20 of 22 — **Prerequisites:** [[B2 - From Chip to Rack to Cluster|B2]], [[C4 - Physical Layer and Sideband|C4]] — **Next:** [[C8 - Positioning|C8]]

> [!question] Why you care (from your world → this world)
> In networking diagnostics you have almost certainly chased a “slow link” that turned out not to be a link problem at all — a NIC quietly overheating, a fan that failed, an interface flapping because a power rail sagged. This note is the training-cluster version of that same reflex. At AI-datacenter scale the trap is bigger and more expensive: an idle GPU that “looks like” a congested fabric can be a throttling event two racks away. The engineer who instinctively pulls **temperature, power, and clock telemetry alongside the fabric counters** — instead of RMA-ing an optic on a temperature spike — is the one who finds root cause. That instinct is exactly what transfers from wire-level diagnostics into this domain.

## The skim path

- **Power is a topology constraint, not a facilities detail.** A rack’s power and thermal budget caps how many accelerators can sit inside one short, fast interconnect domain — so it shapes the network.
- **The headline payoff: throttling masquerades as a network problem.** One throttled/hot GPU → late to the collective → idle peers → looks like fabric congestion. See the flowchart below.
- **Get the units right.** NVL72 racks are ~120–142kW. Megawatts and gigawatts describe rows, halls, and sites — never one rack.
- **Liquid cooling and CPO are power-driven responses.** ~100kW racks force direct liquid cooling; high lane rates push optics toward co-packaging.
- **When power is fixed, the metric is performance per megawatt** — completed useful work per constrained watt, not raw efficiency.
- **Thermal telemetry is evidence, not a verdict.** Correlate and swap; do not condemn a part on temperature alone.

## Power is a networking constraint

Start with the idea before the numbers. A rack has a finite **power and thermal budget** — how many watts it can draw and how much heat it can remove. That budget puts a hard ceiling on how many accelerators you can physically pack into one rack. And *how many accelerators fit in one rack* is what decides whether they can share a single short, high-bandwidth interconnect domain (an NVLink domain) or must instead reach each other over longer, slower, more oversubscribed scale-out paths. So the power budget quietly sets the shape of the network. That is the sense in which power and cooling are networking constraints, not a separate facilities concern.

With the concept in place, the numbers matter mostly so you name the right boundary — and one common mistake is to say “an AI rack is heading toward a megawatt.” It is not. Current documented NVL72 racks draw roughly 120–142kW. Megawatt and gigawatt figures describe **rows, power domains, data halls, or whole sites**, not a single rack. (An earlier version of this note conflated these boundaries as “1MW per rack”; that is not supported by current NVIDIA rack documentation.) The detailed scale table is tucked below for reference.

> [!note]- Keep the units straight (reference table)
> | Boundary                       |      Representative scale | What it describes                              |
> | ------------------------------ | ------------------------: | ---------------------------------------------- |
> | Traditional rack               |                   ~5–20kW | General-purpose servers; often air cooled      |
> | DGX GB200 NVL72                |                    ~120kW | NVIDIA's documented approximate full-rack draw |
> | GB300 NVL72 reference rack     |              up to ~142kW | Another published 72-GPU rack example          |
> | Power domain / row / data hall | hundreds of kW to many MW | Multiple racks plus distribution and cooling   |
> | AI factory / site              |    tens of MW to GW plans | Facility or campus buildout, not one rack      |
>
> The prior version conflated these boundaries with “1MW per rack.” That is not supported by the current NVIDIA rack documentation.

## The causal chain

The loop below is the wide-angle view: a workload target sets the system size, which sets power density, which forces particular cooling and power delivery, which constrains topology and placement, which finally determines the *useful* throughput you get back — closing the loop onto whether you hit the workload target at all.

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    W["Workload target<br/>tokens / training time"] --> S["System size<br/>accelerators + network"]
    S --> P["Power density<br/>rack + row + site"]
    P --> C["Cooling and power delivery<br/>busbars · PSUs · liquid loop · CDU"]
    C --> T["Topology and placement<br/>rack count · cable reach · failure domains"]
    T --> U["Useful throughput<br/>clocks · link health · congestion · uptime"]
    U --> W
```

</div>

Power and cooling affect networking through several mechanisms:

- **Density:** more accelerators per rack can reduce long scale-out paths, but it raises local power and cooling density.
- **Topology:** rack, row, building, and campus boundaries affect cable type, switch tiers, oversubscription, and latency.
- **Power allocation:** compute, switches, optics, storage, cooling pumps, and facility overhead share a site budget.
- **Thermal behavior:** high temperature can change clocks, error rates, fan/pump behavior, and component lifetime.
- **Deployment:** a customer cannot turn purchased systems into output without energized, cooled, commissioned capacity.

The size of an NVLink domain is also constrained by link architecture, switch radix, cabling, packaging, cost, and serviceability. Power is a major input, not the only explanation for “72.”

## The headline payoff: when power throttling looks like a network problem

This is the part worth foregrounding, because it is where a power constraint and a networking symptom collide — and where a diagnostician gets fooled.

Modern AI training runs are **synchronous**: at frequent barriers, every rank in a collective operation (an all-reduce, for example) must arrive before any rank can proceed. That makes the slowest participant the pacesetter for everybody. Now introduce a power or thermal event on just one accelerator. A **power cap** (a limit the platform enforces to stay inside the rack/row budget) or a **thermal excursion** (the part getting too hot) causes that one GPU to reduce its clock frequency to stay safe. It now computes its share of the step a little slower. It reaches the next collective barrier late. Every other rank — with perfectly healthy links — sits idle waiting for it. On your dashboards, communication time grows and utilization sags, which is precisely what a congested or degraded fabric looks like. But the fabric is fine. The root cause is a watt/thermal limit somewhere upstream.

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    A["Power cap or thermal event<br/>on ONE accelerator"] --> B["That rank's GPU clocks drop<br/>(throttled to stay in budget)"]
    B --> C["Rank reaches the synchronous<br/>collective barrier late"]
    C --> D["All peer ranks idle,<br/>waiting at the barrier<br/>— even with healthy links"]
    D --> E["Symptom: communication time up,<br/>utilization down"]
    E --> F["Looks like a NETWORK /<br/>collective slowdown"]
    F -. "correct diagnosis" .-> G["Correlate GPU clocks + power +<br/>coolant telemetry with fabric<br/>counters and collective timing"]
    G -. "true root cause" .-> A
    style A fill:#c0392b,color:#fff
    style F fill:#e67e22,color:#fff
    style G fill:#27ae60,color:#fff
```

</div>

The defensive workflow follows directly from the chain: before assigning blame to the network, **correlate GPU clocks/power, coolant telemetry, PCIe/NVLink state, fabric counters, and workload timing.** If link counters are clean while collective time grows *and* one rank’s clocks or power dipped in the same window, you are looking at a throttling event wearing a network costume.

This is also why the objective under a fixed power envelope is not naïvely “use fewer watts.” It is to **maximize completed workload per unit of constrained power** while preserving reliability. NVIDIA’s **DSX MaxLPS** positioning (DSX = its data-center-scale infrastructure line; MaxLPS = its “maximum performance per megawatt” framing) uses token performance per megawatt and coordinates power limits across racks so that more accelerators can run near efficient operating points rather than a few running hot and throttling the rest.

## Why direct liquid cooling appears

A 100kW-class rack cannot be treated like a conventional low-density server rack — you simply cannot move that much heat with air. That physical fact is why the newest racks change how they deliver power and remove heat. Current NVL72 systems combine high-density **power shelves** and **busbars** (a power shelf converts and distributes DC power to the rack; a busbar is the heavy conductor running vertically through the rack that the shelves and trays tap into, replacing dozens of individual cables) feeding a **PSU** (power supply unit) chain, with **direct liquid cooling** for the most power-intensive components.

Expanded, the cooling vocabulary you will meet:

- **DLC — direct liquid cooling:** coolant is piped directly to **cold plates** — metal plates clamped onto the hot components (GPUs, switches) — where it absorbs heat at the source and carries it away, far more effectively than air blowing over a heatsink. (**Immersion cooling** is the more aggressive cousin: the whole board sits in a bath of dielectric fluid. NVL72 uses cold-plate DLC, not immersion.)
- **CDU — coolant distribution unit:** the box that couples the building’s **facility water loop** to the rack’s internal **technology cooling loop**, controlling flow, pressure, temperature, and the heat exchange between the two. It keeps the clean, controlled rack loop isolated from the facility water.
- **TDP / board power:** design power values defined *at a component boundary* — a chip’s or board’s intended power envelope. Do not sum marketing TDPs and call the result a measured facility draw; real draw depends on workload, and facility overhead sits on top.
- **PUE — power usage effectiveness:** total facility energy divided by IT-equipment energy. A PUE of 1.2 means 20% overhead for cooling, power conversion, and the like. It is a **facility** metric, not a chip-efficiency metric — a very efficient chip in a badly run hall still yields a poor PUE.

> [!note]- Cooling & power glossary at a glance (DLC · CDU · TDP · PUE)
> - **DLC (direct liquid cooling):** coolant carries heat from cold plates attached to components.
> - **CDU (coolant distribution unit):** couples the facility water loop to the technology cooling loop, controlling flow, pressure, temperature, and heat exchange.
> - **TDP / board power:** design values at a component boundary; do not sum marketing TDPs and call the result measured facility draw.
> - **PUE (power usage effectiveness):** total facility energy divided by IT-equipment energy. It is a facility metric, not a chip-efficiency metric.

## Optics and co-packaging

At high lane rates, long electrical traces require retiming and power — the signal degrades over copper, so you must spend watts and add components to keep it clean. Pluggable optical modules (the transceivers you can pull and replace by hand) convert electrical to optical, and they add conversion loss, heat, and service surfaces. **CPO — co-packaged optics** moves the optical engines out of a separate pluggable module and *onto the switch package itself*, right next to the switch ASIC, shortening the high-speed electrical path that has to be driven with power.

The trade changes rather than disappears:

| Pluggable optics                  | Co-packaged optics                                               |
| --------------------------------- | ---------------------------------------------------------------- |
| Field-replaceable module          | Tighter switch/package integration                               |
| Longer high-speed electrical path | Shorter electrical path and improved power efficiency potential  |
| Mature operational model          | New serviceability, yield, connector, and thermal considerations |

The catch for a diagnostician: pluggable optics are the unit you swap to isolate a fault. Co-package the optics and that easy field swap goes away — isolation and repair procedures change even as power efficiency improves. NVIDIA states that its Spectrum-X Ethernet Photonics systems improve optical power efficiency versus traditional designs. Treat the multiplier as a vendor claim tied to a stated comparison, not a universal law for every network.

## Thermal telemetry as evidence

Transceivers and platforms can expose temperature, voltage, optical power, FEC, and error telemetry. A rising temperature correlated with worsening pre-FEC errors is useful, but it does not uniquely identify a bad optic. The cause could be:

- a degrading module or laser;
- poor airflow or coolant conditions;
- a dirty connector or optical-loss problem;
- a receiver/equalization issue; or
- a workload-dependent thermal environment.

Use correlation and controlled swaps where serviceable. Compare lanes, ports, peer ends, neighboring components, inlet temperature, and workload state. Do not RMA a part based on temperature alone — the same discipline the throttle chain above demands, applied at the optic instead of the GPU.

## Business connection

Power and cooling sit between demand and revenue realization:

- The buyer may want systems but lack near-term grid capacity.
- Construction, financing, switchgear, transformers, cooling, and commissioning can delay deployment.
- Poor power/thermal management can reduce utilization after installation.
- Efficient systems can create value by producing more output from a fixed site envelope.

That is why NVIDIA increasingly publishes data-center reference architectures and partners across energy, cooling, construction, and financing. It is extending the platform boundary to remove deployment bottlenecks, not becoming the manufacturer of every facility component.

## How this connects

Four threads tie D3 back into the rest of the map:

- **D3 → B2 (rack budget as a topology limit).** D3 completes [[B2 - From Chip to Rack to Cluster|B2]]’s claim that the rack’s power/thermal budget is silently a networking-topology limit — it caps how many GPUs can share one NVLink domain. B2 tells you the rack *is* the first network boundary; D3 tells you *why* that boundary sits where it does.
- **Throttle loop = C3 straggler math, sourced upstream.** The power-throttle-looks-like-network loop is the very same “the late rank gates the barrier” straggler mathematics from [[C3 - Fabric Behavior Under Load|C3]] — only here the straggler is created by a watt/thermal limit, not by the fabric. Same math, different root cause.
- **Thermal evidence ↔ C4.** Thermal-telemetry-as-evidence mirrors [[C4 - Physical Layer and Sideband|C4]]’s “don’t RMA on temperature alone.” D3 supplies the physical reasons a temperature can rise; C4 supplies the sideband channels you read it from.
- **CPO → C4 economics.** CPO’s thermal and integration coupling is the physics behind [[C4 - Physical Layer and Sideband|C4]]’s counter-only, root-cause serviceability economics: move the optics onto the package and the cheap field swap disappears, so isolation has to lean harder on counters.

Relation map:

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    D3["D3 · Power & Cooling<br/>as Network Constraints"]
    B2["B2 · Chip → Rack → Cluster"]
    C3["C3 · Fabric Behavior Under Load"]
    C4["C4 · Physical Layer & Sideband"]
    D3 -- "power/thermal budget caps<br/>GPUs per NVLink domain" --> B2
    D3 -- "throttled rank = straggler<br/>(same barrier math)" --> C3
    D3 -- "physical causes behind<br/>temperature evidence" --> C4
    D3 -- "CPO removes field swap →<br/>counter-only isolation" --> C4
```

</div>

## Check yourself

> [!question] Correct the sentence “an AI rack is heading to 1MW.”
> Current documented NVL72 examples are roughly 120–142kW per rack. Megawatt/gigawatt figures usually refer to rows, power domains, halls, or sites. Always name the boundary.

> [!question] How can power throttling masquerade as a network problem?
> One throttled rank reaches a synchronous collective late, making every peer wait at the barrier. Link counters can remain clean while workload communication time grows. Correlate clocks/power/thermal state with collective timing before blaming the fabric.

> [!question] Why does CPO affect diagnostics?
> It shortens the electrical path and can improve power efficiency, but moves optics into a more integrated, less field-swappable boundary. Isolation and repair procedures therefore change — you can no longer just pull the module.

> [!question] What metric connects facility constraints to business output?
> Completed workload per constrained resource: tokens or training progress per megawatt, with uptime and quality held constant.

> [!question] Why does a fixed power envelope make “use fewer watts” the wrong goal?
> Because the objective is output, not frugality. Coordinating power caps across racks so more accelerators run near efficient points can beat a strategy where a few run hot and throttle the whole collective. Maximize useful work per constrained watt.

## Primary sources

- [DGX GB rack hardware guide](https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html) — approximately 120kW for GB200 NVL72.
- [GB300 NVL72 reference architecture](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html) — up to 142kW for the documented rack.
- [NVIDIA DSX announcement](https://nvidianews.nvidia.com/news/dsx-infrastructure-ai-factory) — token performance per megawatt and platform-level power/cooling strategy.
- [Rubin platform announcement](https://nvidianews.nvidia.com/news/rubin-platform-ai-supercomputer) — Spectrum-X Ethernet Photonics and vendor-stated efficiency improvements.

## Related

[[B2 - From Chip to Rack to Cluster]] · [[C1 - The Fabric Map]] · [[C4 - Physical Layer and Sideband]] · [[C7 - The Actual Toolchain]] · [[Sources & Freshness]]

**← Previous:** [[D2 - CUDA to Fabric - A Training Step on the Wire|D2]] · **Next:** [[C8 - Positioning|C8]] →
