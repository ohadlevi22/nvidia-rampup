---
title: "B2 · From Chip to Rack to Cluster"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-b2
  - business
  - supply-chain
  - interview-prep
budget: ~1h
priority: do-second
---
# B2 · From Chip to Rack to Cluster

*Business orientation. Read after [[B1 - How a Chip Gets Built]]. ~1h.* Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]].

## From your world → this world

You already made this exact move — just going *up* the stack. You stopped shipping a **library** (a component someone else assembles into their system) and started shipping a **hosted service**. The moment you did, you captured everything around the component: the runtime it runs on, the observability that watches it, the ops that keep it alive — more surface area, more margin, more lock-in. The customer no longer buys a part and integrates it; they buy an outcome and you own the boundary.

NVIDIA did the *identical* thing, going *down* the stack. It stopped selling a **GPU** (a component someone else assembles into a server) and started selling the **NVL72 rack** — 72 GPUs wired as one machine — as a reference design it hands to manufacturers. The moment it did, it captured everything around the chip: the network between the GPUs, the power delivery feeding them, the cooling hauling the heat away. Same play, opposite direction. Selling the *whole building*, not just the beams.

> [!tip] The one-line version
> A library became a service; a chip became a rack. Both are the same strategic move — **stop selling the component, start selling the codesigned system** — and both capture the runtime, the observability, and the margin that used to belong to whoever assembled your part.

Hold that frame, because everything below is a consequence of it: who builds the racks (OEM vs ODM), what NVIDIA newly gets paid for (network + power + cooling), and why two boring industrial suppliers — a cooling company and a power company — suddenly appear on an AI-chip supply chain.

---

## Who actually builds the rack: OEM vs ODM

NVIDIA ships a finished GPU package. But customers don't buy chips — they buy **racks**, thousands of them. Two very different kinds of company turn the chip into the rack, and the difference is pure economics.

**OEM** (**O**riginal **E**quipment **M**anufacturer) — Dell, HPE, Supermicro, Lenovo. Sells servers **under its own brand**, with a support contract and a phone number to call. You are buying *their* product; they stand behind it.

**ODM** (**O**riginal **D**esign **M**anufacturer) — **Foxconn**, **Quanta**, **Wistron**, **Wiwynn**, **Inventec**. Builds hardware to *someone else's* design, usually unbranded, sold **direct to hyperscalers** who slap their own logo on it.

> [!important] The life metaphor (keep this one)
> **OEM = buying a car from Toyota.** It says Toyota on the badge, Toyota supports it, you pay the Toyota margin for a Toyota product.
> **ODM = Toyota's factory building an unbadged car that Google puts its own logo on.** Same factory, same quality — but it's *white-label / private-label*. Google designed (or specified) the car, Foxconn just built it, and there's no "Foxconn" badge anywhere. In your world: an **OEM is a SaaS vendor** selling you a branded product with a support SLA; an **ODM is a private-label / contract manufacturer** — the company that makes the store-brand cereal that's identical to the name brand, minus the brand.

Why the split matters for the business: hyperscalers (Microsoft, Amazon, Google, Meta) are big enough to design their own data centers and don't want to pay the OEM brand margin. They go **direct to ODMs**, buying the rack essentially at cost-plus-build. Smaller buyers — enterprises, HPC shops, anyone who wants a throat to choke — buy from **OEMs** and pay for the brand, the integration, and the support.

```mermaid
flowchart LR
    NV["NVIDIA<br/>designs the GPU<br/>+ the NVL72 rack<br/>reference design"]:::nv
    NV -->|"reference design"| OEM["OEM<br/>(Dell, HPE, Supermicro)<br/>brands it, supports it"]:::oem
    NV -->|"reference design"| ODM["ODM<br/>(Foxconn, Quanta, Wistron)<br/>builds unbadged to spec"]:::odm
    OEM -->|"branded server<br/>+ support contract"| ENT["Enterprises / HPC<br/>want a throat to choke"]:::buyer
    ODM -->|"white-label rack<br/>at cost-plus-build"| HYP["Hyperscalers<br/>(MSFT, AMZN, GOOG, META)<br/>put their own logo on"]:::buyer
    classDef nv fill:#76b900,color:#fff
    classDef oem fill:#2b6cb0,color:#fff
    classDef odm fill:#805ad5,color:#fff
    classDef buyer fill:#d69e2e,color:#fff
```

The line to remember: **OEM = brand + support + margin; ODM = your design, my factory, your logo.** The hyperscalers moved to ODMs to strip out the brand margin — which is exactly why NVIDIA moved *its* value capture up into the rack design itself, where neither the OEM nor the ODM can compete.

---

## The strategic shift: component → codesigned system

Here is the move stated plainly. NVIDIA used to sell you a GPU, and whoever built the server around it — the OEM/ODM — captured the value of the *system*: the board, the interconnect, the power, the box. Now NVIDIA designs the **whole rack**, the **NVL72** (**NVL** = NVLink domain; **72** = seventy-two GPUs wired together as *one* machine, sharing memory over NVLink/NVSwitch — see the scale-up story in [[C1 - The Fabric Map]]), and hands that reference design down to the ODMs to mass-produce.

By moving from a component to a system, NVIDIA now gets paid for three things it never sold before:

1. **The network** — the NVLink/NVSwitch fabric *inside* the rack (scale-up) and the ConnectX/Spectrum/Quantum gear connecting racks (scale-out). This is the Mellanox thesis: you can't sell the fastest GPU and let a mediocre network starve it, so sell the network too. Networking is now a **~$60B annualized** run-rate (Q1 FY2027 networking revenue $14.8B, up 199% YoY — nearly 20% of Data Center revenue), NVIDIA's second-biggest line.
2. **The power delivery** — feeding >100kW into one rack is its own engineering problem (see below).
3. **The cooling** — hauling >100kW of heat out is another.

> [!tip] Two products, one seam
> The **DGX** (**D**eep-learning **G**PU e**X**periment / DGX system) is NVIDIA's *own-branded* full system — the OEM-of-itself, sold as a turnkey box. The **HGX** (**H**yperscale **G**PU e**X**press) is the *baseboard* — the GPU-and-NVLink board NVIDIA sells to OEMs/ODMs to build their *own* servers around. HGX is how NVIDIA seeds the codesign into everyone else's box; DGX is how it sells the whole thing itself. NVL72 is the rack-scale generalization of both.

The reason this is a *codesign* and not just a bundle: the GPU, the NIC, the switch, and the collective-communication software (NCCL) are all built on one roadmap so no single layer is the surprise bottleneck (the [[C1 - The Fabric Map]] point). That's also the diagnostic implication that makes *your* job exist — a regression can hide in *any* codesigned layer, and they ship versioned together.

---

## Why racks got so hard: >100kW → 1MW, and two new names

An NVL72 draws **>100kW** and the roadmap heads toward **1MW per rack**. To feel that: a typical home runs on a handful of kW; a single AI rack now pulls the power of a small *street*, and dumps all of it back out as heat into a space the size of a refrigerator.

Two walls appear, and they are the walls the "one room" of scale-up literally runs into:

- **The thermal wall.** Air cooling stopped working. You cannot move that much heat with fans; you have to run liquid (cold plates, direct-to-chip, sometimes immersion) right up to the die.
- **The power wall.** Delivering and conditioning that many kilowatts — busbars, power shelves, **PSU**s (**P**ower **S**upply **U**nit), the conversion losses at every step — becomes a first-class design problem, not an afterthought.

This is why two previously-boring industrial suppliers became AI supply-chain names:

- **Vertiv** — liquid cooling. When the rack passed the air-cooling limit, the cooling vendor became strategic.
- **Delta Electronics** — power (PSUs, power delivery). When the rack passed 100kW, the power vendor became strategic.

> [!important] This is the whole bridge to your day job
> The rack's **power and thermal budget is now a networking constraint**, not a facilities footnote. It caps how many GPUs you can pack into one NVLink domain (the "room" of scale-up has *physical walls* — power and heat), it's why data centers span buildings (scale-across exists partly because a single site runs out of power), and it's why co-packaged optics matter (optics can be a double-digit share of network power). The full treatment — including why "the fabric is thermal-throttling" is a real diagnosis — lives in [[D3 - Power and Cooling as Network Constraints]].

Here is the nesting, from the die B1 gave you all the way out to a cluster:

```mermaid
flowchart TB
    DIE["Compute die<br/>(packaged GPU from [[B1 - How a Chip Gets Built]])"]:::die
    DIE --> HGX["HGX baseboard<br/>GPUs + NVLink on one board"]:::board
    HGX --> RACK["NVL72 rack<br/>72 GPUs = ONE NVLink domain<br/>&gt;100kW → 1MW · liquid-cooled"]:::rack
    RACK --> POD["Pod<br/>racks joined by scale-out fabric<br/>(InfiniBand / Spectrum-X)"]:::pod
    POD --> CLUSTER["Cluster<br/>10k–100k+ GPUs<br/>one synchronized training job"]:::cluster
    RACK -. "power" .-> DELTA["Delta Electronics<br/>PSUs / power delivery"]:::supply
    RACK -. "heat" .-> VERTIV["Vertiv<br/>liquid cooling"]:::supply
    classDef die fill:#718096,color:#fff
    classDef board fill:#2b6cb0,color:#fff
    classDef rack fill:#76b900,color:#fff
    classDef pod fill:#805ad5,color:#fff
    classDef cluster fill:#d69e2e,color:#fff
    classDef supply fill:#c53030,color:#fff
```

Notice the two scales in one picture: **inside the NVL72** the 72 GPUs are one memory-semantic domain (scale-up, NVLink) — that's why NVIDIA fought to make the rack *one unit*. **Between racks** you cross into message-semantic scale-out (InfiniBand or Spectrum-X). The rack boundary is the scale-up→scale-out boundary, and it's set by *power and heat* — you can only fit so many GPUs in one thermal/electrical envelope. That's the deep link between this business note and the fabric map.

---

## Answer for yourself (talking points)

> [!question] Explain OEM vs ODM in one breath, with the car metaphor.
> OEM sells servers under its own brand with a support contract — Dell, HPE, Supermicro — that's *buying a car from Toyota*. ODM builds to someone else's design, unbranded, direct to hyperscalers — Foxconn, Quanta, Wistron — that's *Toyota's factory building an unbadged car Google puts its own logo on* (white-label / private-label). Hyperscalers buy ODM to strip the brand margin; enterprises buy OEM because they want a throat to choke.

> [!question] What did NVIDIA actually change by designing the NVL72 rack instead of just selling GPUs?
> It moved from selling a **component** to selling a **codesigned system**. That let it capture three revenue streams it never had: the network (NVLink inside + InfiniBand/Spectrum between racks — now ~$60B annualized), the power delivery, and the cooling. Same move I made shipping a hosted service instead of a library — you capture the runtime, observability, and margin around the part, not just the part.

> [!question] Why are Vertiv and Delta Electronics suddenly on an AI supply-chain map?
> Because an NVL72 draws >100kW heading to 1MW. Air cooling stopped working, so **Vertiv** (liquid cooling) became strategic; delivering that many kilowatts became a design problem, so **Delta** (power / PSUs) became strategic. Power and heat are now first-class rack constraints — the physical walls of scale-up.

> [!question] Why does the rack boundary matter for networking diagnostics?
> The rack is the scale-up→scale-out seam. Inside the NVL72, 72 GPUs are one memory-semantic NVLink domain; between racks it's message-semantic InfiniBand/Ethernet. What sets how many GPUs fit in one domain is *power and thermal budget*, not networking preference — so a power/cooling limit is silently a networking-topology limit. And because the rack is a codesigned system, a "slow" symptom can live in any layer that shipped together. See [[D3 - Power and Cooling as Network Constraints]] and [[C1 - The Fabric Map]].

> [!question] DGX vs HGX — what's the difference and why does NVIDIA sell both?
> **HGX** is the baseboard (GPUs + NVLink) NVIDIA sells to OEMs/ODMs to build their *own* servers around — it seeds the codesign into everyone's box. **DGX** is NVIDIA's own-branded turnkey system — NVIDIA acting as its own OEM. HGX = spread the platform; DGX = capture the whole margin yourself. NVL72 is the rack-scale version of the same idea.

## Related
[[B1 - How a Chip Gets Built]] · [[B3 - The Players and the Supply-Chain Map]] · [[D3 - Power and Cooling as Network Constraints]] · [[C1 - The Fabric Map]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[00 - Networking Diagnostics MOC]]
