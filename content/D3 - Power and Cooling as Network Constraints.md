---
title: "D3 · Power and Cooling as Network Constraints"
tags:
  - nvidia
  - networking
  - diagnostics
  - deep-dive
  - cluster-d3
  - interview-prep
budget: ~2h
priority: differentiator
---
# D3 · Power and Cooling as Network Constraints

*Why the electrical bill draws the topology. Facilities is not facilities — it's the wall that forces the fabric to exist. ~2h.* Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]].

> [!tip] The bridge from your world
> You have hit this exact wall from the top. A workload outgrows a single machine's memory or CPU cap, so you are *forced* to shard it across machines — and that shard buys you a network hop you never wanted and now have to make fast. **Power is that wall for GPUs.** A rack has a hard draw-and-dissipation ceiling measured in **kW**; beyond ~1MW you physically cannot keep more GPUs in one shouting-distance NVLink domain, so you spill across racks and buildings. That spill is **scale-across**, and it is a *network* problem the fabric team owns. The datacenter power budget is your cloud spend / quota ceiling — the number nobody voted on that silently dictates architecture. And the cooling story folds straight onto your home turf: a thermal counter is just another metric stream, so a transceiver's temperature creep is one more input to the composite link-health signal you would build.

## Learn it

### Why power is a network-design constraint, not facilities trivia
The naive mental model is: engineers design the fabric, then facilities figures out how to power and cool it. That is backwards at this scale. The power-and-heat envelope of a rack is a *hard input* to the topology, upstream of the fabric design, for one reason:

**Scale-up is always the fastest option, and power is the only thing that stops you using more of it.** Inside one rack, GPUs talk memory-semantically over NVLink — a load/store into a neighbor's HBM, sub-microsecond, no message protocol (see [[C1 - The Fabric Map]] for the three scales). The instant you cross the rack boundary you drop to message-semantic scale-out (post/complete, addressing, a queue) and pay tens-of-percent throughput. So the whole engineering incentive is: *cram as many GPUs into one NVLink domain as physically possible.* The thing that says "no, that's enough GPUs in this box" is not bandwidth and not cost — it is the number of kilowatts you can push in and the heat you can pull out.

That makes the power ceiling the **actual definition of an NVLink domain's size.** The NVL72 (72 GPUs as one unit — see [[B2 - From Chip to Rack to Cluster]]) is not 72 because 72 is a nice number; it is 72 because that is roughly what fits under the current power-and-cooling wall.

> [!important] The one-sentence version
> Power is the reason scale-across exists at all. If you could put a megawatt of GPUs in one rack and cool it, you would never build a >100km lossless fabric — you would just keep scaling *up*. The power wall is what converts a memory problem into a networking problem.

### The 100kW-air → 1MW-liquid transition
Trace the numbers. A traditional server rack drew ~5–15kW and you cooled it by blowing cold air through it. An NVL72 draws **>100kW today, heading toward 1MW** per rack. Two things break at once:

- **Power delivery.** Getting 100kW–1MW into one rack is a busbar-and-PSU engineering problem in its own right — this is why **Delta Electronics** (power) shows up as an AI supply-chain name. **TDP** (**thermal design power**, the sustained watts a component is engineered to draw and shed) stopped being a per-chip footnote and became a per-rack budget you allocate like memory.
- **Heat removal.** Air physically cannot carry away that many watts per square metre. Around the ~50–100kW/rack line, air cooling stops working and you switch to **DLC** (**direct liquid cooling**) — coolant piped to cold plates sitting directly on the GPU and switch packages, carrying heat away far more densely than air ever could. This is why **Vertiv** (liquid cooling) became an AI name alongside Delta.

The plumbing that makes DLC work is the **CDU** (**coolant distribution unit**) — the manifold that pushes chilled coolant out to every cold plate in the rack and pulls the hot return back to be re-chilled. It is the rack's circulatory system. When you hear "the AI datacenter is now a plumbing problem," the CDU is the pump at the centre of it.

> [!note] The metric that ties this to efficiency
> **PUE** (power usage effectiveness) = total facility power ÷ power actually delivered to the compute. A PUE of 2.0 means you burn a watt of cooling/overhead for every watt of compute; the liquid-cooling push is partly a race to drive PUE toward ~1.1. For a fabric team this matters because *cooling overhead competes with the fabric for the same fixed site power budget* — every watt the CDUs and chillers don't waste is a watt you can spend on more GPUs or more switch radix.

```mermaid
flowchart TD
    A["Engineering incentive:<br/>cram more GPUs into ONE NVLink domain<br/>(scale-up = fastest, memory-semantic)"] --> B{"Rack power +<br/>heat ceiling"}
    B -->|"~5-15kW"| C["Old world: air cooling<br/>ordinary servers"]
    B -->|">100kW"| D["Air cooling fails<br/>→ DLC (cold plates + CDU)"]
    D -->|"heading to ~1MW"| E["Even liquid hits a wall:<br/>one rack cannot grow further"]
    E --> F["CANNOT add more GPUs to the domain"]
    F --> G["Spill across racks + buildings<br/><b>= scale-across</b><br/>(a NETWORK problem)"]
    G --> H["Spectrum-XGS / Jericho4:<br/>lossless RDMA over >100km"]
    style B fill:#5a3a1a,color:#fff
    style F fill:#6a1a1a,color:#fff
    style G fill:#1a4a6a,color:#fff
```

### Optics can be a double-digit share of network power — the case for CPO
Here is where power stops being a facilities concern and becomes a *physical-layer* concern you diagnose. Electrical signals over copper die out after a couple of metres at 200G/lane speeds, so beyond that you convert to light — and today that conversion happens in a **transceiver** (the pluggable optical module at the switch faceplate; QSFP/OSFP form factors, the thing you swap in [[C4 - Physical Layer and Sideband]]). Each one sips only a handful of watts, but a large AI cluster has *hundreds of thousands* of them. Summed, **optics can be a double-digit percentage of total network power.**

That is a staggering figure: a tenth-or-more of your entire fabric's power budget is burned just turning electrons into photons and back, before a single bit of useful switching happens. It is pure conversion overhead, and it scales with port count — which is exactly the wrong direction as clusters grow.

**CPO** (**co-packaged optics**) is the answer: move the optical engine off the faceplate and *into the switch package*, right beside the switch ASIC. Shortening the electrical path from "faceplate to ASIC across a board" down to "millimetres inside the package" slashes the drive power the SerDes must burn to push signal through lossy copper. New in Spectrum-6 (see [[C4 - Physical Layer and Sideband]] for the diagnostic consequence: no pluggable module to swap — a bad optic can now mean a board/package RMA).

> [!tip] Life metaphor (primer voice)
> **CPO is putting the pump at the sprinkler head instead of running a long copper hose from the tap.** Push water down a long hose and you lose pressure the whole way, so you need a bigger, hotter pump at the source just to arrive with any force. Move the pump to the sprinkler head and the same spray costs a fraction of the power. Co-packaging the optics beside the ASIC is that move: stop driving a high-loss electrical "hose" across the board, and the power (and heat) you were burning just to overcome it largely disappears.

```mermaid
flowchart LR
    subgraph P["Pluggable optics (today)"]
        A1["Switch ASIC"] -->|"long lossy<br/>copper trace<br/>(burns drive power)"| A2["Faceplate<br/>transceiver"] --> A3["fiber"]
    end
    subgraph C["Co-packaged optics (CPO)"]
        B1["Switch ASIC"] -->|"~mm inside<br/>package"| B2["optical engine<br/>beside ASIC"] --> B3["fiber"]
    end
    P -.->|"optics = double-digit %<br/>of network power"| C
    style A2 fill:#6a1a1a,color:#fff
    style B2 fill:#1a5a2a,color:#fff
```

### Scale-across: the fabric that only exists because of the power wall
Follow the causal chain to its end. The rack can't grow past ~1MW → the NVLink domain can't grow → a frontier training run no longer fits in one rack, one row, or even one *building's* power envelope → so a single synchronous job now spans buildings and campuses. Connecting those sites is **scale-across**: lossless RDMA over **>100km**, a genuinely new networking problem (ordinary RDMA assumes a few microseconds and a lossless local fabric; 100km adds a millisecond of light-speed latency and a WAN's worth of ways to drop a packet).

The products that own this seam:
- **Spectrum-XGS** — NVIDIA's scale-across Ethernet, DC-to-DC (the third row of the [[C1 - The Fabric Map]] table).
- **Broadcom Jericho4** — the merchant-silicon competitor targeting exactly the same >100km lossless job (deep buffers, long-haul RDMA).

The interview-relevant point: *scale-across is a downstream symptom of the power ceiling, not an independent design choice.* If you can explain in one breath that a 1MW rack limit is what forced a >100km lossless fabric into existence, you have shown you understand the *why* of a whole product line, not just its spec sheet.

### Thermal telemetry as a link-health signal
This is where the whole note lands back on the diagnostics job. Once you accept that power and heat are first-class constraints, their sensors become first-class *signals* — and reading them is your home turf inverted onto hardware.

- A **transceiver** already exposes temperature, voltage, Tx-power and Rx-power over its DDM/DOM pages, read over the I2C sideband — independent of the data path, so you can read a module's temperature *even when its link is down* (see [[C4 - Physical Layer and Sideband]]). That temperature is a leading indicator: thermal drift precedes a link flap, and correlating flap timestamps against temperature is step 2 of the flap-diagnosis sequence.
- At the rack level, coolant inlet/outlet temperatures, flow rate, and CDU health are telemetry too. A cold plate losing contact or a CDU pump degrading shows up as a *thermal* anomaly *before* it shows up as errors — the GPU throttles, the SerDes eye closes as the die heats, pre-FEC BER creeps up.

So thermal counters are not a separate facilities dashboard — they are another input stream into the *composite* link-health signal, fused alongside pre-FEC BER, FEC-corrected counts, PFC-pause duration and eye grade (the C7 telemetry-fusion pattern). The senior framing: **you never alert on one scraped value; you trend it and compose several into one "is this link dying" number — and a rising module temperature is one of the earliest and cheapest inputs to that number.**

> [!warning] The diagnostic trap this creates
> Because heat couples the physical layer to the environment, "the link is dying" and "the room is running hot / a CDU is degrading" produce *the same* pre-FEC BER signature. If you diagnose the optic in isolation you will RMA a healthy module and the next one in that hot spot will fail the same way. Thermal telemetry is what lets you tell "bad optic" from "bad *neighbourhood*" — always pull the temperature trend alongside the error trend before you condemn the part.

## Answer for yourself (talking points)

> [!question] Why is power a *networking* problem and not a facilities problem? Give the one-minute answer.
> Because power is what caps the size of a memory-semantic domain, and every GPU you can't fit in that domain becomes a network hop. Scale-up over NVLink is always the fastest option — memory-semantic, sub-microsecond — so the whole incentive is to put more GPUs in one rack. The only thing that says "no more" is the kW you can deliver and the heat you can dissipate. A rack tops out around 1MW; past that you *must* spill GPUs across racks and buildings, which is scale-across — a lossless-RDMA-over-100km fabric that exists *solely* because the power wall forced a memory problem to become a networking one. So the datacenter power budget silently draws the topology. Facilities doesn't cool what engineering designed; the power envelope is an input to the design.

> [!question] Walk the causal chain from a rack's kW ceiling to Spectrum-XGS.
> (1) Scale-up is fastest, so pack GPUs into one NVLink domain. (2) The domain's size is set by rack power+heat, not bandwidth. (3) NVL72 draws >100kW → air cooling fails → switch to direct liquid cooling (cold plates + CDU). (4) Even liquid tops out; a rack can't grow past ~1MW. (5) A frontier run no longer fits one rack — or one building's power envelope. (6) So one synchronous job spans buildings/campuses. (7) Connecting them is lossless RDMA over >100km = scale-across = **Spectrum-XGS** (NVIDIA) / **Jericho4** (Broadcom). Every step is forced by the one before it; the fabric is a *consequence* of the ceiling.

> [!question] Why did the industry move from air to liquid cooling, and what is a CDU?
> An NVL72 draws >100kW/rack heading toward 1MW. Air physically can't carry that many watts per square metre away, so around the ~50–100kW line you switch to **DLC** — coolant piped to cold plates directly on the GPU/switch packages, which moves heat far more densely than air. The **CDU** (coolant distribution unit) is the manifold that pushes chilled coolant out to every cold plate and pulls the hot return back to be re-chilled — the rack's circulatory system and its single most important new failure domain. This is why Vertiv (cooling) and Delta (power) became AI supply-chain names.

> [!question] Why can optics be a double-digit share of network power, and what does CPO change?
> Copper signal dies after a couple of metres at 200G/lane, so every longer hop converts to light in a pluggable transceiver — each sips a few watts, but a cluster has hundreds of thousands of them, so summed they're a tenth-or-more of total network power, pure conversion overhead that scales with port count. **CPO** (co-packaged optics) moves the optical engine off the faceplate into the switch package beside the ASIC, shrinking the lossy electrical path from "across a board" to "millimetres" and slashing the SerDes drive power. Metaphor: put the pump at the sprinkler head instead of losing pressure down a long copper hose. Diagnostic catch (from [[C4 - Physical Layer and Sideband]]): there's no module to swap anymore — a bad optic can mean a board/package RMA.

> [!question] How does thermal telemetry become a link-health signal, and what trap does it create?
> A transceiver already reports temperature/voltage/Tx-Rx-power over the I2C sideband (readable even when the link is down), and thermal drift is a *leading* indicator — heat closes the SerDes eye and pushes pre-FEC BER up before any hard error appears. So temperature is fused into the composite "is this link dying" score alongside pre-FEC BER, FEC-corrected counts, PFC-pause and eye grade — never alerted on alone. The trap: "bad optic" and "hot room / degrading CDU" produce the *same* BER signature. Diagnose the optic in isolation and you RMA a healthy part while the hot spot kills its replacement. Always pull the temperature trend next to the error trend so you can tell a bad *part* from a bad *neighbourhood*.

> [!question] What is TDP, and why did it stop being a per-chip footnote?
> **TDP** (thermal design power) is the sustained wattage a component is engineered to draw and shed. It used to be a spec-sheet line for one chip's heatsink. At AI-rack scale it became a *budget you allocate*: a rack has a fixed kW envelope, and every GPU, switch, NIC, DPU and CDU pump draws against it — so TDP is now the currency in which you decide how many GPUs fit in a domain and how much power is left for fabric radix. It sits right next to PUE (facility overhead) as the two numbers that convert a fixed site power budget into an actual machine.

## Related
[[C4 - Physical Layer and Sideband]] · [[B2 - From Chip to Rack to Cluster]] · [[C1 - The Fabric Map]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[00 - Networking Diagnostics MOC]]
