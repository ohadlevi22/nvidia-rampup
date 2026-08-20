---
title: "D1 · Rail-Optimized Topology (Fat-Tree vs Dragonfly)"
tags:
  - nvidia
  - networking
  - diagnostics
  - deep-dive-d1
  - interview-prep
budget: ~4h
priority: core
---

# D1 · Rail-Optimized Topology (Fat-Tree vs Dragonfly)

_The shape the fabric is wired into — and how that shape sets the ceiling on every collective. ~4h._ Part of [[00 - Networking Diagnostics MOC]]. Builds on [[C1 - The Fabric Map]], feeds [[C3 - Fabric Behavior Under Load]]. Pairs with [[Diagrams & Visual Maps]] diagrams for fat-tree and rail-optimized wiring.

> [!abstract] TL;DR
> Topology is the shape the fabric is wired into, and that shape sets the ceiling on every collective before a single packet moves. A **fat-tree (Clos)** wires every leaf switch to every spine switch for **full bisection bandwidth** — non-blocking any-to-any — and pays for it in optics. **Oversubscription** trades that bisection away for money and manufactures the incast [[C3 - Fabric Behavior Under Load|C3]] describes. A **dragonfly** joins router-groups with a sparse mesh of global links — far fewer long cables, lower bisection, leans on adaptive routing to hide the seams. AI clusters overwhelmingly ship **rail-optimized fat-trees**: GPU-slot _i_ of every node hangs off its own rail switch, so a rank-structured collective finishes in one hop, on one rail, never touching the spine — an isolated lane per rail. The senior move is topology-first: know the shape (tiers, oversubscription ratio, rail map) and it already tells you which failures are even possible — a **miswired rail**, an **oversubscribed spine**, a **degraded link on a critical rail**.

**Where you are:** Deep Dives · 18 of 22 — **Prerequisites:** [[C1 - The Fabric Map|C1]], [[C3 - Fabric Behavior Under Load|C3]] — **Next:** [[D2 - CUDA to Fabric - A Training Step on the Wire|D2]]

> [!question] Why you care (from your world → this world)
> You size network topology for a living, you just call it something else. A CDN is a topology decision: **edge** (cache close to the user), **regional** (aggregation), **origin** (the source of truth) — three tiers, and which tier a request reaches decides its latency. A service mesh is a topology too: the number of hops and where the **fan-in** points sit is what actually sets your tail latency, not the per-call speed. Bring that intuition down a layer and the GPU-cluster words fall into place:
>
> - A **fat-tree** is your _fully-provisioned, non-blocking multi-AZ mesh_ — equal-cost paths, any node talks to any node at full rate, nothing oversubscribed.
> - A **dragonfly** is the _hub-and-spoke cost cut_ — trade some any-to-any capacity for far fewer expensive long-haul cables.
> - **Rail-optimized** wiring is the move you already make when you _shard a message bus by topic_ so one topic's spike can't starve the others: give GPU rank _i_ its own dedicated rail, so a collective on the rank-_i_ ranks never contends with a collective on the rank-_j_ ranks.
> - **Scale-up / out / across** (from [[C1 - The Fabric Map]]) is just _edge / regional / origin_ redrawn for GPUs.

> [!note] Why this note exists — the gap [[C3 - Fabric Behavior Under Load]] leaves
> C3 teaches how packets _behave_ on the fabric — ECMP hashing, adaptive routing, ECN/PFC, incast, the ring AllReduce. But it routes **over** a topology it never names. This note is that missing layer: _what the topology is_, why AI clusters pick one over another, and how the choice pre-decides which C3 pathologies you'll ever see. Read this to understand the map; read C3 to understand the traffic on it.

## The skim path

Tired-evening route: the body is five lessons under "Learn it," in order. Skim these and you have the whole argument; stop into the collapsibles only when you want the detail.

- **Lesson 1 — the topology problem & fat-tree/Clos:** why you can't wire every GPU to one switch (**radix**), and the leaf/spine/ToR answer. → _The problem topology solves_ + _Fat-tree / Clos_
- **Lesson 2 — bisection bandwidth:** the fabric's true any-to-any ceiling; why a ring AllReduce shrugs at it and all-to-all lives or dies on it. → in _Fat-tree / Clos_
- **Lesson 3 — oversubscription:** the money knob that quietly manufactures congestion. → _Oversubscription_
- **Lesson 4 — dragonfly:** trading bisection for far fewer long, expensive cables. → _Dragonfly_
- **Lesson 5 — rail-optimized wiring:** the isolated-lane-per-rail move AI clusters actually ship. → _Rail-optimized_ + _How topology shapes collective performance_

## Learn it

### The problem topology solves

You have tens of thousands of GPUs and you cannot wire them all to one switch — no switch has that many ports (**radix**). So you build a _network of switches_, and the arrangement of those switches is the **topology**. Two questions decide everything:

1. **Can every GPU reach every other GPU at full line rate?** (capacity / blocking)
2. **How many expensive long cables and optics does it cost?** (money / power)

Fat-tree and dragonfly are the two canonical answers, sitting at opposite ends of that trade.

### Fat-tree / Clos — the non-blocking answer

A **fat-tree** is the AI-cluster default. It's a **Clos** network (Charles Clos, 1950s telephone switching) folded into two or three tiers of switches:

- **Leaf** switches (a.k.a. **ToR**, top-of-rack) — GPUs/NICs plug in here. This is the access tier.
- **Spine** switches — leaves plug into spines. No GPU touches a spine; spines only move traffic _between_ leaves.
- Every leaf connects to **every** spine. That's the defining rule.

```mermaid
graph TD
  subgraph SpineTier[Spine tier]
    S1[Spine A]
    S2[Spine B]
  end
  subgraph LeafTier[Leaf tier - ToR]
    L1[Leaf 1]
    L2[Leaf 2]
    L3[Leaf 3]
  end
  S1 --- L1
  S1 --- L2
  S1 --- L3
  S2 --- L1
  S2 --- L2
  S2 --- L3
  L1 --- G1[GPUs 0-7]
  L2 --- G2[GPUs 8-15]
  L3 --- G3[GPUs 16-23]
```

Because every leaf reaches every spine, any leaf-to-leaf path has **as many equal-cost routes as there are spines**. That is exactly the fabric **ECMP** (equal-cost multipath, from C3) load-balances across — the topology _creates_ the parallel paths, ECMP _chooses_ among them. Add a third tier (leaf → spine → super-spine, a "fat-tree of pods") and you scale to tens of thousands of endpoints the same way.

The magic property is **full bisection bandwidth**. Imagine slicing the cluster into two equal halves and asking: _how much traffic can cross the cut at once?_ If the answer equals half the endpoints all sending at full line rate simultaneously, the fabric is **non-blocking** — no matter who talks to whom, nobody is starved by the topology itself. A properly built fat-tree delivers this. Why this one number rules your life: a **ring AllReduce barely touches bisection** (traffic is nearest-neighbor, stays local / on-rail), so even a low-bisection fabric still syncs gradients fine — but an **all-to-all** pattern (mixture-of-experts dispatch, some sharding schemes) pushes traffic _across_ the cut by design and is gated directly by bisection. Match the collective to the property and you know which topology fact to suspect before you read a counter.

The price: **optics and switches everywhere.** Full bisection means the uplink bandwidth out of every leaf equals the downlink bandwidth into it — you buy a spine port (and a long optical cable) for every GPU port. That's why fat-trees are expensive and why the whole [[C4 - Physical Layer and Sideband|LinkX/optics]] bill is a double-digit share of cluster cost and power.

### Oversubscription — the knob that saves money and creates pathologies

You rarely build a _perfectly_ non-blocking fabric because it's the most expensive thing you can build. Instead you dial in **oversubscription**: the ratio of downlink (to GPUs) to uplink (to spine) bandwidth at a leaf. Higher ratio = cheaper spine, more congestion risk once traffic leaves the rack.

> [!note]- The oversubscription-ratio table (1:1 / 2:1 / 4:1 — cost vs risk)
> | Ratio           | Meaning                                                        | Cost     | Risk                                    |
> | --------------- | -------------------------------------------------------------- | -------- | --------------------------------------- |
> | **1:1**         | Non-blocking — as much uplink as downlink                      | Highest  | None from topology                      |
> | **2:1**         | Half the uplink; fine if traffic is mostly _local_ to the rack | Lower    | Congestion when traffic leaves the rack |
> | **4:1**, higher | Deeply oversubscribed spine                                    | Cheapest | Bad for all-to-all collectives          |

Oversubscription is a bet that **most traffic stays local** (intra-rack, over the fast scale-up NVLink domain) and only a trickle crosses the spine. For a web tier that's a fine bet. For a synchronous training AllReduce that hammers _every_ link every step, an oversubscribed spine is a self-inflicted bottleneck — it manufactures exactly the incast and congestion C3 describes. **The oversubscription ratio is often the single most important number about a cluster's fabric**, and "is the spine oversubscribed?" is one of your first diagnostic questions.

### Dragonfly — trading bisection for cables

A **dragonfly** attacks the fat-tree's cost problem. Group switches into **router-groups** (think: one group per row of racks). Inside a group, wire richly and cheaply (short copper). Then connect the groups with a sparse mesh of **global links** — every group has _a_ direct link to every other group, but only a _few_ such links, not a full-bandwidth path.

```mermaid
graph LR
  subgraph GA[Group A]
    A1[R] --- A2[R] --- A3[R] --- A1
  end
  subgraph GB[Group B]
    B1[R] --- B2[R] --- B3[R] --- B1
  end
  subgraph GC[Group C]
    C1[R] --- C2[R] --- C3[R] --- C1
  end
  A1 -. global .- B1
  B2 -. global .- C1
  A3 -. global .- C3
```

The win is **dramatically fewer long, expensive cables** — the diameter stays small (usually ≤ 3 hops: source → its group's egress router → destination group → destination) while the global-cable count drops far below a fat-tree's. The loss is **lower bisection bandwidth**: because only a few links join any two groups, an all-to-all pattern that tries to push a lot of traffic between two groups saturates those global links while local links sit idle. Dragonfly _leans_ on adaptive routing (send some traffic the "long way" through a third group) to stay balanced — which is exactly the out-of-order-delivery trade from C3.

> [!tip] The one-line contrast
> **Fat-tree** = pay for full bisection, get a non-blocking any-to-any fabric, spend it all on optics. **Dragonfly** = spend far less on long cables, accept lower bisection, and lean on adaptive routing to hide the seams. Fat-tree is the multi-AZ mesh; dragonfly is the cost-optimized hub-and-spoke. HPC supercomputers love dragonfly; NVIDIA AI clusters overwhelmingly ship **rail-optimized fat-trees**.

### Rail-optimized — the wiring AI clusters actually use

Here's the twist that makes AI-cluster topology its own subject. A node has (say) 8 GPUs, each with its own NIC. Naively you'd wire all 8 NICs of a node to that node's one ToR leaf. **Rail-optimized** wiring does the opposite: it wires **GPU _i_ of every node to a dedicated switch — "rail _i_" — shared across all nodes.** Eight GPUs per node → eight rails.

```mermaid
graph TD
  subgraph Rails[Rail switches - one per GPU slot]
    R0[Rail 0]
    R1[Rail 1]
    R2[Rail 2]
  end
  subgraph NodeA[Node A]
    A0[GPU0]
    A1[GPU1]
    A2[GPU2]
  end
  subgraph NodeB[Node B]
    B0[GPU0]
    B1[GPU1]
    B2[GPU2]
  end
  subgraph NodeC[Node C]
    C0[GPU0]
    C1[GPU1]
    C2[GPU2]
  end
  A0 --- R0
  B0 --- R0
  C0 --- R0
  A1 --- R1
  B1 --- R1
  C1 --- R1
  A2 --- R2
  B2 --- R2
  C2 --- R2
```

Why this is clever: **collectives are rank-structured.** In an NCCL ring or a ReduceScatter/AllGather, GPU rank _i_ on node A talks to GPU rank _i_ on node B — same slot, different node. If rank _i_ on every node hangs off the _same_ rail switch, that entire collective completes in **one switch hop, on one rail, never touching the spine.** Traffic that _does_ need to cross rails (rarer) uses the intra-node NVLink scale-up domain to hop GPU→GPU locally, then rides the right rail out.

The payoff maps straight to your topic-sharded message bus: **each rail is an isolated lane.** A spike of AllReduce traffic on rail 3 cannot starve a collective running on rail 5 — they're physically different switches. You get most of a full fat-tree's performance for the collective patterns that actually run, at a fraction of the spine cost, _and_ you get natural fault isolation. It's the same instinct as sharding Kafka by topic so one hot topic can't head-of-line-block the others.

### How topology shapes collective performance

This is the whole reason a diagnostics engineer cares about topology — the wiring pre-decides the ceiling:

- **A ring AllReduce is only as fast as its slowest link** (C3). On a clean rail, every hop is one switch and equal — predictable. Cross a **miswired rail** or an **oversubscribed spine** and one leg of the ring runs at half rate → the whole collective, every step, runs at that half rate (the straggler math from C3).
- **A topology-aware collective** (NCCL auto-detects the fabric) picks ring vs tree and orders ranks to keep traffic on-rail. If the topology NCCL _thinks_ it has ≠ the topology that's _physically wired_, it plans a "cheap" path that's actually crossing the spine → mystery slowdown with no link errors.
- **Bisection bandwidth is the hard ceiling for all-to-all** patterns (e.g. mixture-of-experts dispatch, some sharding schemes). Ring AllReduce barely uses bisection; all-to-all lives or dies on it. Knowing _which_ collective the workload runs tells you _which_ topology property to suspect.

### Where a diagnostic looks (topology edition)

Three topology-shaped failures you will actually chase:

- **A miswired rail** — a persistent, reproducible slowdown with zero link errors.
- **An oversubscribed spine** — congestion that only appears when traffic leaves the rack.
- **A degraded link on a critical rail** — a slow-link straggler whose blast radius depends on _where_ it sits.

> [!note]- The detail on each — how it presents, and how you detect it
> - **A miswired rail.** Someone patched GPU5's cable into rail 4 instead of rail 5. Now every collective that should stay on-rail makes an extra spine hop for that one rank → a persistent, _reproducible_ ~2× slowdown on the comms phase, invisible in per-link error counters because _nothing is broken_ — it's just wired wrong. Detect it by comparing the _actual_ NIC-to-switch map against the intended rail assignment, and by spotting one rank whose path length (hop count / latency) is an outlier.
> - **An oversubscribed spine.** The cluster was built 4:1 to save money; the workload turned out to be all-to-all heavy. Symptom: ECN marks and PFC pauses (C3) cluster on the _spine uplinks_, not the leaf-to-GPU links, and throughput collapses only when traffic leaves the rack. Fix is architectural (the ratio), not a cable swap.
> - **A degraded link on a critical rail.** Same slow-link straggler as C3, but topology tells you _how much it hurts_: a bad link on a rail carries an entire rank-slot's collective; a bad link on a redundant spine path may be routed around by ECMP/adaptive routing and barely register. _Where_ the fault sits in the topology decides its blast radius.

The senior move is to reason topology-first: before you read a single counter, know the cluster's shape (fat-tree tiers, oversubscription ratio, rail assignment), because that tells you which failures are _possible_ and which counters are worth reading.

## Answer for yourself (talking points)

> [!question] Fat-tree vs dragonfly in two sentences — when would you pick each?
> **Fat-tree (Clos)** gives full bisection / non-blocking any-to-any by wiring every leaf to every spine — pick it when the workload is communication-heavy and unpredictable (AI training), and pay for it in optics. **Dragonfly** cuts the long-cable count hard by joining router-groups with a sparse mesh of global links, accepting lower bisection and leaning on adaptive routing — pick it when cost/scale dominates and you can tolerate the seams (classic HPC supercomputers). AI clusters overwhelmingly ship rail-optimized fat-trees.

> [!question] What is bisection bandwidth and why does it matter for AllReduce vs all-to-all?
> Cut the cluster into two equal halves; **bisection bandwidth** is how much traffic can cross the cut at once. It's the fabric's true any-to-any ceiling. A **ring AllReduce barely touches it** (traffic is nearest-neighbor, stays local/on-rail), so a low-bisection fabric can still run gradient sync fine. An **all-to-all** pattern (MoE dispatch, some shardings) pushes traffic _across_ the cut by design, so it's gated directly by bisection — this is exactly where an oversubscribed spine or a dragonfly's sparse global links bites. Match the topology property to the collective before you suspect a bug.

> [!question] What is oversubscription and how would it show up as a symptom?
> **Oversubscription** = the ratio of a leaf's downlink (to GPUs) to its uplink (to spine); 1:1 is non-blocking, 4:1 means the spine has a quarter of the capacity of the access tier. It's a cost bet that traffic stays local. It shows up as **congestion that only appears when traffic leaves the rack**: ECN marks and PFC pauses concentrated on the _spine uplinks_, throughput fine for intra-rack collectives but collapsing for cluster-wide ones. It's an architectural fault — no cable is broken — so you diagnose it by _where_ the congestion sits (uplinks, not GPU links) and confirm it against the known build ratio.

> [!question] Explain rail-optimized wiring and why AI clusters use it.
> Instead of wiring all 8 of a node's GPU-NICs to one ToR, **rail-optimized** wiring puts GPU-slot _i_ of _every_ node onto a dedicated switch — rail _i_. Because collectives are rank-structured (rank _i_ on node A talks to rank _i_ on node B), a whole collective completes in **one hop on one rail, never touching the spine**. It buys most of a full fat-tree's collective performance at a fraction of the spine/optics cost, gives each rail isolation (a spike on one rail can't starve another — like sharding a bus by topic), and provides natural fault containment. Cross-rail traffic hops locally over the NVLink scale-up domain first, then takes the right rail.

> [!question] A collective is 2× slower with zero link errors on every counter. Topology hypotheses?
> Zero errors rules out a _degrading_ link and points at a _structural_ mismatch. Top hypotheses: (1) a **miswired rail** — one rank's NIC patched to the wrong rail switch, adding a spine hop that runs at half the on-rail rate and gates the ring; (2) **NCCL's assumed topology ≠ the physical wiring** — it planned an "on-rail" path that's actually crossing the spine; (3) **an oversubscribed spine** the workload outgrew, so cluster-wide traffic queues even though no link is faulty. Diagnose by comparing the _actual_ NIC→switch map to the intended rail plan and by finding the one rank whose path length / latency is the outlier — the fault is in the _map_, not the _counters_.

> [!question] How does the topology relate to ECMP, adaptive routing, and the pathologies in C3?
> The topology _creates the parallel paths_; the routing (C3) _chooses among them_. A fat-tree's every-leaf-to-every-spine rule is precisely what gives **ECMP** its equal-cost uplinks to hash across — and a bad hash (two elephant flows to one uplink) is a _routing_ failure on top of a _sound_ topology. A dragonfly _depends_ on adaptive routing to hide its low bisection, which is where out-of-order delivery and reassembly come in. And oversubscription is the topology decision that _manufactures_ the incast/congestion-spreading C3 teaches. Topology decides which pathologies are even possible; routing decides whether they fire.

## How this connects

Topology is the map every other note draws traffic on. Four load-bearing links:

- **D1 is the map [[C3 - Fabric Behavior Under Load|C3]] routes over but never names.** Topology _creates_ the equal-cost paths ECMP chooses; oversubscription _manufactures_ C3's incast. Read D1 for the map, C3 for the traffic on it.
- **Rail-optimized wiring is why C3's hierarchical collective stays collision-free** — rank _i_ talks to rank _i_ on its own rail, so the collective never contends for the spine.
- **A miswired rail is the "slow with zero link errors" case [[C5 - Linux as the Debug Surface|C5]] and [[D2 - CUDA to Fabric - A Training Step on the Wire|D2]] chase** — the fault is in the _map_, not the _counters_.
- **The optics bill (full bisection = a spine port per GPU) is [[B3 - The Players and the Supply-Chain Map|B3]]'s optics row and [[D3 - Power and Cooling as Network Constraints|D3]]'s power argument** — the topology you pick shows up on the BOM and in the power budget.

```mermaid
graph LR
  D1[D1 · Topology<br/>the shape of the fabric]
  D1 -->|C3 routes over this map;<br/>oversubscription = incast| C3[C3 · Fabric Behavior Under Load]
  D1 -->|rail-optimized keeps the<br/>hierarchical collective collision-free| C3
  D1 -->|miswired rail = slow, zero link errors| C5[C5 · Linux Debug Surface]
  D1 -->|same case, on the wire| D2[D2 · CUDA to Fabric]
  D1 -->|full bisection = a spine port per GPU| B3[B3 · Optics bill]
  D1 -->|optics power draw| D3[D3 · Power & Cooling]
```

> [!question] Check yourself
> Quick recall before you move on — if any answer is fuzzy, re-skim the matching lesson:
>
> - In one sentence, what does **bisection bandwidth** measure, and which collective is gated by it — a ring AllReduce or an all-to-all?
> - Your cluster is built **4:1**. Where do you expect ECN marks and PFC pauses to concentrate, and when do they appear?
> - Why does **rail-optimized** wiring let a rank-structured collective finish without touching the spine?
> - A collective is 2× slow with **zero link errors** on every counter. Name the top structural hypothesis and how you'd confirm it.
> - Which topology are you almost certainly looking at on an NVIDIA AI cluster — fat-tree or dragonfly — and why not the other?

## Related

[[C1 - The Fabric Map]] · [[C3 - Fabric Behavior Under Load]] · [[C4 - Physical Layer and Sideband]] · [[D2 - CUDA to Fabric - A Training Step on the Wire]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]] · [[00 - Networking Diagnostics MOC]]

---

**← Previous:** [[C7 - The Actual Toolchain|C7]] · **Next:** [[D2 - CUDA to Fabric - A Training Step on the Wire|D2]] →
