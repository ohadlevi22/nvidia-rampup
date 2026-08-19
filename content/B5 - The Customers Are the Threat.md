---
title: "B5 · The Customers Are the Threat"
tags:
  - nvidia
  - networking
  - diagnostics
  - competition
  - interview-prep
budget: ~2h
priority: strategic
---
# B5 · The Customers Are the Threat

*Customer concentration and the custom-silicon substitution risk: every one of NVIDIA's five biggest buyers is building its own **ASIC** — Google's TPU, Amazon's Trainium, Meta's MTIA, Microsoft's Maia — plus the ~$20B Groq deal and the circular-financing critique, read both bull and bear.* Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]].

> [!tip] Why this note exists for you specifically. The rest of the kit explains *how* NVIDIA's machine works. This one explains the biggest threat to it — and the threat isn't a competitor selling against NVIDIA, it's NVIDIA's own largest customers quietly becoming its largest competitors. If you can hold both readings of that at once, you sound like someone who understands the business you'd be joining, not just the silicon.

---

## From your world → this world

This is **build-vs-buy at the platform layer**, and you have watched it play out over and over. The biggest, highest-volume users of any SaaS eventually build the in-house version — the moment their spend justifies the engineering headcount, the per-unit economics flip and they walk. It is the *exact* same instinct that has you fine-tuning a small in-house model to escape a per-token API bill: below some volume the API is a bargain, above it you own the problem yourself.

Now apply that to NVIDIA. Its five largest customers each spend *tens of billions a year* on GPUs. At that spend, the engineering cost of designing your own chip rounds to zero against the savings — so **every one of them is doing exactly that.** This may be the single most important competitive fact in the entire picture, and it is a build-vs-buy story you already understand in your bones.

The second half of the bridge is the tradeoff itself, and it's one you *already make* every time you pick a model:

> [!important] GPU-vs-ASIC is the same decision as foundation-model-vs-distilled-small-model.
> A **GPU** is the general-purpose foundation model: flexible, does anything, expensive per task. A custom **ASIC** (Application-Specific Integrated Circuit — a chip hard-wired for exactly one job) is the distilled, specialized small model: useless at everything *except* the one operation it was forged for, where it is dramatically cheaper and faster. You don't reach for the 400B model to classify sentiment, and Google doesn't reach for a general-purpose GPU to run the one matrix-multiply that is 90% of its transformer workload. Same economics, different substrate.

> **Metaphor.** A GPU is a **Swiss Army knife** — it has a blade, a screwdriver, a corkscrew, scissors; it will get you through almost anything. An ASIC/TPU is a **purpose-forged chef's knife** — worse at *everything* except slicing, where it is decisively, un-competably better. When you're slicing ten thousand times a day, you don't want the Swiss Army knife.

Hold those two ideas — *your biggest tenant becomes your biggest competitor*, and *general-purpose knife vs. forged blade* — and the rest of the note is just the who and the how.

---

## 1. Who actually buys (and why concentration is the risk)

NVIDIA's revenue is enormous and **dangerously concentrated** at the top. Six buyer segments, roughly in order of how much money they represent:

| Segment | Who | What they want | Why they're a risk |
|---|---|---|---|
| **Hyperscalers** | Microsoft, Amazon, Google, Meta, Oracle | Fill their own clouds; train their own frontier models | The majority of revenue sits here — and *every one* is building a custom ASIC (§2) |
| **Neoclouds** | CoreWeave, Nebius, Lambda, Crusoe | Purpose-built GPU clouds; fabric performance *is* the product | Often **part-funded by NVIDIA itself** — the circular-financing loop (§4) |
| **Frontier labs** | Anthropic, OpenAI, Meta, Google | Train the largest models on 10k–100k+ GPU clusters | Also NVIDIA investees; some now co-designing their own silicon |
| **Sovereign AI** | National programs — EU, Japan, Korea, India, Gulf, Israel | State-owned compute for strategic autonomy | Politically motivated to *not* depend on one US vendor |
| **Enterprise** | Via Dell / HPE / Supermicro / Lenovo | In-house training + inference, tighter budgets | Slower-moving, stickier — the *least* threatening segment |
| **Gaming / ProViz / Automotive** | The legacy business | GeForce, workstation, DRIVE | Small now (Automotive FY26 ~$2.3B ≈ 3% of *one quarter's* DC revenue) |

> [!note] A **neocloud** (AI-native cloud) is a company whose entire product is renting GPU clusters — no legacy business, no other services, just fabric. Their cluster performance *is* their differentiator, which is why they care about exactly the diagnostics work this team does. **Sovereign AI** is national-scale compute funded by governments for strategic independence — the buyers most motivated, politically, to diversify away from a single American supplier.

The interview-relevant point: when someone says *"a customer reports X,"* the threat profile depends entirely on *which* customer. A hyperscaler with a mature in-house ASIC program is one dropped contract away from halving an order; a sovereign program is one geopolitical shift away. The concentration at the top is both NVIDIA's revenue engine and its single biggest vulnerability.

---

## 2. The custom-ASIC threat (the core of the note)

An **ASIC** is a chip built for exactly one job. A GPU is general-purpose and can run any workload; a **TPU** (Tensor Processing Unit — Google's in-house AI ASIC) does almost nothing *except* the matrix multiplication at the heart of a neural network. Give up flexibility, win on cost-per-operation. For a hyperscaler running one dominant workload at planetary scale, that trade is obviously worth it.

**Every one of NVIDIA's largest customers is building an alternative to NVIDIA:**

| Buyer | Their chip | Design partner |
|---|---|---|
| **Google** | TPU | Broadcom |
| **Amazon** | Trainium / Inferentia | Marvell, Alchip |
| **Meta** | **MTIA** (Meta Training and Inference Accelerator) | Broadcom |
| **Microsoft** | Maia | — (in-house) |

```mermaid
flowchart TB
    NV["NVIDIA GPU<br/>(general-purpose<br/>Swiss Army knife)"]:::nv
    subgraph BUYERS["NVIDIA's five biggest customers — each building its own knife"]
      G["Google"]:::buyer --> GT["TPU"]:::chip --> GB["Broadcom"]:::partner
      A["Amazon"]:::buyer --> AT["Trainium /<br/>Inferentia"]:::chip --> AB["Marvell · Alchip"]:::partner
      M["Meta"]:::buyer --> MT["MTIA"]:::chip --> MB["Broadcom"]:::partner
      MS["Microsoft"]:::buyer --> MST["Maia"]:::chip --> MSB["in-house"]:::partner
      GR["Groq"]:::buyer --> GRT["LPU"]:::chip --> GRB["→ NVIDIA<br/>~$20B deal, Dec 2025"]:::deal
    end
    NV -.->|"buy today"| BUYERS
    BUYERS -.->|"substitute tomorrow"| THREAT["ASIC growth may<br/>OUTPACE GPU growth"]:::threat
    classDef nv fill:#76b900,color:#fff
    classDef buyer fill:#2b6cb0,color:#fff
    classDef chip fill:#d69e2e,color:#000
    classDef partner fill:#4a5568,color:#fff
    classDef deal fill:#805ad5,color:#fff
    classDef threat fill:#e53e3e,color:#fff
```

> [!important] The single most important competitive fact in the whole picture.
> **ASIC growth may outpace GPU growth.** If the custom-silicon lines from Google, Amazon, Meta, and Microsoft grow faster than NVIDIA's merchant GPU business, then NVIDIA's own best customers are eating its future TAM from the inside. This is *the* number to watch — not AMD's market share, not any single competitor's switch bandwidth. The threat is endogenous.

Note the design-partner column: Google, Amazon, and Meta don't build these chips *entirely* alone — they lean on **Broadcom** and **Marvell**, the merchant-silicon houses. That is the same Broadcom that is NVIDIA's most vocal antagonist on the networking side (see [[B4 - The Competitive and Protocol War]]). The ASIC threat and the protocol war are the same companies attacking from two directions.

---

## 3. The Groq deal — and the "largest ever" correction

**Groq** builds the **LPU** (Language Processing Unit — an inference-specialized ASIC, tuned for the token-by-token generation path rather than training). In **December 2025, NVIDIA signed a ~$20B non-exclusive licensing-and-acquihire deal** for Groq's inference assets.

Read the move for what it is: NVIDIA *buying its way into* the one part of the ASIC threat it couldn't out-engineer fast enough — inference silicon. Rather than let an LPU ecosystem mature independently, it licensed the technology and absorbed the talent. Non-exclusive, so Groq's IP lives on elsewhere, but the strategic sting is drawn.

> [!important] Get the "largest" fact right — the primer is stale here.
> The primer (and older sources) say **Mellanox (~$6.9–7B, closed April 2020) was "NVIDIA's largest acquisition ever."** As of December 2025 that is **no longer true in the way it's usually stated.** The ~$20B Groq deal is **NVIDIA's largest deal on record.** The precise, defensible phrasing:
> - **Groq (~$20B, Dec 2025)** = NVIDIA's **largest deal on record** (a licensing + acquihire, not a clean corporate acquisition).
> - **Mellanox (~$7B, 2020)** = NVIDIA's **largest *completed corporate acquisition*.**
>
> Both statements are true; they just describe different categories. If an interviewer says "Mellanox is their biggest deal," you can correct it precisely — which reads as *current*. [^groq]

Mellanox is also *why this whole team exists* — it's the acquisition that turned NVIDIA into a networking company (the Yokneam / Ra'anana center of gravity: InfiniBand, Spectrum, BlueField, DOCA). So the ordering matters: the biggest *acquisition* built your future employer's networking business; the biggest *deal* was a defensive move against the ASIC threat this note is about.

---

## 4. Circular financing — a real critique, both readings

Here is the part that makes skeptics call the whole boom a bubble. NVIDIA has invested roughly **$53B across ~170 deals** — into neoclouds, into frontier labs, into the very customers it sells to. The mechanics form a loop:

```mermaid
flowchart LR
    NV["NVIDIA<br/>(cash + GPUs)"]:::nv -->|"1 · invests $"| CUST["Neocloud / lab<br/>(CoreWeave, a frontier lab…)"]:::cust
    CUST -->|"2 · spends that $<br/>buying GPUs"| ORDER["GPU order"]:::order
    ORDER -->|"3 · books as"| REV["NVIDIA revenue"]:::rev
    REV -->|"4 · funds the next<br/>investment"| NV
    classDef nv fill:#76b900,color:#fff
    classDef cust fill:#2b6cb0,color:#fff
    classDef order fill:#d69e2e,color:#000
    classDef rev fill:#805ad5,color:#fff
```

NVIDIA puts money into a neocloud → the neocloud spends that money buying NVIDIA GPUs → that purchase books as NVIDIA revenue → which helps fund the next investment. The dollar goes out and comes back wearing a revenue badge. You must know **both** readings:

> [!note] Bull vs. bear — say both, then pick.
> **Bull (ecosystem-building):** This is how you bootstrap a brand-new market. Demand for AI compute is real and enormous, but the buyers are young and capital-starved; NVIDIA is de-risking their build-out and seeding an ecosystem that will pay for itself many times over. Every platform company primes its own demand early on.
> **Bear (vendor financing):** This is a classic late-cycle warning sign — the seller lending customers the money to buy its product, manufacturing revenue that isn't backed by independent end-demand. It flatters growth numbers and hides how much "demand" is really NVIDIA's own balance sheet echoing back at it.
>
> The honest read: *both are partly true, and which one dominates depends on whether the underlying AI demand is durable.* An interviewer isn't testing which side you pick — they're testing whether you know the loop exists and can argue it from both ends.

This connects straight back to §1: the **neoclouds** are "often part-funded by NVIDIA itself." That funding *is* this loop. The segment most dependent on NVIDIA's capital is also the segment whose revenue is most entangled with it.

---

## 5. Why the threat hasn't already won — CUDA (the bridge to B6)

If every big customer is building an ASIC, and ASICs are cheaper per operation, why does NVIDIA still own the market? One word, and it's the subject of the next note: **CUDA** — twenty years of libraries, kernels, framework defaults, and trained engineers that a custom chip has to *replace*, not just beat on price.

> [!important] The condition under which an ASIC actually wins.
> A custom ASIC beats the CUDA moat **only when one company controls both the hardware and all the software running on it.** That is *precisely* why **Google** — which owns its own frameworks (JAX, TensorFlow, XLA) end to end — is the one making TPUs genuinely work, while others' ASICs struggle to escape internal-only use. If you don't own the whole stack, your forged chef's knife has no kitchen that knows how to hold it.

Why it holds — the CUDA moat in full — is [[B6 - Why It Holds - the CUDA Moat]]. The competitive and protocol war on the *networking* side (Broadcom, UEC, UALink) is [[B4 - The Competitive and Protocol War]]. How you position yourself inside all of this in the interview is [[C8 - Positioning]].

---

## Answer for yourself (talking points)

> [!question] Why are NVIDIA's customers also its biggest threat? Frame it as build-vs-buy.
> It's build-vs-buy at the platform layer: the highest-volume users of any platform eventually build the in-house version once their spend justifies the engineering. NVIDIA's five biggest customers each spend tens of billions a year on GPUs, so the cost of designing a custom **ASIC** rounds to nothing against the savings — and every one of them is doing it (Google **TPU**, Amazon Trainium, Meta **MTIA**, Microsoft Maia). It's the same instinct that makes you fine-tune a small in-house model to escape a per-token API bill. The kicker: **ASIC growth may outpace GPU growth**, which would mean NVIDIA's own customers are eating its future market from the inside — arguably the single most important competitive fact in the picture.

> [!question] Explain the GPU-vs-ASIC tradeoff in one clean analogy.
> GPU = **Swiss Army knife**: general-purpose, does anything, expensive per task — the equivalent of reaching for a large general-purpose foundation model. ASIC/TPU = **purpose-forged chef's knife**: useless at everything except the one operation (the matrix multiply) it was hard-wired for, where it's decisively cheaper and faster — the equivalent of a distilled, specialized small model. When you run one dominant workload ten thousand times a day, you want the forged blade, not the multi-tool.

> [!question] Name each big customer's chip and its design partner.
> Google → **TPU** (with **Broadcom**). Amazon → **Trainium / Inferentia** (with **Marvell** and **Alchip**). Meta → **MTIA** (with **Broadcom**). Microsoft → **Maia** (in-house). Note that Broadcom and Marvell — merchant-silicon houses — are the enablers, and Broadcom is *also* NVIDIA's main networking antagonist. The ASIC threat and the protocol war are the same companies from two directions.

> [!question] Is Mellanox NVIDIA's largest acquisition? State it precisely.
> Careful — this is where the common line is now stale. As of December 2025, the **~$20B Groq deal is NVIDIA's largest deal on record** (a licensing + acquihire for inference/**LPU** assets). **Mellanox (~$7B, 2020) remains its largest *completed corporate acquisition*.** Both are true; they're different categories. Correcting "Mellanox is their biggest deal" with that distinction signals you're current — and Mellanox is separately significant because it's the acquisition that created NVIDIA's networking business, i.e. this team.

> [!question] What is circular financing, and give both the bull and bear reading.
> NVIDIA invested ~$53B across ~170 deals; it funds neoclouds and labs, who spend that money buying NVIDIA GPUs, which books as NVIDIA revenue — the dollar loops back wearing a revenue badge. **Bull:** ecosystem-building — bootstrapping a real but capital-starved market you'll be paid back from many times over. **Bear:** vendor financing — the seller lending customers the money to buy its product, manufacturing demand that isn't independently backed. Both are partly true; which dominates depends on whether underlying AI demand is durable. Know the loop and argue both ends.

> [!question] If ASICs are cheaper per operation, why does NVIDIA still win?
> **CUDA** — twenty years of software, libraries, and trained engineers that an ASIC must *replace*, not just underprice. A custom chip beats that moat only when one company owns **both** the hardware and all the software on it, which is exactly why **Google** (its own frameworks end to end) is the one making TPUs genuinely work while others' ASICs stay stuck in internal-only use. Full story: [[B6 - Why It Holds - the CUDA Moat]].

## Related
[[00 - Networking Diagnostics MOC]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[B4 - The Competitive and Protocol War]] · [[B6 - Why It Holds - the CUDA Moat]] · [[C8 - Positioning]]

[^groq]: NVIDIA–Groq ~$20B non-exclusive licensing-and-acquihire for Groq's inference (LPU) assets, announced Dec 24, 2025; described as NVIDIA's largest deal on record (CNBC, accessed 2026-08-19). This supersedes the primer's "Mellanox = largest acquisition ever." Mellanox: ~$6.9B announced March 2019, closed April 27, 2020, total consideration ~$7.13B — remains NVIDIA's largest *completed corporate acquisition*. Circular-financing figure (~$53B across ~170 deals) per the primer's structural-risk section.
