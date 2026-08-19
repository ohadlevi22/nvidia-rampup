---
title: "C3 · Fabric Behavior Under Load"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-c3
  - interview-prep
budget: ~6h
priority: core
---
# C3 · Fabric Behavior Under Load

*Where the "Performance" in the job title lives. ~6h.* Part of [[00 - Networking Diagnostics MOC]]. Builds on [[C2 - Data Movement and RDMA]]. Pairs with [[Diagrams & Visual Maps]] #6–8.

## Learn it

### Lossless mechanisms
RDMA assumes near-zero loss, so the fabric must not drop under congestion.
- **IB credit-based flow control:** a sender only transmits when it holds **credits** = guaranteed buffer space at the next hop. No buffer → no send → no drop. Deadlock-resistant because credits are per-buffer and topology-aware.
- **Ethernet PFC (802.1Qbb):** per-priority **PAUSE** frames — "stop sending priority X, my buffer is full." Coarser (per-priority, not per-flow), reactive, and can propagate backward (storms) and form cycles (deadlock).

### Congestion control
- **ECN:** switch marks a bit in packets when its queue crosses a threshold (instead of dropping).
- **DCQCN:** the RoCE algorithm — receiver bounces marks back as **CNP** packets; sender cuts rate on a mark, recovers gradually otherwise. The loop is a **round-trip**, so its reaction time is bounded by RTT → if congestion builds faster than the loop reacts, PFC kicks in as the blunt backstop. See [[Diagrams & Visual Maps]] #7.

### Pathologies (name them fast)
- **Incast:** N senders → 1 receiver at once → receiver's queue overflows.
- **Head-of-line (HOL) blocking:** one blocked flow stalls unrelated flows queued behind it.
- **PFC pause storm:** PAUSE propagates hop-by-hop upstream, freezing a wide region.
- **PFC deadlock:** a *cycle* of PAUSE dependencies → permanent stall (see [[Diagrams & Visual Maps]] #8).
- **Congestion spreading:** backpressure pushes the hotspot outward onto innocent links.

### Routing
- **ECMP:** hash each flow (5-tuple) to one of several equal-cost uplinks. Per-*flow*, so a flow stays on one path (in-order) but hashing is dumb.
- **Flow collision:** two **elephant flows** hash to the same uplink → it saturates while peers idle.
- **Adaptive routing:** switch moves flows/packets off congested links dynamically. Fixes collisions but can create **out-of-order** delivery → needs reassembly and can push congestion upstream.
- **Packet spraying:** spread one flow's packets across all paths (max utilization) → maximal reordering → receiver must reassemble (ConnectX handles this for RDMA).

### Collectives
- **AllReduce:** every rank ends with the reduction (sum) of all ranks' tensors — the gradient-sync op run *every training step*.
- **Ring:** each rank sends to its neighbor in 2(N−1) steps; **bandwidth-optimal**, latency grows with N.
- **Tree:** log(N) hops; **latency-optimal** for small messages.
- **SHARP:** the **switch performs the reduction arithmetic in-network** — ranks send data up, switch sums, sends result down. Removes the ring's repeated data movement.

### Performance regimes
- **Small-message:** limited by **message rate / latency** (how many ops/sec the NIC engine and RTT allow). Stresses the NIC's op pipeline.
- **Large-message:** limited by **bandwidth** (link + PCIe). Stresses the data path.
- **Crossover:** where per-message overhead stops dominating and raw bytes take over (tens of KB range, hardware-dependent). Knowing which regime you're in tells you which bottleneck to chase.

### Line rate vs goodput
Goodput < line rate because of: **protocol headers** (Ethernet/IP/UDP/IB/transport), **FEC overhead**, **encoding**, **MTU** (bigger MTU = fewer headers = more goodput), inter-packet gaps, and — critically — **PCIe** often being the true ceiling (a 400G NIC behind an insufficient PCIe Gen can't fill the wire).

### Tail latency & stragglers
Synchronous training has a **barrier** every step: the step ends when the *slowest* rank finishes. So the job runs at the speed of its worst link/GPU — one degraded link imposes its latency on all N ranks. p99, not mean, is the number that matters. See [[Diagrams & Visual Maps]] #6.

## Answer for yourself (talking points)

> [!question] Why does one degraded link ruin a whole synchronous job? Math for 1000-GPU allreduce.
> Every step has a barrier: `step_time = max over ranks(finish_time)`. In a ring allreduce, data flows through *every* link in sequence, so the ring's throughput = throughput of its **slowest link**. If 999 links run at 400G and one at 200G, the whole ring is gated near 200G — a ~2× slowdown on the communication phase for *all 1000 GPUs*, every step, for the entire run. The slow link's cost is multiplied by N ranks × millions of steps. That's why "20% slower" is worth a diagnostics team.

> [!question] What is PFC deadlock? Why is lossless Ethernet exposed and IB less so?
> PFC deadlock = a **cycle** of PAUSE dependencies: A is paused waiting on B, B on C, … back to A → no one can drain, permanent stall. Ethernet is exposed because PFC is coarse (per-priority) and routing can create cyclic buffer dependencies (e.g., with certain topologies + adaptive routing). IB **credit flow control** is per-buffer and the SM computes deadlock-free routing, so credits can't form the same circular wait by construction. Mitigations on Ethernet: deadlock-free routing, careful buffer/priority config, watchdogs.

> [!question] Two elephants hash to the same uplink under ECMP. What happens? How does adaptive routing fix it, and what new problem upstream?
> Both flows share one uplink → it saturates to ~50% each while parallel uplinks sit idle → throughput collapse + queue buildup → possible ECN/PFC. **Adaptive routing** detects the hot link and moves one flow (or sprays packets) to an idle path → restores balance. **New problem:** rerouting can push those bytes onto a link that's already busy *upstream* (moving the hotspot, "congestion spreading"), and packet-level spraying introduces **out-of-order** delivery that the receiver NIC must reassemble.

> [!question] `ib_write_bw` at 2 bytes vs 1 MB — what limits each?
> **2 bytes:** message-rate/latency bound — you're measuring how many tiny ops/sec the NIC's op pipeline + doorbell + completion path can sustain; bandwidth is irrelevant. This stresses the NIC's **message-rate engine**. **1 MB:** bandwidth bound — limited by link rate and, often, **PCIe**; the op count is trivial. Same tool, two entirely different subsystems under test. Interviewers love this because it proves you know the regimes.

> [!question] What does SHARP remove from the wire? Traffic saved for allreduce across N nodes vs ring.
> SHARP does the reduction **in the switch**, so each node sends its data *once* up to the switch and receives the result *once* — O(1) data per node. A **ring** allreduce moves ~**2(N−1)/N × data** per node (each element traverses the ring ~twice). So for large N, SHARP roughly **halves** the bytes on the wire and removes the N-dependence and the per-hop latency accumulation — plus it frees GPU cycles that would do the sum. Rough saving: from ~2× the data volume down to ~1×, with far better latency scaling.

> [!question] Benchmark shows 92% of line rate. Is that good? Where did the 8% go?
> For large-message RDMA, ~92–95% of line rate is typically *healthy* — you can't hit 100%. Account for the 8%: **protocol headers** (IB/transport or Eth/IP/UDP for RoCE) ~a few %, **FEC + line encoding overhead**, **inter-packet gap**, **MTU**-driven header ratio, and any **congestion-control/PFC** pauses. If it were 60%, *that's* a problem (suspect PCIe width/gen, NUMA placement, or congestion). Being able to *quantify* the overhead budget is the senior signal.

> [!question] Design a test that reliably & reproducibly creates congestion. Why is that hard? What makes it flaky?
> Build a controlled **incast**: many senders → one receiver, all RDMA WRITE, synchronized start, message size chosen to overrun the receiver's/switch's buffer, pinned to fixed ports/paths to defeat ECMP randomness. **Hard because** congestion is emergent and timing-sensitive: ECMP hashing, adaptive routing, DCQCN's rate adaptation, and background traffic all vary run-to-run. **Flaky sources:** non-deterministic path selection, warm-up/registration-cache effects, clock skew on "synchronized" start, and the congestion-control loop damping the very thing you're trying to trigger. Fix with: fixed routing, disabled/known CC settings for the test, pre-registered buffers, a barrier before the burst, and many iterations reporting the distribution not a single number.

> [!question] Detect a slow link from telemetry alone (no complaint). What fires first?
> Watch **per-link counters** for the leading indicators: rising **pre-FEC BER / symbol errors** (fires before performance visibly drops), then **FEC-corrected counts** climbing, PFC pause duration/RX-pause spikes, ECN mark rate, and per-port utilization asymmetry (one link doing less than its ring peers). Cross-check against a **baseline**. The *first* signal is usually pre-FEC BER creeping up while post-FEC still reads clean — the link is dying but not yet losing data (see [[C4 - Physical Layer and Sideband]]).

## Related
[[C2 - Data Movement and RDMA]] · [[C4 - Physical Layer and Sideband]] · [[C7 - The Actual Toolchain]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]

## Deep dive — Congestion control & adaptive routing internals

You already run backpressure and load-balancing in an agent/service loop: a downstream 429 → back off with jitter; a rate-limiter sheds load before the queue explodes. **ECN** is the switch's 429 — a mark, not a drop; **DCQCN** is your exponential backoff-and-recover; **PFC** is the blunt "stop everything on this lane" fallback when backoff reacts too slowly. Adaptive routing and packet spraying are L4 load-balancing: instead of pinning a flow to one hot uplink (**ECMP** hashing to a single replica), spread it across every path — at the cost of reordering the receiver must reassemble.

The [[C3 - Fabric Behavior Under Load#Learn it|section above]] named these mechanisms. This one is about the *control loop* between them — the timescales, the reasons each one misbehaves, and the counter each pathology leaves behind. In an interview, the shallow answer is "PFC pauses, ECN marks, DCQCN backs off." The senior answer is *why the three fight each other* and *what you'd graph to prove which one broke*.

### The three-layer control loop (and its timescales)

Think of congestion response as three nested loops, fastest-and-dumbest to slowest-and-smartest:

- **PFC (802.1Qbb)** — sub-microsecond, per-**priority**, hop-local, *lossless-preserving but brainless*. A switch's ingress buffer for priority X crosses a threshold → it fires a **PAUSE** (really a quantized XOFF) *upstream* to the previous hop. That hop stops sending priority X entirely — not just the flow that caused it. Reaction time is one link's worth of latency, which is why it's the backstop: it acts before anything else can.
- **ECN (Explicit Congestion Notification)** — one RTT, per-**flow**, end-to-end signal. The switch sets **CE** (Congestion Experienced) codepoints in the IP header of *passing* packets once its egress queue crosses **K_min** (with a probabilistic ramp up to **K_max**). The mark rides forward to the receiver; the receiver reflects it as a **CNP** (Congestion Notification Packet) back to the sender.
- **DCQCN (Data Center Quantized Congestion Notification)** — many RTTs, the actual *rate governor*. It couples ECN marks to a per-flow rate: each CNP triggers a **multiplicative decrease** (halve-ish the rate), and in the absence of marks the sender does **additive/hyperbolic increase** back up — a textbook AIMD sawtooth, tuned so the queue hovers near K_min instead of slamming into the PFC threshold.

> [!tip] The whole design goal is to keep congestion handled at the **ECN/DCQCN layer** and *never* let it fall through to **PFC**. ECN is per-flow and surgical; PFC is per-priority and collateral. If your telemetry shows PFC pause events firing regularly, congestion control is *already failing* — DCQCN reacted too slowly (or is mistuned), and the blunt instrument took over. "PFC should be rare" is the mental model. See [[Diagrams & Visual Maps]] #7.

### DCQCN / ECN tuning — the knobs that bite

The reason DCQCN is a *tuning* problem (and a perennial source of "the fabric is slow" tickets) is that the marking thresholds are a tension:

- **K_min too high** → the queue is already deep before marks start → latency balloons and you're one burst away from hitting PFC anyway. Marks arrive "too late."
- **K_min too low** → you mark on tiny transient queues that would have drained on their own → DCQCN backs flows off needlessly → you leave bandwidth on the table (under-utilization) and get a jittery sawtooth.
- **Rate-decrease too aggressive** → throughput collapses on a single mark; **too gentle** → the queue overshoots into PFC.
- **CNP generation interval** on the receiver sets the *gain* of the loop — too sparse and the sender is flying blind between corrections.

> [!warning] Because the DCQCN loop is bounded by **RTT**, it is structurally blind to anything faster than a round trip. A microburst — an **incast** where N senders all fire in the same few microseconds — overruns the buffer *before the first CNP even gets back*. That's the regime PFC exists for, and exactly why incast is the hardest congestion mode to control with ECN alone.

### PFC pathologies — the price of losslessness

PFC keeps the fabric lossless, but a PAUSE is a coarse hammer, and three failure modes follow directly:

- **Head-of-line (HOL) blocking.** PAUSE stops an entire *priority* on a link, not a flow. Every innocent flow sharing that priority-lane is frozen behind the one flow that filled the buffer. This is the same HOL phenomenon that shows up at the [[C2 - Data Movement and RDMA|transport/queue-pair layer]], now at the switch-port granularity.
- **PFC pause storm (congestion spreading).** Because PAUSE propagates *upstream* hop-by-hop, a single hot egress port can push PAUSEs backward: switch B pauses A, A's buffers fill so A pauses its senders… The freeze radius expands outward across the fabric, and the hotspot lands on links that had nothing to do with the original congestion.
- **PFC deadlock.** The catastrophic one: a *cyclic* buffer dependency (A waits on B waits on C waits back on A) → a PAUSE cycle that never drains → permanent stall. It needs a routing loop in the *buffer-dependency* graph, which adaptive routing and certain topologies can create even when the physical topology is loop-free. Mitigations: deadlock-free routing (up/down, edge-disjoint), careful priority-to-buffer mapping, and a **PFC watchdog** that force-drains a port paused too long (trading a little loss to break the deadlock).

> [!warning] This is the deep "why IB is less exposed" point (compare [[B4 - The Competitive and Protocol War]] and the UEC push to bring IB-grade mechanisms to Ethernet): InfiniBand's **credit-based flow control** is per-buffer and the Subnet Manager computes provably deadlock-free routes, so a circular credit wait can't form *by construction*. Ethernet bolts PFC on after the fact, per-priority, with routing that doesn't inherently guarantee acyclic buffer dependencies — so lossless RoCE inherits deadlock and storm risk that IB engineered out. **UEC 1.0** and **Spectrum-X** are largely about closing exactly this gap on the Ethernet side.

### Adaptive routing vs static ECMP, and the reordering tax

Static **ECMP** hashes the 5-tuple to a fixed uplink: one flow, one path, in-order — but the hash is oblivious to *load*. Two **elephant flows** that hash to the same uplink both throttle to ~50% while parallel uplinks idle → a self-inflicted hotspot that then triggers ECN/PFC. Adaptive routing breaks the pinning:

- **Flowlet-based adaptive routing** — reroute at *gaps* in a flow (a flowlet boundary is an idle interval long enough that reordering is impossible), the conservative middle ground: rebalances load with minimal reordering.
- **Per-packet spraying** — the aggressive extreme: every packet of a flow can take a different path, so all uplinks fill evenly (max utilization), but packets arrive **out of order** at scale. This is the UEC/Spectrum-X headline mechanism — "classic Ethernet pins a flow to one path; spraying sends packets down all paths and reorders at the destination," the small idea that changes cluster economics.

The cost of spraying is **reassembly**: the receiver NIC must buffer out-of-order packets and restore sequence before delivering to the RDMA transport (which assumes in-order for its own semantics). On **ConnectX / BlueField** this reassembly is offloaded to hardware — otherwise the reordering tax would land on the CPU and eat the very throughput spraying gained. Two second-order costs to name:

- **Reorder buffer pressure** — deeper/more-skewed path latency spread → bigger reassembly window → more NIC memory and more head-of-line delay *inside* the reorder buffer (a poorly spread set of paths can make spraying slower, not faster).
- **Congestion displacement** — moving a flow off a hot link can dump it onto a link that's already busy *upstream*; adaptive routing that only looks one hop ahead can play whack-a-mole with the hotspot. This is why adaptive routing wants fabric-wide load telemetry (the Spectrum-X "the fabric knows what the GPUs are doing" co-design argument in [[B4 - The Competitive and Protocol War]]).

### What a diagnostics engineer actually reads

The whole loop is observable in per-port/per-priority counters, and each pathology has a signature. This is the job-relevant payoff — mapping a symptom to the counter that fires:

| Symptom | Leading counter(s) | Reading |
| --- | --- | --- |
| Healthy CC working | Non-zero **ECN-marked** count, near-zero PFC | DCQCN is absorbing load at the right layer |
| CC falling through to PFC | Rising **PFC pause frames TX/RX** + **pause duration (µs)** per priority | ECN reacted too slowly / mistuned; blunt backstop engaged |
| HOL blocking / storm | PFC **RX-pause** climbing on ports *not* near the real hotspot | Backpressure spreading upstream onto innocent links |
| Incast | Bursty ECN marks + PFC on the *victim's* ToR egress, synchronized in time | N→1 microburst overran buffer before CNPs returned |
| ECMP collision | Per-uplink **utilization asymmetry** (one uplink ~saturated, peers idle), no BER rise | Hash collision, not a physical fault — adaptive routing should fix |
| Reorder tax | NIC **out-of-order / reassembly** counters, reorder-buffer occupancy | Spraying path-skew too wide; check path latency spread |
| Deadlock (worst) | PFC **watchdog trips** / a port stuck paused with zero drain | Cyclic PAUSE dependency — routing config bug |

> [!tip] The diagnostic discipline: **PFC counters tell you congestion control failed; ECN counters tell you it's working; per-uplink asymmetry tells you it's a routing/hashing problem, not a physical one.** Always separate a *congestion* signature (marks/pauses, load-dependent, clears when traffic drops) from a *physical* signature (rising pre-FEC BER, load-independent — see [[C4 - Physical Layer and Sideband]]). Cross-reference [[D2 - CUDA to Fabric - A Training Step on the Wire]]: a single allreduce step is exactly the traffic pattern (synchronized, bursty, incast-prone at the reduction root) that stresses this whole loop every training iteration.

### Answer for yourself (congestion internals)

> [!question] Your telemetry shows heavy PFC pause activity but very few ECN marks. Is that good or bad, and what does it tell you about DCQCN?
> Bad. It's inverted from what you want. Healthy operation keeps congestion at the **ECN/DCQCN** layer (per-flow, surgical), with PFC rare. Heavy PFC + sparse ECN means marks either aren't being generated early enough (**K_min** too high) or DCQCN isn't reacting in time (loop gain / RTT too slow), so congestion keeps falling through to the blunt per-priority backstop — bringing HOL blocking and storm/deadlock risk with it. The fix is DCQCN/ECN threshold tuning, not more PFC headroom.

> [!question] Why does per-packet spraying, which maximizes link utilization, sometimes *lower* effective throughput? What limits it, and what hardware makes it viable?
> Because spraying's benefit (even fill of all uplinks) comes with a reordering tax: packets arrive out of order and the receiver must reassemble before the RDMA transport, which assumes in-order, can consume them. If the sprayed paths have a wide latency spread, the **reorder buffer** grows, occupancy-induced head-of-line delay rises inside the reassembly window, and NIC memory pressure climbs — you can net *lose* what you gained. It's viable only because **ConnectX/BlueField** does the reassembly in hardware; on the CPU the tax would eat the win. Tight, balanced path-latency spread is what keeps spraying a net positive.

> [!question] Contrast why PFC deadlock is a real risk on lossless RoCE Ethernet but effectively designed out on InfiniBand.
> RoCE bolts PFC (per-priority PAUSE) onto Ethernet whose routing doesn't inherently guarantee an acyclic buffer-dependency graph, so a cycle of PAUSE dependencies (A→B→C→A) can form and never drain — a permanent stall needing watchdogs and deadlock-free routing to prevent. InfiniBand uses per-buffer **credit-based flow control** and a Subnet Manager that computes provably deadlock-free routes, so a circular credit wait can't arise *by construction* — losslessness is a design property, not a bolted-on reaction. This gap is precisely what **UEC 1.0** / **Spectrum-X** aim to close on the Ethernet side (see [[B4 - The Competitive and Protocol War]]).

## Deep dive — NCCL collectives and where they stall

An **NCCL** collective is your agent's tool-call fan-out/gather in silicon: every rank contributes a partial and everyone leaves with the merged result — **all-gather** is your gather, **all-reduce** is gather-then-merge-then-broadcast, **reduce-scatter** is the map-side combine. The step can't advance until the slowest rank returns — exactly like awaiting `Promise.all` where one lagging call gates the batch — which is why the collective is hostage to the straggler rank the way a monorepo build farm is hostage to its slowest CI job.

The [[C3 - Fabric Behavior Under Load#Collectives|Learn-it section]] named all-reduce, ring, tree, and SHARP; the [[C3 - Fabric Behavior Under Load#Deep dive — Congestion control & adaptive routing internals|congestion deep-dive]] covered what the *fabric* does when a collective's traffic overruns a buffer. This one is one layer up: what **NCCL** (**NVIDIA Collective Communications Library**) actually does above the wire — how it picks an algorithm, how it lays a collective across the two-tier interconnect, and the specific places a collective *stalls* even when every link is physically clean. The interview trap here is treating NCCL as a black box that "does all-reduce." The senior answer is that NCCL is a *routing and scheduling* layer with its own failure modes, most of which look like a fabric problem until you read the right counter.

### The collective zoo (and how the primitives compose)

Every collective is built from two atoms — a **reduce** (combine partials with an op: sum, max, …) and a **copy** (move bytes) — arranged on a communication pattern:

- **all-reduce** = **reduce-scatter** then **all-gather**. This is the gradient-sync op run every training step, and the decomposition matters: NCCL almost never does a naive "everyone sends to a root and the root broadcasts back" (that root is an instant [[C3 - Fabric Behavior Under Load#Pathologies (name them fast)|incast]] victim). It splits the tensor into chunks, reduces different chunks on different ranks in parallel, then gathers — so no single link carries the whole payload.
- **all-gather** = every rank ends holding every rank's shard (concatenation, no arithmetic). The gather half of all-reduce.
- **reduce-scatter** = every rank ends holding the reduction of *one* shard (the map-side combine). The scatter half.
- **broadcast / reduce** = the one-to-all and all-to-one degenerate cases (a real root, used for e.g. weight init or loss aggregation).
- **all-to-all** = the transpose pattern (each rank sends a distinct slice to every other rank) — the one **Mixture-of-Experts** routing leans on, and the nastiest for the fabric because it's a full N×N mesh of flows at once, maximally [[C3 - Fabric Behavior Under Load#Routing|ECMP-collision]]-prone.

> [!tip] Naming the decomposition is the tell. "All-reduce is reduce-scatter + all-gather, so it moves ~2×(N−1)/N of the tensor per rank and never funnels the whole thing through one root" is the sentence that separates someone who's *run* NCCL from someone who's read the API doc. It's also why SHARP (in-network reduce) is such a win: it collapses the reduce-scatter half into the switch — see the [[C3 - Fabric Behavior Under Load#Answer for yourself (talking points)|SHARP talking point above]].

### Ring vs tree vs double-binary-tree — and when each wins

NCCL keeps multiple algorithms and *picks per call* based on message size, rank count, and the topology it discovered at init:

- **Ring.** Ranks form a logical loop; each sends to its neighbor in `2(N−1)` steps. **Bandwidth-optimal** — at steady state every link is busy carrying a chunk — but latency grows **linearly** with N, and (the diagnostics-critical part) the ring is only as fast as its **slowest link**, because data flows through every link in sequence. Wins for **large** messages where you want to saturate every link.
- **Tree** (binary/binomial). Data climbs a tree in `~log(N)` hops. **Latency-optimal** for **small** messages — the reduction fans in logarithmically instead of walking a long ring — but leaf/interior links are unevenly loaded and peak bandwidth is lower. Wins for **small** payloads and **large** N where a ring's linear latency term dominates.
- **Double binary tree.** NCCL's default at scale: build *two* complementary binary trees so that a rank that's an interior node in one tree is a leaf in the other. Result: **every link carries roughly half the traffic in each direction**, recovering near-full bandwidth *while keeping* the tree's `log(N)` latency. It's the "why not both" answer — log-depth latency with ring-like link utilization — and it's why large-cluster all-reduce scales far better than a naive ring would suggest.

> [!note] The crossover between ring and tree is exactly the [[C3 - Fabric Behavior Under Load#Performance regimes|small-message vs large-message regime]] boundary from the Learn-it section, now expressed as an *algorithm-selection* decision instead of a hardware-bottleneck one. `NCCL_ALGO` (and the tuning model NCCL builds at init) is what lands you on one side or the other; a mis-set env var or a bad topology probe can pin you to the wrong algorithm and *look* like a slow fabric.

### Mapping a collective onto two tiers: NVLink then the scale-out fabric

The single most important NCCL implementation fact for this job: a collective is **hierarchical**, because the interconnect is. It runs the collective *intra-node over NVLink first*, then *inter-node over the scale-out fabric*, then redistributes locally — so the slow tier moves as few bytes as possible.

- **Intra-node (scale-up, `<1m`).** The 8 GPUs in a node reduce over **NVLink**/**NVSwitch** — hundreds of GB/s, sub-µs, memory-semantic. NCCL does a local reduce-scatter here so each GPU holds a partial.
- **Inter-node (scale-out, `~100m`).** Only the *already-reduced* partials cross the [[C2 - Data Movement and RDMA|RDMA]] fabric — **InfiniBand** or **RoCE/Spectrum-X**. This is where **GPUDirect RDMA** matters: the NIC DMAs straight out of GPU memory (no bounce through host DRAM, no CPU copy — the mechanics live in [[C2 - Data Movement and RDMA]]). Rank-to-NIC affinity is topology-sensitive: on a [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|rail-optimized fabric]], GPU *i* in every node talks to GPU *i* elsewhere over a dedicated **rail**, so the inter-node ring rides parallel non-colliding paths instead of contending through one uplink.
- **Redistribute (scale-up again).** The inter-node result fans back out over NVLink to every local GPU (the all-gather half).

> [!warning] This hierarchy is why a **single misplaced GPU→NIC mapping poisons the whole collective.** If NCCL's topology probe picks the wrong NIC for a GPU — say it crosses a NUMA boundary or traverses an extra **PCIe** switch — that rank's contribution rides a longer, slower path, and because the collective barriers on the slowest rank, *every* GPU in the job waits for it. It presents as "the cluster is 15% slow," not as an error. `NCCL_TOPO_*` / the printed topology graph at init is where you catch it. Cross-link the rail argument in [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]]: rail-optimized topology exists precisely so this mapping is *regular* and collectives don't collide.

### Bucketing, chunking, and overlap with compute

NCCL doesn't send a gradient tensor as one monolith. Two mechanisms hide latency and keep links full:

- **Chunking / pipelining.** A large tensor is sliced into chunks that stream through the ring/tree back-to-back, so a rank is *receiving* chunk *k+1* while *reducing* chunk *k* while *sending* chunk *k−1*. This is what makes the ring bandwidth-optimal in practice — steady-state, every link is always carrying a chunk. Chunk size is a tuning knob: too small and per-chunk overhead + message-rate limits dominate ([[C3 - Fabric Behavior Under Load#Performance regimes|small-message regime]]); too large and you lose pipelining and startup latency shows.
- **Bucketing + compute/comm overlap.** The training framework groups gradients into **buckets** and launches an all-reduce on a bucket *as soon as its layer's backward pass finishes* — so communication of the last layers overlaps with backward compute of the earlier ones. Done well, the collective is nearly *free* (hidden under compute). Done badly — buckets too small, or a dependency that serializes comm behind compute — the all-reduce falls off the critical path's shadow and becomes visible wall-clock. This is the seam [[D2 - CUDA to Fabric - A Training Step on the Wire]] walks step by step: the same CUDA stream/event machinery that overlaps kernels is what schedules the NCCL kernel against the copy engines.

> [!note] NCCL collectives run as **CUDA kernels on the GPU's SMs** (or via dedicated copy engines), not as host-side sends. That's why a collective competes with compute for SM occupancy, and why "communication" and "computation" aren't cleanly separable resources — a point that surprises people coming from CPU/MPI-land.

### Where it actually stalls — the diagnostics map

The payoff. Each stall has a signature a diagnostics engineer can read, and most of them are *not* a link-down event:

| Stall point | What's happening | What you'd observe |
| --- | --- | --- |
| **Straggler rank** | One GPU/link finishes late; the barrier waits for it | Collective wall-time = slowest rank; **p99 rank latency ≫ median**, one rank consistently last across steps. The [[C3 - Fabric Behavior Under Load#Tail latency & stragglers|tail-latency]] story, now attributable to a specific rank |
| **Registration miss (cold buffer)** | Send/recv buffer not pinned/registered with the NIC → NCCL falls back to a copy through a staging buffer, or pays a first-touch registration on the hot path | First-iteration or first-touch latency spike; throughput climbs after warm-up as the **registration cache** fills. Ties to memory-registration in [[C2 - Data Movement and RDMA]] |
| **PCIe ceiling** | GPU↔NIC (or GPU↔GPU without NVLink) traffic crosses a **PCIe** link narrower than the NIC's line rate | Inter-node bandwidth caps well below wire speed *with no BER rise and no ECN/PFC*; `nvidia-smi` / topology shows the path traversing a PCIe switch or NUMA hop. The "92% is fine but 60% is a bug" [[C3 - Fabric Behavior Under Load#Line rate vs goodput|line-rate discussion]], root-caused |
| **One degraded link poisons the ring** | A single marginal link (rising pre-FEC BER, retrans) sits *in the ring path*; ring throughput = its throughput | Whole-job slowdown traceable to one port's error counters while every other link reads clean — the [[C4 - Physical Layer and Sideband|physical-layer]] signature, amplified N× by the collective |
| **Topology/NIC mismap** | NCCL bound a rank to the wrong NIC / crossed NUMA | Asymmetric per-rank timing; init topology dump shows the odd path; fixes with affinity env vars, no hardware touched |
| **all-to-all / MoE incast** | Full N×N flow mesh collides under [[C3 - Fabric Behavior Under Load#Routing|ECMP]] | Bursty ECN/PFC at the ToR during the collective; per-uplink utilization asymmetry; adaptive routing / spraying is the intended fix |
| **SHARP unavailable / fell back** | In-network reduction expected but NCCL reverted to ring/tree (SHARP tree not built, wrong QoS, or feature off) | 2× the [[C3 - Fabric Behavior Under Load#Answer for yourself (talking points)|expected on-wire bytes]] for all-reduce and worse latency scaling; SHARP counters flat when they should be active |

> [!tip] The discipline mirrors the congestion table above: **separate a NCCL/scheduling problem from a fabric problem.** A collective that's slow *with clean link counters and no ECN/PFC* is a NCCL-layer issue — registration miss, PCIe ceiling, topology mismap, or algorithm mis-selection — not a congestion or physical fault. Reach for the NCCL init topology dump and `NCCL_DEBUG=INFO` **before** you blame the wire. And remember the amplifier: because of the barrier, *any* single-rank problem is multiplied by N ranks × millions of steps — the same reason [[C3 - Fabric Behavior Under Load#Tail latency & stragglers|one degraded link ruins a synchronous job]].

### Answer for yourself (collectives)

> [!question] A 1024-GPU all-reduce is running at 70% of your microbenchmark bandwidth, but every link shows clean pre-FEC BER and near-zero ECN/PFC. Where do you look, and why is it *not* a congestion problem?
> Clean physical + clean congestion counters rules out the wire — this is a NCCL/scheduling stall. Prime suspects: (1) a **PCIe ceiling** or **NIC mismap** on some ranks (topology probe crossed a NUMA/PCIe hop); (2) a **registration miss** if you're reading early iterations before the cache warms; (3) **wrong algorithm** (ring where a double-binary-tree would win, or SHARP silently fell back); (4) a **straggler rank** dragging the barrier. Read the NCCL init topology dump + `NCCL_DEBUG=INFO`, check per-rank timing for one consistently-late rank, and confirm SHARP is actually engaged. The senior move is *ruling out the fabric with counters first*, then treating it as a placement/scheduling bug.

> [!question] Why does NCCL run a collective hierarchically (NVLink first, then the scale-out fabric), and what single misconfiguration breaks that?
> Because the two tiers differ by ~an order of magnitude in bandwidth/latency: reduce **intra-node over NVLink** so only the *already-combined* partials cross the slower [[C2 - Data Movement and RDMA|RDMA]] fabric — minimizing bytes on the expensive tier. The break: a **GPU→NIC affinity mismap** (wrong NIC, extra PCIe/NUMA hop). Because the collective barriers on the slowest rank, that one bad path taxes *every* GPU, presenting as a diffuse "cluster is slow" rather than an error — which is exactly what [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|rail-optimized topology]] is designed to make regular and collision-free.

> [!question] Explain all-reduce as reduce-scatter + all-gather to justify SHARP's benefit and why an all-to-all (MoE) is harder on the fabric.
> All-reduce decomposes into **reduce-scatter** (each rank ends with the reduced value of one shard) then **all-gather** (everyone collects all shards), moving ~2×(N−1)/N of the tensor per rank with no single-root incast. **SHARP** collapses the reduce-scatter half into the switch (in-network arithmetic), roughly halving on-wire bytes and removing per-hop latency accumulation. An **all-to-all** (the MoE routing pattern) is harder because it's a full N×N mesh of distinct flows firing at once — maximally [[C3 - Fabric Behavior Under Load#Routing|ECMP-collision]]-prone and incast-heavy at every destination — which is precisely the traffic that motivates adaptive routing / packet spraying on [[D2 - CUDA to Fabric - A Training Step on the Wire|a real training step]].
