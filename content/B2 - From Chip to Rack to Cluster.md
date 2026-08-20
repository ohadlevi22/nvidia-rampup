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
last_validated: 2026-08-20
---

# B2 · From Chip to Rack to Cluster

_Business orientation. Read after [[B1 - How a Chip Gets Built]]. ~1h._ Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]].

> [!abstract] TL;DR
> NVIDIA stopped selling _just_ a chip and started designing the whole **NVL72 rack** (72 GPUs wired as one machine), then hands that reference design to manufacturing partners. Three consequences follow, and they _are_ the note: (1) **codesign** — the GPU, NIC, switch, and comms software ride one roadmap as a single system _[this is the spine]_; (2) **who builds the rack** — OEM (branded, supported) vs ODM (white-label, direct to hyperscalers); (3) **two walls** — a 100kW-class rack hits a power wall and a thermal wall, which is why power/cooling became critical-path and, ultimately, a _networking_ constraint. Evening version: chip → codesigned rack → and the rack's power/heat budget silently caps your NVLink domain.

**Where you are:** Business Core · 5 of 22 — **Prerequisites:** [[B1 - How a Chip Gets Built|B1]], [[B0 - NVIDIA Business in One Page|B0]] — **Next:** [[B3 - The Players and the Supply-Chain Map|B3]]

> [!question] Why you care (from your world → this world)
> You already made this exact move — just going _up_ the stack. You stopped shipping a **library** (a component someone else assembles into their system) and started shipping a **hosted service**. The moment you did, you captured everything around the component: the runtime it runs on, the observability that watches it, the ops that keep it alive — more surface area, more margin, more lock-in. The customer no longer buys a part and integrates it; they buy an outcome and you own the boundary.
>
> NVIDIA made a related move going _outward_ from the chip. It still sells GPUs and modules, but it increasingly defines the **NVL72 rack-scale system**—72 GPUs connected through NVLink—as a design manufactured and delivered with partners. That expands NVIDIA content into interconnects, networking, systems software, and architecture while making power, cooling, and manufacturing partners part of the platform's success. Same strategic direction: sell and optimize more of the working system, not only one component.

> [!tip] The one-line version
> A library became a service; a chip expanded into a rack-scale platform. In both cases, the supplier owns more of the outcome and optimization boundary. Do not overextend the analogy: NVIDIA does not book a cooling supplier's revenue merely because it specifies liquid cooling.

Hold that frame, because everything below is a consequence of it: who builds the racks (OEM vs ODM), which NVIDIA products appear around the accelerator, and why power and cooling suppliers now sit on the critical path.

## The skim path

- **The spine is codesign** — the one idea everything hangs off: NVIDIA moved from selling a component to designing a whole system, so the GPU, NIC, switch, and collective-comms software (NCCL) ship together on one roadmap. Read this thread first; the other two lessons are its consequences.
- **Lesson 2 — who builds the rack (OEM vs ODM):** OEM = branded + supported (Dell, HPE, Supermicro); ODM = white-label to spec, direct to hyperscalers (Foxconn, Quanta, Wistron). Skim the car metaphor; the buyer-economics detail is collapsed for later.
- **Lesson 3 — the two walls (power + thermal):** a 100kW-class NVL72 hits a power wall and a thermal wall; that's why Vertiv (cooling) and Delta (power) turned into supply-chain names.
- **The payoff for your job:** the rack's power/thermal budget is a _networking_ constraint — it caps how many GPUs fit in one NVLink domain. That's the [[D3 - Power and Cooling as Network Constraints|D3]] thesis.
- **The one picture to keep:** the die→board→rack→pod→cluster nesting diagram below — it's the spine visual the fabric notes point back to.

---

## Who actually builds the rack: OEM vs ODM

NVIDIA ships a finished GPU package. But customers don't buy chips — they buy **racks**, thousands of them. Two very different kinds of company turn the chip into the rack, and the difference is pure economics.

**OEM** (**O**riginal **E**quipment **M**anufacturer) — Dell, HPE, Supermicro, Lenovo. Sells servers **under its own brand**, with a support contract and a phone number to call. You are buying _their_ product; they stand behind it.

**ODM** (**O**riginal **D**esign **M**anufacturer) — **Foxconn**, **Quanta**, **Wistron**, **Wiwynn**, **Inventec**. Builds hardware to _someone else's_ design, usually unbranded, sold **direct to hyperscalers** who slap their own logo on it.

> [!important] The life metaphor (keep this one)
> **OEM = buying a car from Toyota.** It says Toyota on the badge, Toyota supports it, you pay the Toyota margin for a Toyota product.
> **ODM = Toyota's factory building an unbadged car that Google puts its own logo on.** Same factory, same quality — but it's _white-label / private-label_. Google designed (or specified) the car, Foxconn just built it, and there's no "Foxconn" badge anywhere. In your world: an **OEM is a SaaS vendor** selling you a branded product with a support SLA; an **ODM is a private-label / contract manufacturer** — the company that makes the store-brand cereal that's identical to the name brand, minus the brand.

> [!note]- Buyer economics: why hyperscalers go ODM and enterprises go OEM
> Why the split matters for the business: hyperscalers (Microsoft, Amazon, Google, Meta) are big enough to design their own data centers and don't want to pay the OEM brand margin. They go **direct to ODMs**, buying the rack essentially at cost-plus-build. Smaller buyers — enterprises, HPC shops, anyone who wants a throat to choke — buy from **OEMs** and pay for the brand, the integration, and the support.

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

The line to remember: **OEM = brand + integration/support; ODM = contract design/manufacturing for someone else's system.** Real relationships are more varied than the shorthand: OEMs, ODMs, cloud providers, and NVIDIA can each contribute design, integration, manufacturing, software, and support.

---

## The strategic shift: component → codesigned system

Here is the move stated plainly. NVIDIA used to sell you a GPU, and whoever built the server around it — the OEM/ODM — captured the value of the _system_: the board, the interconnect, the power, the box. Now NVIDIA designs the **whole rack**, the **NVL72** (**NVL** = the **NVLink domain** — the set of GPUs that address each other's memory directly over NVLink, as if they were one machine; **72** = seventy-two GPUs wired together that way, sharing memory over NVLink and **NVSwitch** — the switch chip that lets every GPU in the domain reach every other at full NVLink bandwidth — see the scale-up story in [[C1 - The Fabric Map]]), and hands that reference design down to the ODMs to mass-produce.

By expanding from a component toward a system platform, NVIDIA increases the importance of three surrounding layers:

1. **NVIDIA networking and interconnect** — NVLink/NVSwitch inside the scale-up domain and ConnectX, BlueField, InfiniBand, Spectrum-X, cables, and optics across systems. Q1 FY2027 Data Center networking revenue was **$14.8B**; annualizing one quarter is a run-rate illustration, not reported annual revenue.
2. **Power delivery** — a critical design and deployment constraint supplied largely by the partner ecosystem.
3. **Cooling** — another partner-delivered constraint that determines whether the platform can operate at rated performance.

> [!note]- DGX vs HGX: two products, one seam
> **DGX** is NVIDIA's own-branded turnkey system/platform (buy the finished box from NVIDIA). **HGX** is a server baseboard/platform used by system partners (partners build the box around it). Avoid invented acronym expansions: NVIDIA's current product material uses the brands without defining them as initialisms. NVL72 describes a 72-GPU NVLink system/domain and appears in multiple partner and NVIDIA configurations.

The reason this is a _codesign_ and not just a bundle: the GPU, the NIC, the switch, and the collective-communication software (NCCL) are all built on one roadmap so no single layer is the surprise bottleneck (the [[C1 - The Fabric Map]] point). That's also the diagnostic implication that makes _your_ job exist — a regression can hide in _any_ codesigned layer, and they ship versioned together.

---

## Why racks got so hard: 100kW-class systems inside megawatt-scale sites

Current NVL72 systems are **100kW-class racks**, not 1MW racks. NVIDIA documents approximately **120kW** for DGX GB200 NVL72; its GB300 reference architecture lists up to **142kW**. Megawatt and gigawatt figures refer to multi-rack power domains, data halls, or facilities. Keep the unit boundary explicit.

Two walls appear, and they are the walls the "one room" of scale-up literally runs into:

- **The thermal wall.** Air cooling stopped working. You cannot move that much heat with fans; you have to run liquid (cold plates, direct-to-chip, sometimes immersion) right up to the die, plumbed through a **CDU** (**C**oolant **D**istribution **U**nit — the rack-level heat exchanger that pushes cool liquid out to the cold plates and carries the hot liquid back).
- **The power wall.** Delivering and conditioning that many kilowatts — **busbar**s (the thick solid metal bars that carry the rack's main current instead of ordinary cables), power shelves, **PSU**s (**P**ower **S**upply **U**nit), the conversion losses at every step — becomes a first-class design problem, not an afterthought.

This is why two previously-boring industrial suppliers became AI supply-chain names:

- **Vertiv** — liquid cooling. When the rack passed the air-cooling limit, the cooling vendor became strategic.
- **Delta Electronics** — power (PSUs, power delivery). When the rack passed 100kW, the power vendor became strategic.

> [!important] This is the whole bridge to your day job
> The rack's **power and thermal budget is now a networking constraint**, not a facilities footnote. It caps how many GPUs you can pack into one NVLink domain (the "room" of scale-up has _physical walls_ — power and heat), it's why data centers span buildings (scale-across exists partly because a single site runs out of power), and it's why co-packaged optics matter (optics can be a double-digit share of network power). The full treatment — including why "the fabric is thermal-throttling" is a real diagnosis — lives in [[D3 - Power and Cooling as Network Constraints]].

Here is the nesting, from the die B1 gave you all the way out to a cluster:

```mermaid
flowchart TB
    DIE["Compute die<br/>(packaged GPU from [[B1 - How a Chip Gets Built]])"]:::die
    DIE --> HGX["HGX baseboard<br/>GPUs + NVLink on one board"]:::board
    HGX --> RACK["NVL72 rack<br/>72 GPUs = one NVLink domain<br/>~120–142kW examples · liquid-cooled"]:::rack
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

Notice the two scales in one picture: **inside the NVL72** the 72 GPUs are one memory-semantic domain (scale-up, NVLink) — that's why NVIDIA fought to make the rack _one unit_. **Between racks** you cross into message-semantic scale-out (InfiniBand or Spectrum-X). The rack boundary is the scale-up→scale-out boundary, and it's set by _power and heat_ — you can only fit so many GPUs in one thermal/electrical envelope. That's the deep link between this business note and the fabric map.

---

## How this connects

- **This note's diagram is the spine visual.** The die→board→rack→pod→cluster nesting picture above is the one other notes point back to — when [[C1 - The Fabric Map|C1]] or [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]] say "inside the rack" vs "between racks," this is the picture they mean.
- **The rack boundary _is_ the scale boundary.** The NVL72 rack edge this note draws is exactly the scale-up→scale-out boundary [[C1 - The Fabric Map|C1]] formalizes and [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]] physically wires. Same line, three notes: B2 names it, C1 defines it, D1 cables it.
- **"Power/thermal budget is a networking constraint" is a thesis, not an aside.** [[D3 - Power and Cooling as Network Constraints|D3]] proves it: the two walls here cap how many GPUs fit in one NVLink domain, so a power/cooling limit is silently a topology limit.
- **Prereqs feed in, players come next.** The packaged die comes from [[B1 - How a Chip Gets Built|B1]]; the business framing from [[B0 - NVIDIA Business in One Page|B0]]. Next, [[B3 - The Players and the Supply-Chain Map|B3]] names the companies sitting at each box of the OEM/ODM diagram.

Relation map (one line to memorize):

```mermaid
flowchart LR
    B2["B2 · rack boundary<br/>(this note names it)"]:::b2
    C1["C1 · scale-up ↔ scale-out<br/>boundary defined"]:::c1
    D1["D1 · the boundary<br/>physically wired"]:::d1
    D3["D3 · power/thermal =<br/>the constraint that sets it"]:::d3
    B2 -->|"same line, formalized"| C1
    C1 -->|"same line, cabled"| D1
    B2 -->|"the wall that caps the domain"| D3
    classDef b2 fill:#76b900,color:#fff
    classDef c1 fill:#2b6cb0,color:#fff
    classDef d1 fill:#805ad5,color:#fff
    classDef d3 fill:#c53030,color:#fff
```

---

## Answer for yourself (talking points)

> [!question] Explain OEM vs ODM in one breath, with the car metaphor.
> OEM sells servers under its own brand with a support contract — Dell, HPE, Supermicro — that's _buying a car from Toyota_. ODM builds to someone else's design, unbranded, direct to hyperscalers — Foxconn, Quanta, Wistron — that's _Toyota's factory building an unbadged car Google puts its own logo on_ (white-label / private-label). Hyperscalers buy ODM to strip the brand margin; enterprises buy OEM because they want a throat to choke.

> [!question] What did NVIDIA actually change by designing the NVL72 rack instead of just selling GPUs?
> It expanded from a component supplier into a codesigned platform and system architect. NVIDIA captures more compute, interconnect, networking, and software content; partners still manufacture and supply much of the rack, power, and cooling stack. The strategic gain is more control over workload performance and a larger NVIDIA bill of materials—not ownership of every partner's revenue.

> [!question] Why are Vertiv and Delta Electronics suddenly on an AI supply-chain map?
> Because an NVL72 is a 100kW-class rack. Direct liquid cooling and high-density power delivery therefore become part of system qualification. **Vertiv** and **Delta** are representative ecosystem suppliers, but do not confuse their supplied content with NVIDIA revenue.

> [!question] Why does the rack boundary matter for networking diagnostics?
> The rack is the scale-up→scale-out seam. Inside the NVL72, 72 GPUs are one memory-semantic NVLink domain; between racks it's message-semantic InfiniBand/Ethernet. What sets how many GPUs fit in one domain is _power and thermal budget_, not networking preference — so a power/cooling limit is silently a networking-topology limit. And because the rack is a codesigned system, a "slow" symptom can live in any layer that shipped together. See [[D3 - Power and Cooling as Network Constraints]] and [[C1 - The Fabric Map]].

> [!question] DGX vs HGX — what's the difference and why does NVIDIA sell both?
> **HGX** is a partner-oriented server platform/baseboard; **DGX** is NVIDIA's branded turnkey platform. They offer different integration, channel, and support choices. “Capture the whole margin” is too simplistic because even DGX systems contain partner manufacturing and components.

> [!question] Check yourself
> Cover the answers above and try these cold:
> - Which of the three lessons is the _spine_, and why are the other two "consequences"?
> - Give the OEM vs ODM split in one breath using the car metaphor — and say which buyer picks which, and why.
> - An NVL72 is ~120–142kW. Name the two walls that creates, and the supplier that shows up at each.
> - Finish the sentence: "The rack boundary is the ____→____ seam, and what sets it is ____, not networking preference."
> - Why does a power/cooling limit end up being a _networking-topology_ limit?

## Primary sources

- [NVIDIA FY2026 Form 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm) — platform strategy, partner channel, and transition toward full-scale data-center solutions.
- [NVIDIA Q1 FY2027 results](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-First-Quarter-Fiscal-2027/default.aspx) — $14.8B Data Center networking disclosure.
- [DGX GB rack hardware guide](https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html) — approximately 120kW for GB200 NVL72.
- [GB300 NVL72 reference architecture](https://docs.nvidia.com/enterprise-reference-architectures/nvl72-ai-factory/latest/components.html) — up to 142kW for the referenced rack.

## Related

[[B1 - How a Chip Gets Built]] · [[B3 - The Players and the Supply-Chain Map]] · [[D3 - Power and Cooling as Network Constraints]] · [[C1 - The Fabric Map]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[00 - Networking Diagnostics MOC]]

---

**← Previous:** [[B1 - How a Chip Gets Built|B1]] · **Next:** [[B3 - The Players and the Supply-Chain Map|B3]] →
