---
title: "B0 · NVIDIA Business in One Page"
tags:
  - nvidia
  - business
  - orientation
  - financials
budget: ~90m
priority: start-here
last_validated: 2026-08-20
---

# B0 · NVIDIA Business in One Page

_The minimum viable business model. Read this first, then use B1–B7 to unpack each box._ Part of [[00 - Networking Diagnostics MOC]].

> [!abstract] TL;DR
> NVIDIA no longer sells "a chip" — it sells a whole **accelerated-computing platform** (processors + rack systems + networking + software) designed together, and the customer pays for a business outcome: work finished faster and cheaper per unit.
> That is why **networking is now material to the business**, not a side accessory — and it is the reason this entire study track exists. The one-page facts to hold: Data Center is ~92% of revenue, gross margin is high (~75%), and two unnamed customers are 22% and 14% of revenue.

**Where you are:** Start Here · 1 of 22 — **Prerequisites:** none — **Next:** [[00 - Big Picture - The AI Networking Ecosystem|Big Picture]]

> [!question] Why you care (from your world → this world)
> You already ship software where the *system* is the product: an LLM app is not "the model" — it is the model plus retrieval, plus the serving stack, plus the network hops between them, and a slow p99 usually lives in one of the seams, not the model weights. NVIDIA's whole business rests on that same intuition, scaled to hardware: the money is not in one fast chip but in the *whole* fabric of chips, links, and software finishing a job together. Read this page as the business reason a networking-diagnostics role at NVIDIA exists at all — someone has to keep that fabric fast, and the fabric is where the value is.

## The skim path

A tired reader can get the whole page from these six bullets in two minutes:

- **Product vs platform.** A product wins a benchmark; a platform wins when every developer, cloud, and OEM (Original Equipment Manufacturer — the branded box builders) assumes it exists. NVIDIA sells the platform.
- **Six layers, one purchase.** Compute → scale-up links → scale-out/across networking → systems → software → market development. The customer buys one outcome, not six line items.
- **Networking is material now.** Because the *data center* — not the chip — is the unit of compute, the wires between GPUs (Graphics Processing Units) are part of the product, not plumbing.
- **The money map.** Data Center is ~92% of revenue; gross margin (revenue left after the direct cost of goods) is ~75%; two unnamed customers are 22% and 14%.
- **The flywheel.** More workloads → more platform demand → more installed compute → more software/ecosystem → cheaper per job → more workloads. Cash from the installed base funds a fast annual roadmap.
- **What could break it.** Customers building their own chips, open networking standards, supply concentration, power/deployment limits, and export controls.

> [!important] The thesis
> NVIDIA is no longer best understood as a company that sells GPU (Graphics Processing Unit) chips. It sells an **accelerated-computing platform**: processors, rack-scale systems, networking, software, models, tools, and services that are designed together. The customer buys a lower **time-to-solution** (how long until the job is done) or **cost per token** (dollars per unit of AI output), while NVIDIA captures value across more of the system.

## What the company sells

The table below is the heart of the one-pager — keep it visible. Read it top to bottom as one stack a customer buys as a single outcome, not as six separate catalog items. Two vocabulary notes before you start, because the terms repeat:

- **Scale-up** means making many GPUs *inside one rack* behave like one bigger GPU, over a very fast memory-style link called **NVLink** (NVIDIA's proprietary GPU-to-GPU interconnect).
- **Scale-out / scale-across** means connecting *many racks* — and *many buildings* — into one training job, over a network (either **InfiniBand**, a low-latency fabric NVIDIA owns via its Quantum switches, or **Ethernet**, the standard data-center network, in NVIDIA's tuned **Spectrum-X** form).

| Layer                  | Representative products                                                           | Customer outcome                                                      | How NVIDIA captures value                                                  |
| ---------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Compute**            | Rubin/Blackwell GPUs, Vera/Grace CPUs                                             | Faster training, inference, simulation, and data processing           | Accelerators, modules, and systems                                         |
| **Scale-up**           | NVLink, NVLink Switch                                                             | Many GPUs behave like a larger accelerator                            | Interconnect silicon and rack-scale architecture                           |
| **Scale-out / across** | ConnectX, BlueField, Quantum InfiniBand, Spectrum-X Ethernet, LinkX               | Keep expensive accelerators fed and synchronized                      | Adapters, DPUs, switches, cables, optics, and software                     |
| **Systems**            | HGX, DGX, NVL72, reference architectures                                          | Faster deployment and a validated bill of materials                   | More NVIDIA content per deployment; partner-led manufacturing and delivery |
| **Software platform**  | CUDA, CUDA-X libraries, NCCL, TensorRT, Dynamo, AI Enterprise, NIM, domain stacks | Developer productivity, optimized performance, and production support | Hardware pull-through plus paid software and support                       |
| **Market development** | Nemotron, Cosmos, DRIVE, Omniverse, robotics and industry frameworks              | A shorter path from an idea to an accelerated workload                | Expands the workloads and industries that need the platform                |

A few of the acronyms in the scale-out row are worth expanding, because they come back in the C-track:

- **ConnectX** — the network interface card (the "NIC," the part that puts a server on the network).
- **BlueField** — a **DPU** (Data Processing Unit): a NIC with its own onboard CPU, so networking, storage, and security work runs *on the card* instead of stealing cycles from the expensive GPUs.
- **NCCL** (NVIDIA Collective Communications Library, said "nickel") — the software that coordinates the group data-exchange steps (all the GPUs summing their results together) that every training run depends on.

The important distinction is **product versus platform**. A product wins a benchmark. A platform wins when developers, clouds, OEMs, models, and tools all assume it exists. The diagram below is that idea: one chip is only the seed of a six-layer stack the customer buys as a *single* completed-work outcome.

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    CHIP["What you think you're buying:<br/><b>one GPU chip</b>"] ==> STACK

    subgraph STACK["What you're actually buying: one platform, six layers"]
        direction TB
        L1["① Compute — GPUs + CPUs"]
        L2["② Scale-up — NVLink inside the rack"]
        L3["③ Scale-out/across — ConnectX · BlueField · InfiniBand · Spectrum-X"]
        L4["④ Systems — HGX · DGX · NVL72"]
        L5["⑤ Software — CUDA · NCCL · libraries"]
        L6["⑥ Market development — domain frameworks"]
        L1 --> L2 --> L3 --> L4 --> L5 --> L6
    end

    STACK ==> OUT["One outcome the customer pays for:<br/><b>lower time-to-solution / cost per token</b>"]
```

</div>

## The latest financial snapshot

NVIDIA uses a late-January fiscal year, so fiscal-year labels run ahead of the calendar. The latest filed quarter available when this page was validated is **Q1 FY2027, ended April 26, 2026**. The single takeaway: one business — the data center — dominates, and the margin on it is high. (**Gross margin** is the share of revenue left after the direct cost of building the product; a high number is evidence the value is in the platform, not just the raw parts.)

| Metric                             |      Value | Why it matters                                                                      |
| ---------------------------------- | ---------: | ----------------------------------------------------------------------------------- |
| Total revenue                      | **$81.6B** | Scale of the company in one quarter                                                 |
| Data Center revenue                | **$75.2B** | About 92% of total revenue; the center of gravity                                   |
| Hyperscale revenue                 | **$37.9B** | Public clouds and the largest consumer-internet companies                           |
| AI Clouds, Industrial & Enterprise | **$37.4B** | Neoclouds, sovereign AI, industrial, and enterprise demand                          |
| Edge Computing                     |  **$6.4B** | The new reporting bucket for client/edge businesses                                 |
| GAAP gross margin                  |  **74.9%** | Evidence of high platform value, tempered by system mix and product transitions     |
| Data Center networking revenue     | **$14.8B** | An older submarket view NVIDIA disclosed for the quarter; a 35% sequential increase |

Two more terms from that table, since they name *who* the customers are:

- **Hyperscaler** — a company that runs data centers at enormous scale (the big public clouds and the largest consumer-internet firms).
- **Neocloud** — a newer, GPU-first cloud built specifically to rent AI compute, rather than a general-purpose cloud that added GPUs.

There is one genuinely confusing thing about these numbers: NVIDIA reports them two different ways at once, and mixing them produces nonsense. That detail is opt-in below — the number you actually need is "Data Center is ~92%."

> [!note]- The two-taxonomy trap: why "Data Center," "Compute & Networking," and "networking revenue" are not the same line
> NVIDIA presents its revenue through **two different lenses simultaneously**, and they do not add up across each other:
>
> - **SEC reportable segments** (the accounting view, in the official filings): **Compute & Networking**, and **Graphics**.
> - **Market platforms** (a business/marketing view, beginning Q1 FY2027): **Data Center** — itself split into **Hyperscale** and **AI Clouds, Industrial & Enterprise** — and **Edge Computing**.
>
> Do not mix these taxonomies. "Data Center," "Compute & Networking," and "networking revenue" are three different slices drawn with three different knives. The $14.8B "Data Center networking revenue" is a *submarket* disclosure, not the same thing as the "Networking" half of the "Compute & Networking" accounting segment. In an interview, naming which lens you are using is itself a signal that you read the filings rather than a headline. This distinction is developed further in [[B7 - Strategy Risks and Scorecard|B7]].

## Who pays, and how the product reaches them

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    NV["NVIDIA<br/>platform design + IP"] --> DIRECT["Direct customers<br/>CSPs · OEMs · ODMs · distributors<br/>system integrators · model makers"]
    DIRECT --> END["End demand<br/>hyperscalers · neoclouds · labs<br/>enterprises · public sector"]
    NV --> SW["Developer + software ecosystem<br/>frameworks · ISVs · model builders"]
    SW --> END
    END -->|"workloads and utilization"| NV
```

</div>

NVIDIA can sell directly, but much of the ecosystem is partner-delivered. **OEMs** (Original Equipment Manufacturers) provide branded systems and support; **ODMs** (Original Design Manufacturers — the contract builders who manufacture to someone else's design) build to a customer or reference design; clouds rent capacity; system integrators assemble deployments; developers make the platform useful. This is why "customer" can mean the invoiced direct buyer *or* the end user creating demand — a distinction [[B5 - The Customers Are the Threat|B5]] turns into a whole strategy.

Customer concentration matters. In FY2026, one unnamed direct customer represented **22%** of revenue and another represented **14%**. NVIDIA also says some estimated indirect customers individually represented at least 10%. Do not guess their identities from those disclosures. This 22%/14% fact is previewed here and developed as a tracked risk in [[B5 - The Customers Are the Threat|B5]] and [[B7 - Strategy Risks and Scorecard|B7]].

## The business flywheel

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    A["More accelerated workloads"] --> B["More platform demand"]
    B --> C["More installed compute + networking"]
    C --> D["More developers, libraries, models, and tools"]
    D --> E["Lower time-to-solution and cost per workload"]
    E --> A
    C --> F["More cash for annual platform R&D"]
    F --> B
```

</div>

The flywheel has four reinforcing parts:

1. **Performance and economics:** customers care about completed work — tokens, simulations, training runs — not a chip benchmark in isolation.
2. **Full-stack co-design:** bottlenecks can move from compute to memory, networking, power, or software, so NVIDIA optimizes across the system.
3. **Ecosystem:** CUDA (NVIDIA's programming platform for its GPUs) and its libraries reduce switching and porting friction; cloud and server partners broaden distribution. This is the moat [[B6 - Why It Holds - the CUDA Moat|B6]] dissects.
4. **Cadence and reinvestment:** a large installed base and cash generation fund a rapid architecture and software roadmap.

A term the flywheel leans on: **pull-through** is the effect where selling one layer *drags* sales of the others — a customer who adopts CUDA needs the GPUs it runs on, and the networking to connect them. Software pulls hardware through, and vice versa.

> [!note]- What could break the flywheel (the risk list — developed in full in B4/B5/B7)
> Every reinforcing loop can run in reverse. These are the forces the B-track treats seriously; each is unpacked in a later note, so they are opt-in here:
>
> - **Customer alternatives:** Google TPU, AWS Trainium, Meta MTIA, Microsoft Maia, AMD accelerators, and other custom silicon can win workloads on economics or strategic control. → [[B5 - The Customers Are the Threat|B5]]
> - **Open interconnects:** Ultra Ethernet and UALink aim to reduce dependence on proprietary networking and scale-up links. → [[B4 - The Competitive and Protocol War|B4]]
> - **Supply concentration:** NVIDIA is fabless (it designs chips but pays outside foundries to build them) and relies on foundries, packaging, memory, substrates, assembly, and optics partners. → [[B1 - How a Chip Gets Built|B1]], [[B3 - The Players and the Supply-Chain Map|B3]]
> - **Power and deployment:** a purchase order is not revenue until customers can finance, power, cool, network, and bring up the system.
> - **Export controls and geopolitics:** market access and product design can change with regulation; in its Q1 FY2027 filing NVIDIA said it was effectively foreclosed from China's data-center compute market.
> - **Execution:** annual platform transitions increase qualification, inventory, yield, software, and customer-readiness risk.
>
> [[B7 - Strategy Risks and Scorecard|B7]] turns this list into a mechanism → signal → countermeasure risk register you can update quarterly.

## Five sentences you should be able to say cold

1. NVIDIA sells an accelerated-computing **platform**, not just GPU chips.
2. Data Center is the business center of gravity, and networking is now material because the data center is the unit of compute.
3. CUDA, libraries, frameworks, systems, and partner distribution reinforce the hardware advantage.
4. The strongest challenge is not one rival chip; it is customers and standards bodies building credible alternative stacks.
5. The limiting resource can be silicon, HBM, packaging, networking, power, software readiness, capital, or regulation — so the company competes from chip to data center.

## How this connects

This page is the **index**; each B-note lifts one box off it and unpacks it. Three connections are worth stating outright:

- **B0 is the one-page index that B1–B7 each expand.** You read it first, and you come back to it — reread it right before the [[E1 - Business Familiarity Capstone|E1]] capstone and check whether every sentence now has a mechanism behind it.
- **"Networking is material" is the business reason the whole C-technical track exists.** If the wires between GPUs were plumbing, no one would pay for a diagnostics engineer to keep them fast. Because the data center is the unit of compute, they do.
- **The 22% / 14% customer concentration previewed here** is developed into a strategy in [[B5 - The Customers Are the Threat|B5]] — the customers big enough to be 22% of revenue are exactly the ones big enough to build their own chips.

Each product-layer row above points at the note that opens it up:

<div style="overflow-x:auto;">

```mermaid
flowchart TB
    B0["<b>B0</b><br/>Business in one page<br/>(this note)"]
    B0 --> B1["<b>B1</b> How a chip gets built<br/><i>Compute layer</i>"]
    B0 --> B2["<b>B2</b> Chip → rack → cluster<br/><i>Systems layer</i>"]
    B0 --> B3["<b>B3</b> Players & supply-chain map<br/><i>who delivers each layer</i>"]
    B0 --> B4["<b>B4</b> Competitive & protocol war<br/><i>Scale-up/out/across</i>"]
    B0 --> B5["<b>B5</b> The customers are the threat<br/><i>22% / 14% concentration</i>"]
    B0 --> B6["<b>B6</b> The CUDA moat<br/><i>Software layer</i>"]
    B0 --> B7["<b>B7</b> Risks & scorecard<br/><i>what breaks the flywheel</i>"]
    B4 -.technical spine.-> C1["<b>C1</b> The Fabric Map<br/><i>three scales, in depth</i>"]
```

</div>

> [!question] Check yourself
> Try these closed-book before moving on:
>
> 1. What is the difference between a **product** and a **platform**, and which one does NVIDIA sell?
> 2. Roughly what share of revenue is **Data Center**, and why does that make networking "material" to the business?
> 3. Name the **six layers** the platform sells — and for any two, which later note unpacks them?
> 4. Why are the **two reporting taxonomies** ("Compute & Networking" vs "Data Center") dangerous to mix?
> 5. Give three things that could **break the flywheel**, and for each, name the note that develops it.

> [!question] How does NVIDIA make money without calling every dollar "GPU revenue"?
> Walk from processors to systems, networking, software, and partner-delivered deployments. Explain that NVIDIA reports accounting segments differently from product families.

> [!question] Why can a network improvement create compute value?
> A synchronized AI workload is only as useful as the rate at which the whole system completes work. Better fabric utilization raises the output of already-installed accelerators.

> [!question] What is the strongest bull case and strongest bear case?
> Bull: full-stack co-design, ecosystem, rapid cadence, and expanding workloads compound. Bear: customers internalize silicon, open standards commoditize links, deployment constraints slow orders, and regulation removes markets.

## Primary sources

- [NVIDIA FY2026 Form 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm) — business model, segments, channel, customer concentration, supply chain, and risks.
- [NVIDIA Q1 FY2027 Form 10-Q](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000052/nvda-20260426.htm) — current revenue presentation and risk updates.
- [NVIDIA Q1 FY2027 results](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-First-Quarter-Fiscal-2027/default.aspx) — networking submarket disclosure and headline financials.

## Next

Read [[00 - Big Picture - The AI Networking Ecosystem]] for the workload-to-system story, then B1→B7. Return here before the [[E1 - Business Familiarity Capstone]] and see whether every sentence now has mechanism behind it.

**← Previous:** _(start)_ · **Next:** [[00 - Big Picture - The AI Networking Ecosystem|Big Picture]] →
