---
title: "B5 · Customers, Concentration & Custom Silicon"
tags:
  - nvidia
  - business
  - customers
  - competition
budget: ~2h
priority: business-core
last_validated: 2026-08-20
---

# B5 · Customers, Concentration & Custom Silicon

_The original title—“The Customers Are the Threat”—is memorable but too absolute. Customers can simultaneously expand NVIDIA's market, bargain for alternatives, and build internal silicon._ Part of [[00 - Networking Diagnostics MOC]].

> [!abstract] TL;DR
> NVIDIA's biggest customers are also its most capable would-be competitors. The same hyperscalers that place multi-billion-dollar GPU orders (one was **22%** of FY2026 revenue, another **14%**) are the ones building their own accelerators—Google's TPU, AWS's Trainium, Meta's MTIA, Microsoft's Maia. That is not a paradox, it is **build-versus-buy at infrastructure scale**: an operator builds a custom stack for its stable, high-volume workloads and keeps buying NVIDIA for the frontier, external, and fast-changing ones. Almost everyone runs a **portfolio of both**. So "custom silicon exists" does not mean "NVIDIA loses"—the real question is the *share of workload growth and economics*, and whether a challenger can replace a whole working system, not just match a matrix-multiply. Concentration and ecosystem financing (the $2B CoreWeave stake, the >$500B partner platforms) are real risks, but they demand contract-level analysis, not slogans like "circular financing."

**Where you are:** Business Core · 9 of 22 — **Prerequisites:** [[B0 - NVIDIA Business in One Page|B0]], [[B4 - The Competitive and Protocol War|B4]] — **Next:** [[B7 - Strategy Risks and Scorecard|B7]]

> [!question] Why you care (from your world → this world)
> As a networking-diagnostics engineer you already know the pattern: a customer that buys your box today can integrate its function tomorrow once the workload is stable and the volume justifies an in-house design. Merchant silicon versus in-house ASICs is the same story switch vendors have lived through for two decades—buy the flexible general part while the problem is moving, build the fixed-function part once it stops moving. NVIDIA is now the merchant vendor in that story, and its customers are the integrators. Understanding *when* build-versus-buy tips, and *why the winning unit is a whole stack and not a chip*, is exactly the judgment you will need to read this market—and it maps cleanly onto the switch/NIC/offload decisions you already reason about.

## The skim path

- **Customers are complements *and* competitors.** Their spending expands NVIDIA's market; their scale gives them the means to internalize workloads and negotiate.
- **Concentration is real and disclosed:** two unnamed direct customers at **22%** and **14%** of FY2026 revenue; some indirect customers over 10%. Identities are *not* disclosed.
- **Why customers build chips = build-versus-buy.** Buy = speed, ecosystem, flexibility. Build = cost/power/control on stable, high-volume workloads you own end to end.
- **The contest is stack versus stack**, not GPU versus ASIC—each custom chip ships glued to its own compiler, framework, networking, and cloud.
- **"Custom wins" ≠ "NVIDIA loses":** operators run a portfolio, so watch the *share of growth*, not the *existence of an alternative*.
- **Ecosystem financing (CoreWeave, the >$500B platforms) needs contract-level analysis**, not the "circular financing" slogan. Collapsibles below hold the six-question checklist and the watchlist.

## The stakes first: why this chapter matters before any definitions

Before the taxonomy, hold the concrete stakes in view, because they are what make the definitions worth learning.

- **A handful of customers move the whole revenue line.** When one buyer is 22% of revenue and another is 14%, a single hyperscaler pausing or re-timing its buildout swings a quarter. Concentration is a *reported risk factor*, not a rumor.
- **Those same buyers ship competing silicon.** Every one of the top accounts—Google, Amazon, Meta, Microsoft—already runs an in-house accelerator program. The customer and the competitor are literally the same company.
- **The threat is gradual, not a cliff.** Nobody flips from all-NVIDIA to all-custom. They peel off the workloads that have gone stable and high-volume, and keep buying NVIDIA for everything still in motion. That is why the metric that matters is *share of workload growth*, not a binary "did they build a chip."
- **Money now flows both directions.** NVIDIA invests in and finances parts of its own customer base. That can accelerate real demand—or flatter it. Telling those apart is a contract-reading exercise, done later in this note.

With the stakes fixed, the three definitions below stop being pedantry: they are how you avoid mistaking the company NVIDIA *invoices* for the company that actually *consumes the compute*.

## Three different meanings of “customer”

NVIDIA distinguishes:

- **Direct customers:** the entity NVIDIA invoices, including **CSPs** (cloud service providers—companies that rent out compute, such as the big public clouds), **OEMs** (original equipment manufacturers—brand-name server makers), **ODMs** (original design manufacturers—the contract builders who actually assemble the hardware), distributors, system integrators, add-in-board partners, and AI model makers.
- **Indirect customers:** end users that may buy through those channels, including CSPs, **neoclouds** (newer GPU-specialist clouds built specifically to rent AI compute, e.g. CoreWeave), model makers, enterprises, and public-sector entities.
- **Users and developers:** the people whose workloads create pull, even when they never purchase hardware from NVIDIA.

This distinction prevents a common error: a large invoiced ODM or distributor is not necessarily the company consuming the compute.

## What the filings actually establish

For FY2026, NVIDIA disclosed that:

- one unnamed direct customer represented **22%** of total revenue;
- another unnamed direct customer represented **14%**;
- some estimated indirect customers individually represented at least 10%; and
- revenue concentration among a limited number of direct and indirect customers could continue.

The identities are **not disclosed**. Do not turn market gossip into an SEC fact.

In Q1 FY2027, NVIDIA changed its market view. Data Center revenue of $75.2B was split almost evenly between:

- **Hyperscale:** $37.9B—public clouds and the largest consumer-internet companies.
- **AI Clouds, Industrial & Enterprise (ACIE):** $37.4B—AI-purpose-built clouds/factories, industries, enterprises, and sovereign customers. (ACIE is NVIDIA's newer reporting bucket for demand *outside* the classic hyperscalers—the sovereign clouds, AI-native "factories," and enterprises that now make up roughly half of Data Center demand.)

The split shows both concentration and diversification: hyperscalers remain enormous, while half of Data Center demand came from a broader group.

## Why large customers build accelerators

This is build-versus-buy at infrastructure scale.

| Buy a general platform                                      | Build a purpose-designed stack                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| Fast access to many workloads, libraries, tools, and talent | Optimize stable, high-volume workloads for cost, power, and control |
| Roadmap and supply shared across a broad ecosystem          | Roadmap, capacity, and software burden owned internally             |
| Lower porting and organizational cost                       | Large up-front engineering and ecosystem investment                 |
| Vendor dependence                                           | Execution and utilization risk                                      |

The important competition is **stack versus stack**, not only GPU versus ASIC. "Stack versus stack" means the unit that competes is not the chip alone but the whole vertical bundle—silicon plus compiler, framework, networking, cloud, and operational tooling—so a rival chip only matters if the software and system around it can actually run the workload. Concretely:

- **Google** couples its **TPU** (Tensor Processing Unit—Google's in-house AI accelerator, now in the "Ironwood" generation) with its own compiler, framework, and cloud system.
- **AWS** couples **Trainium** (Amazon's training-focused accelerator) with **Neuron** (the AWS software stack/SDK and compiler that maps models onto Trainium/Inferentia), **EFA** (Elastic Fabric Adapter—AWS's high-throughput, low-latency network interconnect for tightly-coupled multi-node jobs), and **Nitro** (AWS's hardware offload/virtualization layer that moves networking, storage, and security off the main CPU), all inside its cloud.
- **Meta** couples **MTIA** (Meta Training and Inference Accelerator—its custom chip) with its own workloads and PyTorch infrastructure.
- **Microsoft** couples **Maia** (Microsoft's in-house AI accelerator) with Azure.

Each can target workloads it understands deeply while continuing to use NVIDIA where flexibility, ecosystem, availability, or time-to-market wins.

<div style="overflow-x:auto;">

```mermaid
flowchart TB
    OP["One operator's AI workload demand"] --> DECIDE{"Is this workload<br/>stable, huge-volume, and<br/>internally controlled end-to-end?"}
    DECIDE -->|"Yes — mature / predictable"| CUSTOM["BUILD: custom accelerator stack<br/>TPU · Trainium+Neuron · MTIA · Maia<br/>(cost, power, control)"]
    DECIDE -->|"No — frontier / changing fast"| BUY["BUY: NVIDIA (or another<br/>merchant accelerator)<br/>(flexibility, ecosystem, time-to-market)"]
    CUSTOM --> PORT["Most large operators run<br/>a PORTFOLIO of both<br/>— split shifts with workload maturity"]
    BUY --> PORT
    PORT --> Q["What matters:<br/>share of workload GROWTH & economics,<br/>not whether an alternative exists"]
```

</div>

“Custom wins” is not the same as “NVIDIA loses.” A customer can expand both: use custom silicon for mature internal workloads and NVIDIA for frontier, external, or rapidly changing workloads. The question is the **share of workload growth and economics**, not whether an alternative exists.

## Ecosystem investment and financing: ask, do not insinuate

NVIDIA invests in and partners with parts of its customer ecosystem. Two verified 2026 examples:

- NVIDIA invested **$2B** in CoreWeave while expanding a relationship around NVIDIA infrastructure and software.
- NVIDIA announced partnerships with major asset managers intended to mobilize **more than $500B of third-party capital over time** for AI infrastructure.

These relationships deserve analysis, but **"circular financing"**—the claim that a vendor funds a customer whose money then flows straight back as the vendor's own revenue, manufacturing demand that is not really independent—is a *conclusion*, not a raw fact. It may be true, partly true, or false for any given deal, and the only way to know is to trace the actual contracts. The disciplined way to do that is the checklist below.

> [!note]- Six questions to interrogate any financing arrangement (expand)
> For any arrangement, ask:
>
> 1. Is it equity, debt, a warrant, a capacity agreement, or a purchase commitment?
> 2. Is it binding, conditional, or an intention?
> 3. Who buys the equipment, and from whom?
> 4. Who bears financing, construction, utilization, and residual-value risk?
> 5. Is there independent paid demand for the resulting compute?
> 6. How is revenue recognized, and is the relationship disclosed as a **related-party transaction**? (A related-party transaction is a deal between two entities with a pre-existing financial or ownership tie—here, NVIDIA both invests in and sells to the same counterparty—which accounting rules require be disclosed *precisely because* the tie can distort how independent the revenue looks.)

The strongest balanced reading is:

- **Ecosystem-building case:** financing solves a real bottleneck between demand and deployable infrastructure, broadening access and accelerating software adoption.
- **Risk case:** capital can outrun durable utilization; linked investments and purchases require scrutiny because weak end demand may be hidden by the buildout phase.

Do not claim that invested cash automatically returns as NVIDIA revenue. Trace the actual contracts and accounting.

## How custom silicon attacks the moat—and where it struggles

Custom stacks have a structural advantage when the owner controls workload, hardware, compiler, framework integration, fleet, and utilization. They struggle when:

- model architecture changes faster than the silicon roadmap;
- external customers demand broad compatibility;
- compiler/library coverage is incomplete;
- production reliability and fleet tooling lag;
- volume is too low to amortize design and software cost; or
- the accelerator is fast but networking, memory, orchestration, or developer experience is weak.

This is the bridge to [[B6 - Why It Holds - the CUDA Moat]]: CUDA is not invulnerable, but a challenger must replace enough of a working system—not merely match matrix-multiply throughput.

> [!note]- What to watch — the running watchlist (expand)
> - Production workload share on custom accelerators, not announcement count.
> - Developer portability: PyTorch, JAX, vLLM, compiler, profiler, and library maturity.
> - Customer concentration in filings.
> - Hyperscale versus ACIE growth.
> - Cost per completed workload and utilization, not only chip price.
> - Whether NVIDIA's networking and software attach remains strong in mixed-accelerator data centers.
> - Financing terms and evidence of independent paid usage.

## How this connects

Three threads run out of this note into the rest of the Business Core:

- **B5's build-versus-buy is *why* B6's moat must exceed CUDA.** Because operators are replacing a *working system* and not just a matmul, [[B6 - Why It Holds - the CUDA Moat|B6]] has to explain why the software-plus-ecosystem lock is hard to peel off—the build-versus-buy tipping point from this note is the force pushing against that moat.
- **The custom-silicon threat is exactly what B4's NVLink Fusion is engineered to co-opt.** [[B4 - The Competitive and Protocol War|B4]] shows NVIDIA offering to let customer ASICs plug *into* NVLink rather than route around it—turning "build your own chip" from a defection into an attach. Custom silicon here ↔ NVLink Fusion there.
- **Concentration (22% / 14%) is the risk B7's scorecard tracks quarterly.** The single-customer dependence surfaced in this note is a line item in [[B7 - Strategy Risks and Scorecard|B7]]'s ongoing scorecard, not a one-off fact.

```mermaid
flowchart LR
    B5["B5 · Customers &<br/>Custom Silicon"]
    B5 -->|"build-vs-buy forces the moat question"| B6["B6 · CUDA Moat"]
    B5 -->|"custom silicon ↔ NVLink Fusion co-opts it"| B4["B4 · Competitive & Protocol War"]
    B5 -->|"22% / 14% concentration → tracked quarterly"| B7["B7 · Strategy Risks & Scorecard"]
```

> [!question] Check yourself
> - Why is "The Customers Are the Threat" too absolute a framing? What replaces it?
> - What exactly did the FY2026 filing disclose about customer concentration—and what did it *not*?
> - Restate build-versus-buy in one sentence: when does an operator build, and when does it buy?
> - Why is "stack versus stack" a sharper description of the competition than "GPU versus ASIC"?
> - A blog says NVIDIA is "circular financing" its own revenue via CoreWeave. Which of the six questions would you ask first, and why isn't the slogan itself an answer?
> - Name one condition under which a customer's custom accelerator would *still* leave NVIDIA revenue growing.

## Answer for yourself

> [!question] Why are customers both complements and competitors?
> Their spending, workloads, and clouds expand NVIDIA's market; their scale also gives them the incentive and resources to internalize stable workloads and negotiate harder. The relationship is portfolio-based, not binary.

> [!question] What can you say about NVIDIA's largest customers with certainty?
> The FY2026 filing gives concentration percentages for unnamed direct customers and says some estimated indirect customers exceed 10%. It does not identify them, so named rankings are inference.

> [!question] When does custom silicon have the best chance to win?
> When one operator has huge, predictable volume and controls the workload, compiler, software, fleet, and utilization. The less stable or externally diverse the workload, the more valuable a broad merchant platform becomes.

> [!question] How do you analyze an ecosystem investment without using a slogan?
> Classify the instrument and commitments, trace who buys what, identify who bears construction/utilization risk, inspect accounting and related-party disclosure, and look for paid end demand.

## Primary sources

- [NVIDIA FY2026 Form 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm) — direct/indirect customer definitions and concentration.
- [NVIDIA Q1 FY2027 Form 10-Q](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000052/nvda-20260426.htm) — current Hyperscale/ACIE reporting and risks.
- [Google Ironwood TPU](https://cloud.google.com/blog/products/compute/ironwood-tpus-and-new-axion-based-vms-for-your-ai-workloads), [AWS Trainium](https://aws.amazon.com/ai/machine-learning/trainium/), [Meta MTIA](https://engineering.fb.com/2024/08/22/ml-applications/meta-mtia-hardware-co-design/), and [Microsoft Maia](https://azure.microsoft.com/en-us/blog/microsoft-azure-delivers-purpose-built-cloud-infrastructure-in-the-era-of-ai/) — primary descriptions of customer-built stacks.
- [CoreWeave–NVIDIA 2026 filing](https://www.sec.gov/Archives/edgar/data/1769628/000104581026000044/ex991pressrelease_final.htm) — verified $2B investment and expanded relationship.
- [NVIDIA infrastructure-financing partnership](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Partners-With-Apollo-BlackRock-Blackstone-Brookfield-Goldman-Sachs-and-KKR-to-Establish-AI-Compute-Infrastructure-Financing-Platforms-to-Mobilize-Over-500-Billion-of-Third-Party-Capital/default.aspx) — stated third-party capital objective.

## Related

[[B4 - The Competitive and Protocol War]] · [[B6 - Why It Holds - the CUDA Moat]] · [[B7 - Strategy Risks and Scorecard]] · [[Sources & Freshness]]

**← Previous:** [[B4 - The Competitive and Protocol War|B4]] · **Next:** [[B7 - Strategy Risks and Scorecard|B7]] →
