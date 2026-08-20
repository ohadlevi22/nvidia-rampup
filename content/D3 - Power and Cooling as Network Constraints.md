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

## Keep the units straight

| Boundary                       |      Representative scale | What it describes                              |
| ------------------------------ | ------------------------: | ---------------------------------------------- |
| Traditional rack               |                   ~5–20kW | General-purpose servers; often air cooled      |
| DGX GB200 NVL72                |                    ~120kW | NVIDIA's documented approximate full-rack draw |
| GB300 NVL72 reference rack     |              up to ~142kW | Another published 72-GPU rack example          |
| Power domain / row / data hall | hundreds of kW to many MW | Multiple racks plus distribution and cooling   |
| AI factory / site              |    tens of MW to GW plans | Facility or campus buildout, not one rack      |

The prior version conflated these boundaries with “1MW per rack.” That is not supported by the current NVIDIA rack documentation.

## The causal chain

```mermaid
flowchart LR
    W["Workload target<br/>tokens / training time"] --> S["System size<br/>accelerators + network"]
    S --> P["Power density<br/>rack + row + site"]
    P --> C["Cooling and power delivery<br/>busbars · PSUs · liquid loop · CDU"]
    C --> T["Topology and placement<br/>rack count · cable reach · failure domains"]
    T --> U["Useful throughput<br/>clocks · link health · congestion · uptime"]
    U --> W
```

Power and cooling affect networking through several mechanisms:

- **Density:** more accelerators per rack can reduce long scale-out paths, but it raises local power and cooling density.
- **Topology:** rack, row, building, and campus boundaries affect cable type, switch tiers, oversubscription, and latency.
- **Power allocation:** compute, switches, optics, storage, cooling pumps, and facility overhead share a site budget.
- **Thermal behavior:** high temperature can change clocks, error rates, fan/pump behavior, and component lifetime.
- **Deployment:** a customer cannot turn purchased systems into output without energized, cooled, commissioned capacity.

The size of an NVLink domain is also constrained by link architecture, switch radix, cabling, packaging, cost, and serviceability. Power is a major input, not the only explanation for “72.”

## Why direct liquid cooling appears

A 100kW-class rack cannot be treated like a conventional low-density server rack. Current NVL72 systems combine high-density power shelves/busbars with liquid cooling for the most power-intensive components.

Useful terms:

- **DLC (direct liquid cooling):** coolant carries heat from cold plates attached to components.
- **CDU (coolant distribution unit):** couples the facility water loop to the technology cooling loop, controlling flow, pressure, temperature, and heat exchange.
- **TDP / board power:** design values at a component boundary; do not sum marketing TDPs and call the result measured facility draw.
- **PUE (power usage effectiveness):** total facility energy divided by IT-equipment energy. It is a facility metric, not a chip-efficiency metric.

## Performance per megawatt

When site power is fixed, the objective is not “use fewer watts” in isolation. It is maximize **completed workload per unit of constrained power** while preserving reliability. NVIDIA's DSX MaxLPS positioning uses token performance per megawatt and coordinates power limits across racks so more accelerators can operate near efficient points.

This creates a real software/network interaction:

1. A power cap or thermal event reduces one rank's clocks.
2. A synchronous collective waits for that rank.
3. Other accelerators idle despite healthy links.
4. The symptom looks like a network or collective slowdown.

A diagnostics workflow therefore correlates GPU clocks/power, coolant telemetry, PCIe/NVLink state, fabric counters, and workload timing before assigning blame.

## Optics and co-packaging

At high lane rates, long electrical traces require retiming and power. Pluggable optical modules add conversion, thermal, and service surfaces. **Co-packaged optics (CPO)** moves optical engines closer to the switch ASIC, shortening the high-speed electrical path.

The trade changes rather than disappears:

| Pluggable optics                  | Co-packaged optics                                               |
| --------------------------------- | ---------------------------------------------------------------- |
| Field-replaceable module          | Tighter switch/package integration                               |
| Longer high-speed electrical path | Shorter electrical path and improved power efficiency potential  |
| Mature operational model          | New serviceability, yield, connector, and thermal considerations |

NVIDIA states that its Spectrum-X Ethernet Photonics systems improve optical power efficiency versus traditional designs. Treat the multiplier as a vendor claim tied to a stated comparison, not a universal law for every network.

## Thermal telemetry as evidence

Transceivers and platforms can expose temperature, voltage, optical power, FEC, and error telemetry. A rising temperature correlated with worsening pre-FEC errors is useful, but it does not uniquely identify a bad optic. The cause could be:

- a degrading module or laser;
- poor airflow or coolant conditions;
- a dirty connector or optical-loss problem;
- a receiver/equalization issue; or
- a workload-dependent thermal environment.

Use correlation and controlled swaps where serviceable. Compare lanes, ports, peer ends, neighboring components, inlet temperature, and workload state. Do not RMA a part based on temperature alone.

## Business connection

Power and cooling sit between demand and revenue realization:

- The buyer may want systems but lack near-term grid capacity.
- Construction, financing, switchgear, transformers, cooling, and commissioning can delay deployment.
- Poor power/thermal management can reduce utilization after installation.
- Efficient systems can create value by producing more output from a fixed site envelope.

That is why NVIDIA increasingly publishes data-center reference architectures and partners across energy, cooling, construction, and financing. It is extending the platform boundary to remove deployment bottlenecks, not becoming the manufacturer of every facility component.

## Answer for yourself

> [!question] Correct the sentence “an AI rack is heading to 1MW.”
> Current documented NVL72 examples are roughly 120–142kW per rack. Megawatt/gigawatt figures usually refer to rows, power domains, halls, or sites. Always name the boundary.

> [!question] How can power throttling masquerade as a network problem?
> One throttled rank reaches a collective late, making every peer wait. Link counters can remain clean while workload communication time grows. Correlate clocks/power/thermal state with collective timing.

> [!question] Why does CPO affect diagnostics?
> It shortens the electrical path and can improve power efficiency, but moves optics into a more integrated, less field-swappable boundary. Isolation and repair procedures therefore change.

> [!question] What metric connects facility constraints to business output?
> Completed workload per constrained resource: tokens or training progress per megawatt, with uptime and quality held constant.

## Primary sources

- [DGX GB rack hardware guide](https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html) — approximately 120kW for GB200 NVL72.
- [GB300 NVL72 reference architecture](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html) — up to 142kW for the documented rack.
- [NVIDIA DSX announcement](https://nvidianews.nvidia.com/news/dsx-infrastructure-ai-factory) — token performance per megawatt and platform-level power/cooling strategy.
- [Rubin platform announcement](https://nvidianews.nvidia.com/news/rubin-platform-ai-supercomputer) — Spectrum-X Ethernet Photonics and vendor-stated efficiency improvements.

## Related

[[B2 - From Chip to Rack to Cluster]] · [[C1 - The Fabric Map]] · [[C4 - Physical Layer and Sideband]] · [[C7 - The Actual Toolchain]] · [[Sources & Freshness]]
