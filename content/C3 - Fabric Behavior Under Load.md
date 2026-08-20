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
last_validated: 2026-08-20
---

# C3 · Fabric Behavior Under Load

_Where the "Performance" in the job title lives. ~6h._ Part of [[00 - Networking Diagnostics MOC]]. Builds on [[C2 - Data Movement and RDMA]]. Pairs with [[Diagrams & Visual Maps]] #6–8.

> [!abstract] TL;DR
> A working fabric can still be a _slow_ fabric, and this note is about that gap. Three ideas carry the whole chapter:
> 1. **Congestion control is three nested loops racing the clock** — **PFC** (sub-microsecond, blunt, per-priority PAUSE), **ECN** (one round-trip, a switch mark reflected back as a **CNP**), and **DCQCN** (the endpoint that cuts and recovers its rate). They operate at three different timescales, and an **incast** microburst overruns the buffer _before the first CNP even returns_ — which is exactly why PFC has to exist.
> 2. **Collectives amplify one slow thing by N.** Synchronous training has a **barrier** every step, so the job runs at the speed of its _worst_ rank/link. A single degraded link in a ring costs every GPU, every step — that's why "20% slower" funds a diagnostics team.
> 3. **Counters are evidence, not verdicts.** A collective that's slow _with clean physical-layer and clean congestion counters_ is not a fabric problem — it's an NCCL/scheduling stall (registration miss, PCIe ceiling, GPU→NIC mismap, wrong algorithm). Ruling the fabric out with counters first _is_ the senior move.

**Where you are:** Technical Track · 13 of 22 — **Prerequisites:** [[C2 - Data Movement and RDMA|C2]], [[C1 - The Fabric Map|C1]] — **Next:** [[C4 - Physical Layer and Sideband|C4]]

> [!question] Why you care (from your world → this world)
> You have already built every mechanism in this note — just in software, at a different layer. When a downstream service returns **HTTP 429 Too Many Requests**, your client backs off with jitter; a rate-limiter sheds load _before_ the queue explodes; a circuit breaker is the blunt "stop everything" fallback when backoff reacts too slowly. Datacenter congestion control is the same control-theory problem cast into switch silicon and NIC firmware:
> - **ECN** is the switch's 429 — a _mark_, not a dropped packet.
> - **DCQCN** is your exponential backoff-and-recover loop, running on the sending NIC.
> - **PFC** is the circuit breaker — coarse, fast, and dangerous, because tripping it can cascade backpressure across the whole fabric.
> - **ECMP / adaptive routing / packet spraying** is L4 load-balancing: pin a flow to one replica (hot-spotting) versus spread it across every path (rebalanced, but now you must reassemble out-of-order arrivals).
>
> The one twist that breaks the analogy: in training, thousands of these loops are **synchronized** by a barrier every step, so a single slow participant isn't a p99 blip on one request — it taxes _all_ of them, forever. That amplification is the entire reason this job pays.

## The skim path

If you read nothing else, read these:

- **Reliable delivery ≠ a lossless wire.** RDMA is a memory-access model; transports like **RC** (Reliable Connection) detect loss and retry, and the fabric works hard to _prevent_ loss because retries wreck synchronized traffic.
- **The three-timescale loop.** PFC (sub-µs) → ECN (one RTT) → DCQCN (endpoint). See the first diagram — it's the single most reusable mental model in the chapter.
- **Name the pathologies fast:** incast, head-of-line blocking, PFC pause storm, PFC deadlock, congestion spreading, ECMP flow collision.
- **Collectives set the ceiling.** Ring vs tree vs double-binary-tree, and the barrier that makes the slowest rank everyone's problem.
- **The diagnostic fork** (the payoff): clean physical + clean congestion counters ⇒ look _up_ at NCCL/scheduling, not _down_ at the wire.
- **Two deep dives are collapsed below** — open the congestion-internals one for the counter-to-symptom table, and the NCCL one for where a collective stalls. Skim readers can skip both.

## Learn it

### Reliable delivery and flow control

RDMA is a memory-access model, not a promise that the physical network never loses a packet. Reliable transports such as InfiniBand/RoCE **RC** (Reliable Connection) detect loss and retry, while other transport modes offer weaker guarantees. Because retries are expensive for synchronized AI traffic, fabrics try to prevent persistent congestion loss.

- **InfiniBand credit-based flow control:** a sender transmits only when the next hop has advertised receive-buffer credit for the relevant virtual lane. This prevents buffer-overrun drops on a correctly operating link; deadlock avoidance still depends on routing and virtual-lane design.
- **Ethernet PFC (Priority Flow Control, 802.1Qbb):** per-priority **PAUSE** frames — "stop sending priority X, my buffer is filling." A RoCE deployment may use PFC with ECN, use ECN without PFC, or apply PFC only to selected priorities. PFC is coarse and can spread congestion or participate in dependency cycles if the fabric is misconfigured.

### Congestion control

Datacenter congestion control is best understood as **three nested control loops running at three different timescales** — fastest-and-dumbest to slowest-and-smartest. This three-timescale insight is the load-bearing idea of the whole chapter, so make it explicit before anything else:

- **PFC — sub-microsecond, per-priority, hop-local.** The blunt backstop. Acts in roughly one link's worth of latency, before any smarter loop can react.
- **ECN — one RTT (round-trip time), per-flow, end-to-end.** The switch marks; the receiver reflects; the sender eventually hears about it a full round-trip later.
- **DCQCN — the endpoint rate loop.** The sending NIC cuts its rate on feedback and recovers gradually.

The pieces:

- **ECN (Explicit Congestion Notification):** a switch marks a bit — the **CE** (Congestion Experienced) codepoint — in packets when its queue crosses a threshold, _instead of_ dropping them. The threshold is a ramp: marking starts at **K_min** and rises (probabilistically) to certainty at **K_max**.
- **DCQCN (Data Center Quantized Congestion Notification):** the RoCE algorithm. The receiver bounces marks back as **CNP** (Congestion Notification Packet) packets; the sender cuts rate on a mark and recovers gradually otherwise. The loop is a **round-trip**, so its reaction time is bounded by RTT → if congestion builds faster than the loop reacts, PFC kicks in as the blunt backstop. See [[Diagrams & Visual Maps]] #7.

The diagram below is the mental model to carry out of this note — three loops, three timescales, and the microburst that beats all of them to the buffer:

```mermaid
graph TB
  subgraph PFC["Loop 1 — PFC · sub-microsecond · per-priority · hop-local"]
    A["Ingress buffer for priority X<br/>crosses its threshold"] --> B["PAUSE sent UPSTREAM →<br/>previous hop halts ALL of priority X"]
  end
  subgraph ECN["Loop 2 — ECN · one RTT · per-flow · end-to-end"]
    C["Egress queue crosses K_min<br/>(probabilistic ramp to K_max)"] --> D["Switch marks the CE codepoint<br/>on passing packets"]
    D --> E["Receiver reflects the mark as a<br/>CNP packet back to the sender"]
  end
  subgraph DCQCN["Loop 3 — DCQCN · endpoint rate control"]
    F["Sender cuts rate on a CNP,<br/>recovers gradually otherwise"]
  end
  E --> F
  F -. "congestion still building<br/>faster than one RTT?" .-> A
  I["INCAST: N senders fire within µs —<br/>overruns the buffer BEFORE the first CNP returns"] --> A
```

The arrow that matters most is the dashed one from the incast box: because the ECN/DCQCN loop is bounded by a round-trip, it is structurally blind to anything faster than an RTT. A microburst overruns the buffer before the first CNP gets home — so PFC (Loop 1) has to catch what the smart loops can't.

### Pathologies (name them fast)

- **Incast:** N senders → 1 receiver at once → receiver's queue overflows.
- **Head-of-line (HOL) blocking:** one blocked flow stalls unrelated flows queued behind it.
- **PFC pause storm:** PAUSE propagates hop-by-hop upstream, freezing a wide region.
- **PFC deadlock:** a _cycle_ of PAUSE dependencies → permanent stall (see [[Diagrams & Visual Maps]] #8).
- **Congestion spreading:** backpressure pushes the hotspot outward onto innocent links.

### Routing

- **ECMP (Equal-Cost Multi-Path):** hash each flow (5-tuple) to one of several equal-cost uplinks. Per-_flow_, so a flow stays on one path (in-order) but hashing is dumb.
- **Flow collision:** two **elephant flows** (large, long-lived, high-bandwidth flows — the opposite of short "mouse" flows) hash to the same uplink → it saturates while peers idle.
- **Adaptive routing:** switch moves flows/packets off congested links dynamically. Fixes collisions but can create **out-of-order** delivery → needs reassembly and can push congestion upstream.
- **Packet spraying:** spread one flow's packets across multiple paths to improve utilization. This creates reordering, so a fabric that supports spraying also needs compatible endpoint or transport handling; do not assume every Ethernet or RDMA deployment supports it.

### Collectives

- **AllReduce:** every rank ends with the reduction (sum) of all ranks' tensors — the gradient-sync op run _every training step_.
- **Ring:** each rank sends to its neighbor in 2(N−1) steps; **bandwidth-optimal**, latency grows with N.
- **Tree:** log(N) hops; **latency-optimal** for small messages.
- **Double-binary-tree:** NCCL's default at scale — _two_ complementary binary trees so a rank that's an interior node in one tree is a leaf in the other. Recovers near-full bandwidth _while keeping_ the tree's log(N) latency. The "why not both" answer, expanded in the NCCL deep dive.
- **SHARP:** supported collective reductions can be aggregated in the network along a managed tree. This can reduce endpoint work and traffic relative to a host-only algorithm, but the exact saving depends on topology, collective, data type, and implementation.

The three ways to lay an AllReduce over the fabric — and why the ring is hostage to its slowest link:

```mermaid
graph TB
  Q["AllReduce — every rank ends with<br/>the sum of all ranks' tensors"]
  Q --> R["RING · 2(N−1) steps"]
  Q --> T["TREE · ~log(N) hops"]
  Q --> W["DOUBLE BINARY TREE ·<br/>two complementary trees"]
  R --> R2["Bandwidth-optimal — every link busy,<br/>BUT gated by the SLOWEST link;<br/>latency grows linearly with N"]
  T --> T2["Latency-optimal for small messages,<br/>BUT links unevenly loaded;<br/>lower peak bandwidth"]
  W --> W2["Best of both — each link carries<br/>~half the traffic each way →<br/>near-full bandwidth WITH log(N) latency"]
```

**Where a collective actually runs — two tiers, not one.** The single most important implementation fact for this job: a collective is **hierarchical**, because the interconnect is. NCCL reduces _intra-node over NVLink first_, sends only the already-reduced partials _across the slow scale-out RDMA fabric_, then redistributes locally over NVLink — so the expensive tier moves as few bytes as possible. The catch: because the collective barriers on the slowest rank, one GPU wired to the wrong NIC taxes _every_ rank.

```mermaid
graph LR
  subgraph NA["Node A · 8 GPUs"]
    A1["reduce-scatter over<br/>NVLink / NVSwitch<br/>(sub-µs, 100s of GB/s)"]
  end
  subgraph FAB["Scale-out fabric"]
    X["only the ALREADY-REDUCED partials<br/>cross IB / RoCE via GPUDirect RDMA"]
  end
  subgraph NB["Node B · 8 GPUs"]
    B1["redistribute (all-gather half)<br/>back out over NVLink"]
  end
  A1 --> X --> B1
  M["ONE GPU→NIC mismap<br/>(wrong NIC / extra PCIe / NUMA hop)<br/>→ that rank rides a slow path<br/>→ barrier waits → EVERY rank is taxed"] -.-> X
```

### Performance regimes

- **Small-message:** limited by **message rate / latency** (how many ops/sec the NIC engine and RTT allow). Stresses the NIC's op pipeline.
- **Large-message:** limited by **bandwidth** (link + PCIe). Stresses the data path.
- **Crossover:** where per-message overhead stops dominating and raw bytes take over (tens of KB range, hardware-dependent). Knowing which regime you're in tells you which bottleneck to chase.

### Line rate vs goodput

Goodput is lower than the advertised link rate because framing, protocol headers, FEC/encoding, inter-packet gaps, message size, queueing, and the host/PCIe path all matter. There is no universal "healthy percentage": compare like-for-like message sizes, directions, transports, PCIe topology, and tool settings against a known-good baseline.

### Tail latency & stragglers

Synchronous training has a **barrier** every step: the step ends when the _slowest_ rank finishes. So the job runs at the speed of its worst link/GPU — one degraded link imposes its latency on all N ranks. p99, not mean, is the number that matters. See [[Diagrams & Visual Maps]] #6.

## Answer for yourself (talking points)

> [!question] Why does one degraded link ruin a whole synchronous job? Math for 1000-GPU allreduce.
> Every step has a barrier: `step_time = max over ranks(finish_time)`. In a ring allreduce, data flows through _every_ link in sequence, so the ring's throughput = throughput of its **slowest link**. If 999 links run at 400G and one at 200G, the whole ring is gated near 200G — a ~2× slowdown on the communication phase for _all 1000 GPUs_, every step, for the entire run. The slow link's cost is multiplied by N ranks × millions of steps. That's why "20% slower" is worth a diagnostics team.

> [!question] What is PFC deadlock? Why is lossless Ethernet exposed and IB less so?
> PFC deadlock = a **cycle** of buffer/PAUSE dependencies: A waits on B, B on C, … back to A, so no queue can drain. PFC makes this risk visible on Ethernet because it propagates backpressure per priority. InfiniBand also requires deadlock-safe routing and virtual-lane configuration; credit flow control prevents overrun, not every possible dependency-cycle mistake. Mitigations include acyclic routing, careful priority/buffer mapping, and watchdog/recovery policy.

> [!question] Two elephants hash to the same uplink under ECMP. What happens? How does adaptive routing fix it, and what new problem upstream?
> Both flows share one uplink → it saturates to ~50% each while parallel uplinks sit idle → throughput collapse + queue buildup → possible ECN/PFC. **Adaptive routing** detects the hot link and moves one flow (or sprays packets) to an idle path → restores balance. **New problem:** rerouting can push those bytes onto a link that's already busy _upstream_ (moving the hotspot, "congestion spreading"), and packet-level spraying introduces **out-of-order** delivery that the receiver NIC must reassemble.

> [!question] `ib_write_bw` at 2 bytes vs 1 MB — what limits each?
> **2 bytes:** message-rate/latency bound — you're measuring how many tiny ops/sec the NIC's op pipeline + doorbell + completion path can sustain; bandwidth is irrelevant. This stresses the NIC's **message-rate engine**. **1 MB:** bandwidth bound — limited by link rate and, often, **PCIe**; the op count is trivial. Same tool, two entirely different subsystems under test. Interviewers love this because it proves you know the regimes.

> [!question] What can SHARP change relative to a host-only all-reduce?
> SHARP can aggregate supported reductions in the fabric, reducing repeated endpoint processing and traffic on parts of the collective tree. A ring all-reduce has a useful analytical traffic model, but it is unsafe to claim a universal "half the bytes" improvement: the result depends on the chosen NCCL algorithm, topology, message size, SHARP generation, and offloaded operation. Validate it with the actual topology and counters.

> [!question] A benchmark is below line rate. Is that automatically a fault?
> No. First establish what the tool calls bandwidth and whether it counts one or both directions. Then account for framing/protocol overhead, FEC/encoding, MTU, message size, PCIe width/generation, NUMA placement, and congestion. Compare against a known-good peer with identical settings; a percentage without that context is not a diagnosis.

> [!question] Design a test that reliably & reproducibly creates congestion. Why is that hard? What makes it flaky?
> Build a controlled **incast**: many senders → one receiver, all RDMA WRITE, synchronized start, message size chosen to overrun the receiver's/switch's buffer, pinned to fixed ports/paths to defeat ECMP randomness. **Hard because** congestion is emergent and timing-sensitive: ECMP hashing, adaptive routing, DCQCN's rate adaptation, and background traffic all vary run-to-run. **Flaky sources:** non-deterministic path selection, warm-up/registration-cache effects, clock skew on "synchronized" start, and the congestion-control loop damping the very thing you're trying to trigger. Fix with: fixed routing, disabled/known CC settings for the test, pre-registered buffers, a barrier before the burst, and many iterations reporting the distribution not a single number.

> [!question] Detect a slow link from telemetry alone (no complaint). What fires first?
> Watch **per-link counters** for the leading indicators: rising **pre-FEC BER / symbol errors** (fires before performance visibly drops), then **FEC-corrected counts** climbing, PFC pause duration/RX-pause spikes, ECN mark rate, and per-port utilization asymmetry (one link doing less than its ring peers). Cross-check against a **baseline**. The _first_ signal is usually pre-FEC BER creeping up while post-FEC still reads clean — the link is dying but not yet losing data (see [[C4 - Physical Layer and Sideband]]).

## Related

[[C2 - Data Movement and RDMA]] · [[C4 - Physical Layer and Sideband]] · [[C7 - The Actual Toolchain]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]

> [!note]- Deep dive — Congestion control & adaptive routing internals _(opt-in; the counter-to-symptom table lives here)_
> You already run backpressure and load-balancing in an agent/service loop: a downstream 429 → back off with jitter; a rate-limiter sheds load before the queue explodes. **ECN** is the switch's 429 — a mark, not a drop; **DCQCN** is your exponential backoff-and-recover; **PFC** is the blunt "stop everything on this lane" fallback when backoff reacts too slowly. Adaptive routing and packet spraying are L4 load-balancing: instead of pinning a flow to one hot uplink (**ECMP** hashing to a single replica), spread it across every path — at the cost of reordering the receiver must reassemble.
>
> The [[C3 - Fabric Behavior Under Load#Learn it|section above]] named these mechanisms. This one is about the _control loop_ between them — the timescales, the reasons each one misbehaves, and the counter each pathology leaves behind. In an interview, the shallow answer is "PFC pauses, ECN marks, DCQCN backs off." The senior answer is _why the three fight each other_ and _what you'd graph to prove which one broke_.
>
> ### The three-layer control loop (and its timescales)
>
> Think of congestion response as three nested loops, fastest-and-dumbest to slowest-and-smartest:
>
> - **PFC (802.1Qbb)** — sub-microsecond, per-**priority**, hop-local, _lossless-preserving but brainless_. A switch's ingress buffer for priority X crosses a threshold → it fires a **PAUSE** (really a quantized XOFF) _upstream_ to the previous hop. That hop stops sending priority X entirely — not just the flow that caused it. Reaction time is one link's worth of latency, which is why it's the backstop: it acts before anything else can.
> - **ECN (Explicit Congestion Notification)** — one RTT, per-**flow**, end-to-end signal. The switch sets **CE** (Congestion Experienced) codepoints in the IP header of _passing_ packets once its egress queue crosses **K_min** (with a probabilistic ramp up to **K_max**). The mark rides forward to the receiver; the receiver reflects it as a **CNP** (Congestion Notification Packet) back to the sender.
> - **DCQCN (Data Center Quantized Congestion Notification)** — the endpoint rate-control loop. It couples ECN feedback to a sender rate using configured decrease and recovery behavior; exact parameters and marking rules are platform/profile specific.
>
> > [!tip] In profiles that use PFC as a safety net, sustained pause duration or pauses spreading away from a hotspot deserve investigation; they are not, by themselves, proof that DCQCN "failed." Interpret PFC together with ECN/CNP rate, queue occupancy, offered load, and the deployment's QoS design. Some supported RoCE designs deliberately operate without PFC.
>
> ### DCQCN / ECN tuning — the knobs that bite
>
> The reason DCQCN is a _tuning_ problem (and a perennial source of "the fabric is slow" tickets) is that the marking thresholds are a tension:
>
> - **K_min too high** → the queue is already deep before marks start → latency balloons and you're one burst away from hitting PFC anyway. Marks arrive "too late."
> - **K_min too low** → you mark on tiny transient queues that would have drained on their own → DCQCN backs flows off needlessly → you leave bandwidth on the table (under-utilization) and get a jittery sawtooth.
> - **Rate-decrease too aggressive** → throughput collapses on a single mark; **too gentle** → the queue overshoots into PFC.
> - **CNP generation interval** on the receiver sets the _gain_ of the loop — too sparse and the sender is flying blind between corrections.
>
> > [!warning] Because the DCQCN loop is bounded by **RTT**, it is structurally blind to anything faster than a round trip. A microburst — an **incast** where N senders all fire in the same few microseconds — overruns the buffer _before the first CNP even gets back_. That's the regime PFC exists for, and exactly why incast is the hardest congestion mode to control with ECN alone.
>
> ### PFC pathologies — the price of losslessness
>
> PFC keeps the fabric lossless, but a PAUSE is a coarse hammer, and three failure modes follow directly:
>
> - **Head-of-line (HOL) blocking.** PAUSE stops an entire _priority_ on a link, not a flow. Every innocent flow sharing that priority-lane is frozen behind the one flow that filled the buffer. This is the same HOL phenomenon that shows up at the [[C2 - Data Movement and RDMA|transport/queue-pair layer]], now at the switch-port granularity.
> - **PFC pause storm (congestion spreading).** Because PAUSE propagates _upstream_ hop-by-hop, a single hot egress port can push PAUSEs backward: switch B pauses A, A's buffers fill so A pauses its senders… The freeze radius expands outward across the fabric, and the hotspot lands on links that had nothing to do with the original congestion.
> - **PFC deadlock.** The catastrophic one: a _cyclic_ buffer dependency (A waits on B waits on C waits back on A) → a PAUSE cycle that never drains → permanent stall. It needs a routing loop in the _buffer-dependency_ graph, which adaptive routing and certain topologies can create even when the physical topology is loop-free. Mitigations: deadlock-free routing (up/down, edge-disjoint), careful priority-to-buffer mapping, and a **PFC watchdog** that force-drains a port paused too long (trading a little loss to break the deadlock).
>
> > [!warning] InfiniBand and RoCE use different flow-control and congestion mechanisms, but neither should be described as automatically immune to every deadlock. InfiniBand's credit model plus deadlock-safe routing/VL configuration is a strong integrated design; a bad dependency graph can still halt progress. PFC-based Ethernet requires equally deliberate routing, buffer, priority, and recovery design. UEC and Spectrum-X address broader AI-Ethernet behavior than this one issue alone.
>
> ### Adaptive routing vs static ECMP, and the reordering tax
>
> Static **ECMP** hashes the 5-tuple to a fixed uplink: one flow, one path, in-order — but the hash is oblivious to _load_. Two **elephant flows** that hash to the same uplink both throttle to ~50% while parallel uplinks idle → a self-inflicted hotspot that then triggers ECN/PFC. Adaptive routing breaks the pinning:
>
> - **Flowlet-based adaptive routing** — reroute at _gaps_ in a flow (a **flowlet** boundary is an idle interval long enough that reordering is impossible), the conservative middle ground: rebalances load with minimal reordering.
> - **Per-packet spraying** — the aggressive extreme: every packet of a flow can take a different path, so all uplinks fill evenly (max utilization), but packets arrive **out of order** at scale. This is the UEC/Spectrum-X headline mechanism — "classic Ethernet pins a flow to one path; spraying sends packets down all paths and reorders at the destination," the small idea that changes cluster economics.
>
> The cost of spraying is **reassembly**: the receiver NIC must buffer out-of-order packets and restore sequence before delivering to the RDMA transport (which assumes in-order for its own semantics). On **ConnectX / BlueField** this reassembly is offloaded to hardware — otherwise the reordering tax would land on the CPU and eat the very throughput spraying gained. Two second-order costs to name:
>
> - **Reorder buffer pressure** — the **reorder buffer** is where the receiving NIC holds out-of-order packets until it can restore sequence. Deeper/more-skewed path-latency spread → bigger reassembly window → more NIC memory and more head-of-line delay _inside_ the reorder buffer (a poorly spread set of paths can make spraying slower, not faster).
> - **Congestion displacement** — moving a flow off a hot link can dump it onto a link that's already busy _upstream_; adaptive routing that only looks one hop ahead can play whack-a-mole with the hotspot. This is why adaptive routing wants fabric-wide load telemetry (the Spectrum-X "the fabric knows what the GPUs are doing" co-design argument in [[B4 - The Competitive and Protocol War]]).
>
> ### What a diagnostics engineer actually reads
>
> The whole loop is observable in per-port/per-priority counters, and each pathology has a signature. This is the job-relevant payoff — mapping a symptom to the counter that fires. (**ToR** below = top-of-rack, the leaf switch a GPU/NIC plugs into.)
>
> | Symptom               | Leading counter(s)                                                                    | Reading                                                                                                             |
> | --------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
> | Healthy CC working    | Non-zero **ECN-marked** count, near-zero PFC                                          | DCQCN is absorbing load at the right layer                                                                          |
> | PFC safety net active | Rising **PFC pause frames TX/RX** + **pause duration (µs)** per priority              | Correlate with ECN, queues, load, and QoS policy; sustained/spreading pauses can indicate a hotspot or tuning issue |
> | HOL blocking / storm  | PFC **RX-pause** climbing on ports _not_ near the real hotspot                        | Backpressure spreading upstream onto innocent links                                                                 |
> | Incast                | Bursty ECN marks + PFC on the _victim's_ ToR egress, synchronized in time             | N→1 microburst overran buffer before CNPs returned                                                                  |
> | ECMP collision        | Per-uplink **utilization asymmetry** (one uplink ~saturated, peers idle), no BER rise | Hash collision, not a physical fault — adaptive routing should fix                                                  |
> | Reorder tax           | NIC **out-of-order / reassembly** counters, reorder-buffer occupancy                  | Spraying path-skew too wide; check path latency spread                                                              |
> | Deadlock (worst)      | PFC **watchdog trips** / a port stuck paused with zero drain                          | Cyclic PAUSE dependency — routing config bug                                                                        |
>
> > [!tip] Counters are evidence, not verdicts. ECN marks show that a queue crossed a marking threshold; PFC shows that a priority was paused; uplink asymmetry may come from hashing, offered load, failure, or policy. Correlate counters in time with queue depth, workload phase, traffic matrix, and physical-layer health before assigning cause.
>
> ### Answer for yourself (congestion internals)
>
> > [!question] Your telemetry shows heavy PFC pause activity but very few ECN marks. Is that good or bad, and what does it tell you about DCQCN?
> > Bad. It's inverted from what you want. Healthy operation keeps congestion at the **ECN/DCQCN** layer (per-flow, surgical), with PFC rare. Heavy PFC + sparse ECN means marks either aren't being generated early enough (**K_min** too high) or DCQCN isn't reacting in time (loop gain / RTT too slow), so congestion keeps falling through to the blunt per-priority backstop — bringing HOL blocking and storm/deadlock risk with it. The fix is DCQCN/ECN threshold tuning, not more PFC headroom.
>
> > [!question] Why does per-packet spraying, which maximizes link utilization, sometimes _lower_ effective throughput? What limits it, and what hardware makes it viable?
> > Because spraying's benefit (even fill of all uplinks) comes with a reordering tax: packets arrive out of order and the receiver must reassemble before the RDMA transport, which assumes in-order, can consume them. If the sprayed paths have a wide latency spread, the **reorder buffer** grows, occupancy-induced head-of-line delay rises inside the reassembly window, and NIC memory pressure climbs — you can net _lose_ what you gained. It's viable only because **ConnectX/BlueField** does the reassembly in hardware; on the CPU the tax would eat the win. Tight, balanced path-latency spread is what keeps spraying a net positive.
>
> > [!question] Contrast why PFC deadlock is a real risk on lossless RoCE Ethernet but effectively designed out on InfiniBand.
> > RoCE can be engineered with PFC, ECN, both, or—under supported designs—ECN without PFC. PFC can participate in cyclic buffer dependencies, so routing, QoS, buffers, and watchdog policy matter. InfiniBand integrates credit flow control with subnet routing and virtual lanes, but still relies on a correct deadlock-safe configuration. UEC and Spectrum-X address a wider set of Ethernet transport, telemetry, load-balancing, and congestion goals (see [[B4 - The Competitive and Protocol War]]).

> [!note]- Deep dive — NCCL collectives and where they stall _(opt-in; the stall-signature table lives here)_
> An **NCCL** collective is your agent's tool-call fan-out/gather in silicon: every rank contributes a partial and everyone leaves with the merged result — **all-gather** is your gather, **all-reduce** is gather-then-merge-then-broadcast, **reduce-scatter** is the map-side combine. The step can't advance until the slowest rank returns — exactly like awaiting `Promise.all` where one lagging call gates the batch — which is why the collective is hostage to the straggler rank the way a monorepo build farm is hostage to its slowest CI job.
>
> The [[C3 - Fabric Behavior Under Load#Collectives|Learn-it section]] named all-reduce, ring, tree, and SHARP; the [[C3 - Fabric Behavior Under Load#Congestion control|congestion section]] covered what the _fabric_ does when a collective's traffic overruns a buffer. This one is one layer up: what **NCCL** (**NVIDIA Collective Communications Library**) actually does above the wire — how it picks an algorithm, how it lays a collective across the two-tier interconnect, and the specific places a collective _stalls_ even when every link is physically clean. The interview trap here is treating NCCL as a black box that "does all-reduce." The senior answer is that NCCL is a _routing and scheduling_ layer with its own failure modes, most of which look like a fabric problem until you read the right counter.
>
> ### The collective zoo (and how the primitives compose)
>
> Every collective is built from two atoms — a **reduce** (combine partials with an op: sum, max, …) and a **copy** (move bytes) — arranged on a communication pattern:
>
> - **all-reduce** = **reduce-scatter** then **all-gather**. This is the gradient-sync op run every training step, and the decomposition matters: NCCL almost never does a naive "everyone sends to a root and the root broadcasts back" (that root is an instant [[C3 - Fabric Behavior Under Load#Pathologies (name them fast)|incast]] victim). It splits the tensor into chunks, reduces different chunks on different ranks in parallel, then gathers — so no single link carries the whole payload.
> - **all-gather** = every rank ends holding every rank's shard (concatenation, no arithmetic). The gather half of all-reduce.
> - **reduce-scatter** = every rank ends holding the reduction of _one_ shard (the map-side combine). The scatter half.
> - **broadcast / reduce** = the one-to-all and all-to-one degenerate cases (a real root, used for e.g. weight init or loss aggregation).
> - **all-to-all** = the transpose pattern (each rank sends a distinct slice to every other rank) — the one **MoE** (Mixture-of-Experts, where each token is routed to a subset of expert sub-networks) routing leans on, and the nastiest for the fabric because it's a full N×N mesh of flows at once, maximally [[C3 - Fabric Behavior Under Load#Routing|ECMP-collision]]-prone.
>
> > [!tip] A common all-reduce decomposition is reduce-scatter plus all-gather, with roughly `2 × (N−1)/N` tensor bytes sent per rank for a bandwidth-optimal ring. SHARP can offload supported reduction work, but its benefit must be measured for the actual algorithm and topology; see the [[C3 - Fabric Behavior Under Load#Answer for yourself (talking points)|SHARP talking point above]].
>
> ### Ring vs tree vs double-binary-tree — and when each wins
>
> NCCL keeps multiple algorithms and _picks per call_ based on message size, rank count, and the topology it discovered at init (the ring-vs-tree-vs-double-binary-tree diagram is in the [[C3 - Fabric Behavior Under Load#Collectives|Learn-it section above]]):
>
> - **Ring.** Ranks form a logical loop; each sends to its neighbor in `2(N−1)` steps. **Bandwidth-optimal** — at steady state every link is busy carrying a chunk — but latency grows **linearly** with N, and (the diagnostics-critical part) the ring is only as fast as its **slowest link**, because data flows through every link in sequence. Wins for **large** messages where you want to saturate every link.
> - **Tree** (binary/binomial). Data climbs a tree in `~log(N)` hops. **Latency-optimal** for **small** messages — the reduction fans in logarithmically instead of walking a long ring — but leaf/interior links are unevenly loaded and peak bandwidth is lower. Wins for **small** payloads and **large** N where a ring's linear latency term dominates.
> - **Double-binary-tree.** NCCL's default at scale: build _two_ complementary binary trees so that a rank that's an interior node in one tree is a leaf in the other. Result: **every link carries roughly half the traffic in each direction**, recovering near-full bandwidth _while keeping_ the tree's `log(N)` latency. It's the "why not both" answer — log-depth latency with ring-like link utilization — and it's why large-cluster all-reduce scales far better than a naive ring would suggest.
>
> > [!note] The crossover between ring and tree is exactly the [[C3 - Fabric Behavior Under Load#Performance regimes|small-message vs large-message regime]] boundary from the Learn-it section, now expressed as an _algorithm-selection_ decision instead of a hardware-bottleneck one. **NCCL_ALGO** (the environment variable that pins the algorithm) and the tuning model NCCL builds at init are what land you on one side or the other; a mis-set env var or a bad topology probe can pin you to the wrong algorithm and _look_ like a slow fabric.
>
> ### Mapping a collective onto two tiers: NVLink then the scale-out fabric
>
> The single most important NCCL implementation fact for this job: a collective is **hierarchical**, because the interconnect is. It runs the collective _intra-node over NVLink first_, then _inter-node over the scale-out fabric_, then redistributes locally — so the slow tier moves as few bytes as possible. (The two-tier hierarchy is drawn in the [[C3 - Fabric Behavior Under Load#Collectives|Learn-it section above]].)
>
> - **Intra-node (scale-up, `<1m`).** The 8 GPUs in a node reduce over **NVLink**/**NVSwitch** — hundreds of GB/s, sub-µs, memory-semantic. NCCL does a local reduce-scatter here so each GPU holds a partial.
> - **Inter-node (scale-out, `~100m`).** Only the _already-reduced_ partials cross the [[C2 - Data Movement and RDMA|RDMA]] fabric — **InfiniBand** or **RoCE/Spectrum-X**. This is where **GPUDirect RDMA** matters: the NIC DMAs straight out of GPU memory (no bounce through host DRAM, no CPU copy — the mechanics live in [[C2 - Data Movement and RDMA]]). Rank-to-NIC affinity is topology-sensitive: on a [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|rail-optimized fabric]], GPU _i_ in every node talks to GPU _i_ elsewhere over a dedicated **rail**, so the inter-node ring rides parallel non-colliding paths instead of contending through one uplink.
> - **Redistribute (scale-up again).** The inter-node result fans back out over NVLink to every local GPU (the all-gather half).
>
> > [!warning] This hierarchy is why a **single misplaced GPU→NIC mapping poisons the whole collective.** If NCCL's topology probe picks the wrong NIC for a GPU — say it crosses a NUMA boundary or traverses an extra **PCIe** switch — that rank's contribution rides a longer, slower path, and because the collective barriers on the slowest rank, _every_ GPU in the job waits for it. It presents as "the cluster is 15% slow," not as an error. **NCCL_TOPO** (the `NCCL_TOPO_*` env vars and the printed topology graph at init) is where you catch it. Cross-link the rail argument in [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]]: rail-optimized topology exists precisely so this mapping is _regular_ and collectives don't collide.
>
> ### Bucketing, chunking, and overlap with compute
>
> NCCL doesn't send a gradient tensor as one monolith. Two mechanisms hide latency and keep links full:
>
> - **Chunking / pipelining.** A large tensor is sliced into chunks that stream through the ring/tree back-to-back, so a rank is _receiving_ chunk _k+1_ while _reducing_ chunk _k_ while _sending_ chunk _k−1_. This is what makes the ring bandwidth-optimal in practice — steady-state, every link is always carrying a chunk. Chunk size is a tuning knob: too small and per-chunk overhead + message-rate limits dominate ([[C3 - Fabric Behavior Under Load#Performance regimes|small-message regime]]); too large and you lose pipelining and startup latency shows.
> - **Bucketing + compute/comm overlap.** The training framework groups gradients into **buckets** and launches an all-reduce on a bucket _as soon as its layer's backward pass finishes_ — so communication of the last layers overlaps with backward compute of the earlier ones. Done well, the collective is nearly _free_ (hidden under compute). Done badly — buckets too small, or a dependency that serializes comm behind compute — the all-reduce falls off the critical path's shadow and becomes visible wall-clock. This is the seam [[D2 - CUDA to Fabric - A Training Step on the Wire]] walks step by step: the same CUDA stream/event machinery that overlaps kernels is what schedules the NCCL kernel against the copy engines.
>
> > [!note] NCCL collectives run as **CUDA kernels on the GPU's SMs** (Streaming Multiprocessors) — or via dedicated copy engines — not as host-side sends. That's why a collective competes with compute for **SM occupancy** (the fraction of a Streaming Multiprocessor's warp slots kept active), and why "communication" and "computation" aren't cleanly separable resources — a point that surprises people coming from CPU/MPI-land.
>
> ### Where it actually stalls — the diagnostics map
>
> The payoff. Each stall has a signature a diagnostics engineer can read, and most of them are _not_ a link-down event:
>
> | Stall point                            | What's happening                                                                                                                                             | What you'd observe                                                                                                                                                                |
> | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
> | **Straggler rank**                     | One GPU/link finishes late; the barrier waits for it                                                                                                         | Collective wall-time = slowest rank; **p99 rank latency ≫ median**, one rank consistently last across steps. The [[C3 - Fabric Behavior Under Load#Tail latency & stragglers      | tail-latency]] story, now attributable to a specific rank                                                                          |
> | **Registration miss (cold buffer)**    | Send/recv buffer not pinned/registered with the NIC → NCCL falls back to a copy through a staging buffer, or pays a first-touch registration on the hot path | First-iteration or first-touch latency spike; throughput climbs after warm-up as the **registration cache** fills. Ties to memory-registration in [[C2 - Data Movement and RDMA]] |
> | **PCIe ceiling**                       | GPU↔NIC (or GPU↔GPU without NVLink) traffic crosses a **PCIe** link narrower than the NIC's line rate                                                      | Inter-node bandwidth caps below a like-for-like baseline _with no BER rise and no ECN/PFC_; topology shows a narrower PCIe link, switch, or NUMA hop                              |
> | **One degraded link poisons the ring** | A single marginal link (rising pre-FEC BER, retrans) sits _in the ring path_; ring throughput = its throughput                                               | Whole-job slowdown traceable to one port's error counters while every other link reads clean — the [[C4 - Physical Layer and Sideband                                             | physical-layer]] signature, amplified N× by the collective                                                                         |
> | **Topology/NIC mismap**                | NCCL bound a rank to the wrong NIC / crossed NUMA                                                                                                            | Asymmetric per-rank timing; init topology dump shows the odd path; fixes with affinity env vars, no hardware touched                                                              |
> | **all-to-all / MoE incast**            | Full N×N flow mesh collides under [[C3 - Fabric Behavior Under Load#Routing                                                                                  | ECMP]]                                                                                                                                                                            | Bursty ECN/PFC at the ToR during the collective; per-uplink utilization asymmetry; adaptive routing / spraying is the intended fix |
> | **SHARP unavailable / fell back**      | In-network reduction expected but NCCL reverted to ring/tree (SHARP tree not built, wrong QoS, or feature off)                                               | 2× the [[C3 - Fabric Behavior Under Load#Answer for yourself (talking points)                                                                                                     | expected on-wire bytes]] for all-reduce and worse latency scaling; SHARP counters flat when they should be active                  |
>
> > [!tip] The discipline mirrors the congestion table above: **separate a NCCL/scheduling problem from a fabric problem.** A collective that's slow _with clean link counters and no ECN/PFC_ is a NCCL-layer issue — registration miss, PCIe ceiling, topology mismap, or algorithm mis-selection — not a congestion or physical fault. Reach for the NCCL init topology dump and `NCCL_DEBUG=INFO` **before** you blame the wire. And remember the amplifier: because of the barrier, _any_ single-rank problem is multiplied by N ranks × millions of steps — the same reason [[C3 - Fabric Behavior Under Load#Tail latency & stragglers|one degraded link ruins a synchronous job]].
>
> ### Answer for yourself (collectives)
>
> > [!question] A 1024-GPU all-reduce is running at 70% of your microbenchmark bandwidth, but every link shows clean pre-FEC BER and near-zero ECN/PFC. Where do you look, and why is it _not_ a congestion problem?
> > Clean physical + clean congestion counters rules out the wire — this is a NCCL/scheduling stall. Prime suspects: (1) a **PCIe ceiling** or **NIC mismap** on some ranks (topology probe crossed a NUMA/PCIe hop); (2) a **registration miss** if you're reading early iterations before the cache warms; (3) **wrong algorithm** (ring where a double-binary-tree would win, or SHARP silently fell back); (4) a **straggler rank** dragging the barrier. Read the NCCL init topology dump + `NCCL_DEBUG=INFO`, check per-rank timing for one consistently-late rank, and confirm SHARP is actually engaged. The senior move is _ruling out the fabric with counters first_, then treating it as a placement/scheduling bug.
>
> > [!question] Why does NCCL run a collective hierarchically (NVLink first, then the scale-out fabric), and what single misconfiguration breaks that?
> > Because the two tiers differ by ~an order of magnitude in bandwidth/latency: reduce **intra-node over NVLink** so only the _already-combined_ partials cross the slower [[C2 - Data Movement and RDMA|RDMA]] fabric — minimizing bytes on the expensive tier. The break: a **GPU→NIC affinity mismap** (wrong NIC, extra PCIe/NUMA hop). Because the collective barriers on the slowest rank, that one bad path taxes _every_ GPU, presenting as a diffuse "cluster is slow" rather than an error — which is exactly what [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|rail-optimized topology]] is designed to make regular and collision-free.
>
> > [!question] Explain all-reduce as reduce-scatter + all-gather to justify SHARP's benefit and why an all-to-all (MoE) is harder on the fabric.
> > All-reduce can decompose into **reduce-scatter** plus **all-gather**, while all-to-all produces a much denser traffic matrix and can stress path balance and destination queues. **SHARP** can offload supported reduction work into the fabric, but its actual traffic and latency benefit must be measured for the selected collective algorithm and topology. This is the traffic context that motivates adaptive routing and compatible spraying/reordering designs in [[D2 - CUDA to Fabric - A Training Step on the Wire|a real training step]].

## How this connects

C3 is the "under load" middle of the technical descent: it runs on the machinery C2 built, is shaped by the topology D1 wires, and hands its leading indicators down to C4 and its diagnostic discipline up to C7.

- **C3 ← C2.** C3 runs on C2's **RC** transport and registered memory; the RNR/retry completions you read at the queue-pair layer are the endpoint-side view of C3's flow control. Congestion and collectives only make sense once C2's verbs, QPs, and GPUDirect RDMA are in place.
- **C3 ← D1.** C3's incast and oversubscription pathologies are _pre-decided_ by the topology: D1's fat-tree shape and oversubscription ratio manufacture (or prevent) exactly the congestion this note describes, and rail-optimized wiring is what keeps the hierarchical collective collision-free.
- **C3 → C4.** The **pre-FEC BER** leading indicator that "fires first" here is C4's whole subject in full — the physical layer is where a "degraded link" becomes a measurable, predictive signal before goodput drops.
- **C3 → C7.** "Clean physical + clean congestion counters ⇒ NCCL/scheduling stall" is the decision tree [[C7 - The Actual Toolchain]] productizes (and [[C5 - Linux as the Debug Surface]] applies at the host): C3 supplies the symptoms, C7 supplies the tools that read the counter planes.

**Relation map**

- [[C2 - Data Movement and RDMA|C2]] → **C3** (transport & memory this note runs on)
- [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]] → **C3** (topology that pre-decides the pathologies)
- **C3** → [[C4 - Physical Layer and Sideband|C4]] (pre-FEC BER leading indicator handed down)
- **C3** → [[C7 - The Actual Toolchain|C7]] (symptom-to-counter tree, productized as tooling)

> [!question] Check yourself
> Cover the answers and see if you can produce each in a sentence or two:
> 1. Name the three congestion-control loops in timescale order, and say which one an incast microburst defeats and why.
> 2. What is the difference between **K_min** and **K_max**, and what goes wrong if K_min is set too high? Too low?
> 3. Why is a **ring** AllReduce gated by its slowest link, and how does a **double-binary-tree** get log(N) latency _without_ giving up bandwidth?
> 4. A collective is slow, but pre-FEC BER is clean and ECN/PFC are near zero. Is this a fabric problem? Where do you look next, and what do you read first?
> 5. Why does a single **GPU→NIC mismap** slow down _every_ rank in the job rather than just one?
> 6. Give the one-line reason "20% slower" on a training cluster is worth a dedicated diagnostics team.

## Primary sources

- [NVIDIA Cumulus Linux: RoCE](https://docs.nvidia.com/networking-ethernet-software/cumulus-linux/Layer-1-and-Switch-Ports/Quality-of-Service/RDMA-over-Converged-Ethernet-RoCE/)
- [NVIDIA RDMA Aware Networks Programming User Manual](https://docs.nvidia.com/rdma-aware-networks-programming-user-manual-1-7.pdf)
- [NVIDIA SHARP documentation](https://docs.nvidia.com/networking/display/sharpv320)
- [Ultra Ethernet Consortium specifications](https://ultraethernet.org/uec-1-0-spec)

---

**← Previous:** [[C2 - Data Movement and RDMA|C2]] · **Next:** [[C4 - Physical Layer and Sideband|C4]] →
