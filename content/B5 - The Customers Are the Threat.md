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

## Three different meanings of “customer”

NVIDIA distinguishes:

- **Direct customers:** the entity NVIDIA invoices, including CSPs, OEMs, ODMs, distributors, system integrators, add-in-board partners, and AI model makers.
- **Indirect customers:** end users that may buy through those channels, including CSPs, neoclouds, model makers, enterprises, and public-sector entities.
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
- **AI Clouds, Industrial & Enterprise (ACIE):** $37.4B—AI-purpose-built clouds/factories, industries, enterprises, and sovereign customers.

The split shows both concentration and diversification: hyperscalers remain enormous, while half of Data Center demand came from a broader group.

## Why large customers build accelerators

This is build-versus-buy at infrastructure scale.

| Buy a general platform                                      | Build a purpose-designed stack                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| Fast access to many workloads, libraries, tools, and talent | Optimize stable, high-volume workloads for cost, power, and control |
| Roadmap and supply shared across a broad ecosystem          | Roadmap, capacity, and software burden owned internally             |
| Lower porting and organizational cost                       | Large up-front engineering and ecosystem investment                 |
| Vendor dependence                                           | Execution and utilization risk                                      |

The important competition is **stack versus stack**, not only GPU versus ASIC. Google couples TPU with its compiler/framework/cloud system; AWS couples Trainium with Neuron, EFA, Nitro, and its cloud; Meta couples MTIA with its own workloads and PyTorch infrastructure; Microsoft couples Maia with Azure. Each can target workloads it understands deeply while continuing to use NVIDIA where flexibility, ecosystem, availability, or time-to-market wins.

```mermaid
flowchart TB
    NEED["AI workload"] --> DECIDE{"Stable, huge-volume,<br/>internally controlled?"}
    DECIDE -->|"No / changing quickly"| PLATFORM["General platform<br/>NVIDIA or another merchant accelerator"]
    DECIDE -->|"Yes"| CUSTOM["Custom accelerator stack<br/>TPU · Trainium · MTIA · Maia"]
    PLATFORM --> MIX["Most large operators use a portfolio"]
    CUSTOM --> MIX
```

“Custom wins” is not the same as “NVIDIA loses.” A customer can expand both: use custom silicon for mature internal workloads and NVIDIA for frontier, external, or rapidly changing workloads. The question is the **share of workload growth and economics**, not whether an alternative exists.

## Ecosystem investment and financing: ask, do not insinuate

NVIDIA invests in and partners with parts of its customer ecosystem. Two verified 2026 examples:

- NVIDIA invested **$2B** in CoreWeave while expanding a relationship around NVIDIA infrastructure and software.
- NVIDIA announced partnerships with major asset managers intended to mobilize **more than $500B of third-party capital over time** for AI infrastructure.

These relationships deserve analysis, but “circular financing” is a conclusion, not a raw fact. For any arrangement, ask:

1. Is it equity, debt, a warrant, a capacity agreement, or a purchase commitment?
2. Is it binding, conditional, or an intention?
3. Who buys the equipment, and from whom?
4. Who bears financing, construction, utilization, and residual-value risk?
5. Is there independent paid demand for the resulting compute?
6. How is revenue recognized, and is the relationship disclosed as a related-party transaction?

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

## What to watch

- Production workload share on custom accelerators, not announcement count.
- Developer portability: PyTorch, JAX, vLLM, compiler, profiler, and library maturity.
- Customer concentration in filings.
- Hyperscale versus ACIE growth.
- Cost per completed workload and utilization, not only chip price.
- Whether NVIDIA's networking and software attach remains strong in mixed-accelerator data centers.
- Financing terms and evidence of independent paid usage.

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
