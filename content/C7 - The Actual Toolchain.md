---
title: "C7 · The Actual Toolchain"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-c7
  - interview-prep
budget: ~4h
priority: high-signal
---

# C7 · The Actual Toolchain

_Cuts across everything. Highest signal per hour in an interview. ~4h._ Part of [[00 - Networking Diagnostics MOC]]. This is where theory becomes "I've seen this."

> [!abstract] TL;DR
> This is the note where every earlier thread becomes **one job**: the concrete commands a diagnostics engineer types, and the mental map behind them. The tools split by **layer** — **MFT** (Mellanox Firmware Tools: `mst`, `mlxlink`, `mlxconfig`, `flint`/`mlxfwmanager`) for the device, InfiniBand fabric tools (`ibdiagnet`, `perfquery`, `ibstat`) for the wire, `perftest`/NCCL for the workload, and `ethtool`/sysfs for RoCE. Above the command list sits the real skill: knowing which of **four counter planes** owns the signal you're chasing (PMA/PM · PHY/FEC · RoCE/transport · DDM/optical), reading counters as **rates against a learned baseline** (not datasheet constants), and respecting the **leading-indicator hierarchy** so you catch a link *before* it flaps. The two diagrams below are the whole note in one glance; the collapsible deep dive is the layer that actually wins the role.

**Where you are:** Technical Track · 17 of 22 — **Prerequisites:** [[C3 - Fabric Behavior Under Load|C3]], [[C4 - Physical Layer and Sideband|C4]], [[C6 - Python as a Systems Language|C6]] — **Next:** [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]]

> [!question] Why you care (from your world → this world)
> At Taboola you never page on a single scraped value — you trend it against a learned baseline and fuse several signals into one SLO/health score, and you know the two ways a counter pipeline lies (two scrapers racing on one counter; a monotonic counter wrapping so `rate()` goes negative). **This note is that exact instinct, moved onto ConnectX / BlueField / Spectrum silicon.** The role (Diagnostics Tools & Performance) is: given "the cluster is slow," reach for the right tool in the right plane, read the counter as a rate-vs-baseline, and turn a vague fleet symptom into "reseat this one DAC on lane 3." Every tool below is a means to that end — and the observability discipline you already have is the part most candidates lack.

## The skim path

- **Tools cluster by layer, not by name.** Device (MFT) → fabric (IB tools) → workload (`perftest`/NCCL) → RoCE host (`ethtool`/sysfs). Learn the *layer* and the tool name follows.
- **`ibdiagnet` localizes, `mlxlink` diagnoses.** Breadth-then-depth: scan the whole fabric to find *which* link is bad, then drill one port to find *why*. That pairing is the single most important workflow in the note.
- **Four counter planes, one rule:** pick the plane that *owns* the signal (Diagram 1). PMA/PM = per-port truth · PHY/FEC = leading indicators · RoCE = congestion · DDM = optical decay.
- **Read counters as rates against the link's *own* baseline**, respect the **pre-FEC → link-down hierarchy**, and know the two counter-mechanics gotchas (clear-on-read, wraparound).
- **"The cluster is slow" is a decision tree** (Diagram 2), branching on counter signatures into congestion vs marginal link vs dying optic vs neighbor's port vs flap.
- **The differentiator you pitch:** a predictive per-link health monitor + AI-assisted triage — that's the [[C8 - Positioning|C8]] story, and it's what this whole note is secretly building toward.

## Learn it — the toolchain by layer

### MFT suite (Mellanox Firmware Tools — the vendor toolbox)

**MFT** (Mellanox Firmware Tools) is the low-level device toolbox; you start it with `mst` and it exposes the adapter's registers and firmware.

- **`mst`** (Mellanox Software Tools driver) — start the driver / enumerate devices, creates `/dev/mst/*` nodes. First command you run.
- **`mlxlink`** — the link-triage workhorse: physical state, speed/width, **BER** (Bit Error Rate, pre/post-**FEC**), effective BER, **eye/grade**, FEC mode, cable info, and physical **tuning**. Your go-to for a marginal link.
- **`mlxconfig`** — read/set persistent **firmware configuration** (port type IB/Eth, SR-IOV, etc.).
- **`mlxfwmanager` / `flint`** — query/burn **firmware** (`flint` is the lower-level firmware-image burn/query tool; `mlxfwmanager` is the friendlier fleet-oriented wrapper).
- **`mlxcables` / `mlxdump`** — cable/transceiver detail / raw **register dumps**.

### InfiniBand fabric tools

- **`ibdiagnet`** — full-**fabric** health scan: topology, per-link errors, credit loops, bad cables, SM (Subnet Manager) state. The "scan the whole cluster" tool.
- **`ibnetdiscover`** — enumerate topology (who connects to whom).
- **`ibstat` / `ibstatus`** — local HCA (Host Channel Adapter) port: state, **LID** (Local Identifier), rate, link layer.
- **`perfquery`** — read IB port **performance & error counters** directly from the port's PMA (see the counter planes below); `perfquery -R` *resets* the counters after reading (the clear-on-read trap lives here).
- **`opensm`** — the subnet manager itself.

### `perftest` (microbenchmarks)

`ib_write_bw`, `ib_write_lat`, `ib_read_lat`, `ib_send_bw`. Bandwidth vs latency, WRITE vs READ vs SEND. Learn to _read the output_: message size, iterations, MTU (Maximum Transmission Unit), and the BW/latency column that matters.

### GPU-side

- **`nvidia-smi`** — GPU status; **`nvidia-smi nvlink`** for NVLink counters/errors.
- **DCGM / `dcgmi`** — Data Center GPU Manager: fleet health/telemetry, the scaled view.
- **`nvbandwidth`** — measure GPU↔GPU / NVLink / PCIe bandwidth.

### DOCA

SDK for **BlueField**: DOCA services, and DPU (Data Processing Unit) management via **rshim** (host↔DPU channel) and out-of-band.

### Workload-level

**NCCL tests** (NVIDIA Collective Communications Library) — **`all_reduce_perf`** etc.: the _collective_ performance a customer actually feels. Reports bus bandwidth vs message size — the top-of-stack truth.

### Ethernet / RoCE side

**`ethtool`** (RoCE stats/DDM), **`ss`/`netstat`**, and **RoCE** (RDMA over Converged Ethernet) **counters** (PFC pause, ECN marks, out-of-sequence).

## The four counter planes — pick the plane that owns the signal

Before you reach for a tool, ask *which plane the signal lives in*. Every counter belongs to exactly one of four planes, and the plane tells you the tool. This map is the spine of the whole note — keep it in your head and the tool names fall out on their own.

<div style="overflow-x:auto;">

```mermaid
flowchart TB
    S["A signal to chase<br/>('the cluster is slow')"] --> Q{"Which plane<br/>owns it?"}
    Q -->|"per-port traffic<br/>& error counters"| P1["<b>PMA / PM plane</b><br/>PortXmitData · SymbolErrorCounter<br/>PortRcvRemotePhysicalErrors · VL15Dropped"]
    Q -->|"line quality<br/>/ FEC / eye"| P2["<b>PHY / FEC plane</b><br/>pre-FEC BER · eye grade · margin<br/>(leading indicators)"]
    Q -->|"congestion<br/>/ transport"| P3["<b>RoCE / transport plane</b><br/>PFC pause · ECN marks · out-of-seq"]
    Q -->|"optical<br/>module health"| P4["<b>DDM / optical plane</b><br/>Rx power · laser bias · temp"]
    P1 --> T1["<b>perfquery</b> (-R resets)<br/>PM sweep / UFM"]
    P2 --> T2["<b>mlxlink</b><br/>mlxdump · mlxcables"]
    P3 --> T3["<b>ethtool -S</b> / sysfs<br/>hw_counters"]
    P4 --> T4["<b>mlxcables</b> / ethtool -m"]
    T1 -.->|far-end fault| N["neighbor's port,<br/>not yours"]
```

</div>

**One-sentence mental model:** `perfquery`/PMA = per-port truth on demand · PM (Performance Manager)/UFM (Unified Fabric Manager) = the fabric-scale trended history · `mlxlink`/PHY = the pre-FEC leading indicators · `ethtool`/sysfs (`hw_counters`) = the RoCE congestion & DDM plane on the host/DPU. **Pick the plane that owns the signal, not the tool you remember first.**

## Turning "the cluster is slow" into a specific pathology

The map above tells you *where* to look; this decision tree tells you *what the signature means* and *which tool confirms it*. This is the diagnostic funnel that earns the role — branch on the counter signature, name the tool, land on a pathology.

<div style="overflow-x:auto;">

```mermaid
flowchart TB
    A["'The cluster is slow'<br/>lost ~3% throughput"] --> B{"Counter signature?"}
    B -->|"PFC pause fraction high<br/>+ ECN marks high,<br/>pre-FEC & FEC nominal"| C["<b>Congestion pathology</b><br/>incast / DCQCN mistuned / hot rail<br/>tool: ethtool -S · UFM<br/>→ fix = routing/QoS, not a cable<br/>see C3"]
    B -->|"pre-FEC BER rising on one lane<br/>+ eye margin shrinking,<br/>post-FEC still clean"| D["<b>Marginal link / cable</b><br/>tool: ibdiagnet to localize,<br/>then mlxlink to confirm<br/>→ reseat/replace one DAC<br/>see C4"]
    B -->|"Rx optical power drifting down<br/>or laser bias climbing,<br/>pre-FEC starting to rise"| E["<b>Dying optic</b><br/>caught before the<br/>uncorrectable cliff<br/>tool: mlxcables · ethtool -m"]
    B -->|"PortRcvRemotePhysicalErrors<br/>climbing, local symbol<br/>errors clean"| F["<b>Neighbor's port / far end</b><br/>point there, not at your HCA<br/>tool: perfquery + ibdiagnet<br/>(most credibility-building move)"]
    B -->|"LinkDownedCounter<br/>increments periodically"| G["<b>Intermittent flap</b><br/>correlate timestamps with<br/>module temp (DDM) or dmesg<br/>thermal vs signal-integrity fix"]
```

</div>

Each branch is the same move: **fuse the planes, respect the hierarchy, read the counters as rates-vs-baseline.** That's the tool you'd build (see the "ONE new tool" and "AI-assisted triage" talking points below) and the direct bridge from your observability story to this team's daily work.

## Answer for yourself (talking points)

> [!question] What does `mlxlink` report, and which fields matter for a marginal link?
> It reports physical link state, negotiated speed/width, **FEC mode**, **raw/pre-FEC BER**, **effective BER**, **post-FEC (uncorrectable) errors**, per-lane **eye/grade** and margin, cable/transceiver info, and physical-layer counters. For a _marginal_ link the fields that matter: **pre-FEC BER trend** (the real health signal), **effective BER**, **FEC-corrected vs uncorrectable** counts, **per-lane eye grades** (which lane is weak), and **link-down/flap counters**. Post-FEC "clean" with rising pre-FEC = dying link (see [[C4 - Physical Layer and Sideband]]).

> [!question] Read a real `ib_write_bw` output line by line. Which number matters?
> The header echoes the test setup: **transport/connection type**, **MTU** (e.g., 4096 B), **message size** (`#bytes`), **iterations** (`#iterations`), and result columns: **BW peak**, **BW average (MB/sec & Gb/sec)**, and **message rate (Mpps)**. The number that matters depends on regime: for a **large message** it's **BW average in Gb/s** (compare to line rate → the goodput %); for a **small message (2 B)** it's the **message rate (Mpps)**, because bandwidth is meaningless there and you're testing the NIC's op engine. Always check MTU and message size _before_ trusting the BW number.

> [!question] What does `ibdiagnet` find that `mlxlink` can't, and vice versa? Why both?
> **`ibdiagnet`** is **fabric-wide**: it discovers the whole topology, correlates per-link errors across every switch/HCA, finds credit loops, routing issues, SM problems, duplicated GUIDs, bad cables _anywhere_ — the systemic view. **`mlxlink`** is **single-link deep**: pre-FEC BER, per-lane eye, physical tuning on _one_ port — detail `ibdiagnet` doesn't drill into. You use `ibdiagnet` to _localize_ which link is bad across a cluster, then `mlxlink` to _diagnose why_ that link is bad. Breadth vs depth — that's why both exist.

> [!question] Which of these tools are written in Python? What does that tell you about the codebase?
> Many of the fabric/orchestration and test-harness layers (and increasingly diagnostics wrappers, telemetry, and automation around `perftest`/NCCL) are **Python**, while the low-level MFT/verbs core is **C**. The takeaway to voice: the codebase is a **Python-over-C** world — Python for orchestration, telemetry, test frameworks, and CLIs; C for the hot/register-level paths — which is _exactly_ the split C6 describes and exactly where my Python-strong + embedded-C background fits. (Say this as fit, not fact-claiming — frame it as "my read of the stack.")

> [!question] If you had to build ONE new diagnostic tool for this team, what gap would you fill?
> Have a _real_ answer. A strong one: a **continuous, low-overhead per-link health monitor** that trends **pre-FEC BER / eye margin / PFC-pause / ECN** across the whole fabric against learned baselines and **predicts** a link's degradation _before_ it flaps or before a customer complains — with **dual output** (human dashboard + JSON for the regression pipeline) and **record/replay** so any flagged event is reproducible off-hardware. It attacks the real pain (field escalations are reactive; this makes them proactive), it spans C3+C4+C7, and it's buildable in the Python-over-C style. Tie it to your telemetry/observability work at Taboola (see [[C8 - Positioning]]).

> [!question] Where would AI-assisted tooling genuinely help a diagnostics team? Be specific.
> Three concrete, non-generic wins: (1) **Test generation** — auto-generate pytest cases across the device/firmware matrix from a declarative register spec, including edge cases humans skip. (2) **Log/telemetry triage** — an agent that ingests `dmesg` + counters + `mlxlink` dumps from a field escalation and produces a ranked hypothesis list ("pre-FEC rising on lane 3, correlates with temp spikes → suspect optic"), collapsing hours of manual correlation. (3) **Regression bisection** — automatically bisect a perf regression across firmware/driver/topology changes by orchestrating benchmark reruns and isolating the change. This is where my Claude Code / babysitter / loop-engineering work is a concrete differentiator almost no other candidate brings — prep it as a 2-minute story with a throughput number.

> [!note]- Deep dive — Telemetry & counter surface (link health signals) · _click to expand_
> This is your home turf inverted onto hardware: you never alert on a single scraped value, you trend it against a learned baseline and compose several signals into one SLO/health score — and a **link-health signal** is built the same way, from **pre-FEC BER** (the leading indicator), **FEC** (Forward Error Correction)-corrected counts, **PFC** (Priority Flow Control)-pause duration, **ECN** (Explicit Congestion Notification) mark rate, and per-lane **eye** grade, fused into one "is this link dying" number. Even the gotchas are ones you already handle in an observability pipeline: a **clear-on-read counter** is a metric that resets when two scrapers hit it (double-collection races), and **counter wraparound** is a monotonic counter rolling over that your `rate()` must correct for — exactly the Prometheus-counter-reset problem, now on ConnectX/BlueField/Spectrum silicon.
>
> The rest of this deep dive is the thing the C7 toolchain list points at but doesn't open up: _what the counters actually are, where they physically live, and how you fold them into a verdict._ This IS the role (Diagnostics Tools & Performance) — so go one layer below "run `mlxlink`."
>
> #### The counter surface — what exists and where it lives
>
> Think in the **four planes** from the map above (the PMA/PM, PHY/FEC, and RoCE/transport planes are the classic three; the DDM/optical plane is the fourth you must not forget), because the tool you reach for depends on which plane owns the counter:
>
> - **Per-port traffic & error counters (the PMA/PM plane).** On InfiniBand every port exposes a standard **PMA** (Performance Management Agent) counter block, read by the SM's **PM** (Performance Manager) or ad-hoc with `perfquery`. The volume counters — **`PortXmitData`** / **`PortRcvData`** (octets, in 4-byte "flit"-ish units you must scale) and **`PortXmitPkts`** / **`PortRcvPkts`** — are your goodput denominators. The error counters are the health numerator: **`SymbolErrorCounter`** (line-coding/physical errors — the raw wire-quality tell), **`LinkErrorRecoveryCounter`** and **`LinkDownedCounter`** (recovery events vs full link drops — flap evidence), **`PortRcvErrors`** (malformed/dropped inbound), **`PortRcvRemotePhysicalErrors`** (the error was _upstream_ — critical for pointing at the far end, not your port), **`PortXmitDiscards`** (egress drops from congestion/timeout), **`LocalLinkIntegrityErrors`** and **`ExcessiveBufferOverrunErrors`** (the pair that historically flags a marginal cable/connector), and **`VL15Dropped`** (management traffic on virtual lane 15 starved — a fabric-under-stress smell).
> - **FEC / physical-layer counters (the PHY plane).** These live below the PMA, read through `mlxlink` and the PHY registers (`mlxdump`, `mlxcables`): **RS-FEC** corrected-symbol and **corrected-codeword** counts, **uncorrectable-codeword** counts, **effective (post-FEC) BER**, **raw/pre-FEC BER**, **symbol BER per lane**, and per-lane **eye** height/width **grade** + margin. This is the plane [[C4 - Physical Layer and Sideband]] lives in, and it's where the _leading_ indicators are.
> - **Congestion / RoCE counters (the transport plane).** On the Ethernet/RoCE side (`ethtool -S`, sysfs under `/sys/class/net/<dev>/`, and the mlx5 hardware counters under `/sys/class/infiniband/<dev>/ports/<n>/hw_counters/` and `.../counters/`): **PFC** per-priority pause frames sent/received and **pause duration**, **ECN** marked-packet counts (CNP sent/received under **DCQCN**), out-of-sequence / **`out_of_sequence`** and `packet_seq_err`, `rx_pause`/`tx_pause`, `rnr_nak` retransmits, and buffer/no-buffer discards. These are the [[C3 - Fabric Behavior Under Load]] signals — they tell you the link is _electrically_ fine but _drowning_.
> - **Optical/transceiver telemetry (the DDM/DOM plane).** **DDM/DOM** (Digital Diagnostics Monitoring / Digital Optical Monitoring) from the module EEPROM via `mlxcables` / `ethtool -m`: per-lane **Tx/Rx optical power (dBm)**, **laser bias current**, **module temperature**, **supply voltage**. A transceiver dies _gradually_ here — falling Rx power or climbing bias current — long before it shows as an uncorrectable FEC error. This is the "what actually degrades in an optic" plane the primer flags as its own open thread.
>
> #### How they're read (the transport matters as much as the value)
>
> - **`perfquery`** — direct PMA read of one port's counters; add `-R`/`-r` to reset. Cheap, but see the clear-on-read trap below.
> - **The PM/PMA path** — the subnet manager's Performance Manager sweeps every port on an interval; this is the _scaled_ collection, not per-host polling.
> - **NVIDIA UFM** (Unified Fabric Manager) — the fabric-scale telemetry + analytics product: it aggregates the PM sweep, holds history, does threshold/anomaly alerting, and is effectively the productized version of "trend counters against a baseline." When someone says "the cluster is slow," UFM (or `ibdiagnet` for a point-in-time scan) is where the fabric-wide correlation happens.
> - **Telemetry streaming** — modern ConnectX/BlueField/Spectrum expose **streaming telemetry** (counter sets pushed on interval, often into a Prometheus-shaped or gRPC/`neo-host`/`NEO`-style collector) rather than only pull-based `perfquery`. (`neo-host` is NVIDIA's host-side telemetry agent that surfaces these counter sets.) This is the plane your Taboola instinct maps onto one-to-one: scrape interval, cardinality per lane/priority/port, and rate-computation over monotonic counters.
> - **sysfs / `ethtool` on the host** — for ConnectX/BlueField the mlx5 driver surfaces the hardware counters under `/sys/class/infiniband/.../hw_counters/` (RoCE congestion, retransmits) and `ethtool -S` (PFC/ECN/pause). On **BlueField** you can read the same counters _from the DPU side_ over **rshim**/out-of-band — which matters when the host is the thing that's wedged.
>
> > [!tip] The one-sentence mental model
> > `perfquery`/PMA = per-port truth on demand · PM/UFM = the fabric-scale trended history · `mlxlink`/PHY = the pre-FEC leading indicators · `ethtool`/sysfs = the RoCE congestion & DDM plane on the host/DPU. Pick the plane that owns the signal, not the tool you remember first.
>
> #### Composing a link-health signal (the actual "score")
>
> You don't alert on any single counter — the same discipline as an SLO. A defensible fusion:
>
> 1. **Normalize each signal to a rate against a denominator.** Pre-FEC BER is already a rate; FEC-corrected must be divided by symbols transmitted (from `PortXmitData`); PFC pause becomes _fraction of wall-clock spent paused_; ECN becomes _marked / total packets_; link-downed becomes _events per hour_. Absolute counts lie — a port that's moved 100× the traffic will "look worse" on raw error counts while being healthier.
> 2. **Score each against a learned baseline, not a datasheet constant.** A link's _own_ pre-FEC BER over the last N days, per lane, is the baseline; a 5–10× departure from _its own_ median is the signal. Absolute thresholds (e.g. "pre-FEC BER > 1e-6") are the coarse floor; the _baseline deviation_ is what catches a link that's degrading while still nominally in spec. (This is exactly the "trend against a learned baseline" move from your Prometheus work — datasheet thresholds are the naive `> value` alert everyone regrets.)
> 3. **Weight by the leading-indicator hierarchy** (below) so an early signal outranks a late one.
> 4. **Fuse into one 0–1 "dying" score** and, critically, **emit the contributing decomposition** — a single number triages, but the decomposition is what makes the alert _actionable_ ("score 0.8, dominated by lane-3 pre-FEC + rising module temp").
>
> #### The leading-indicator hierarchy — why order matters
>
> The whole art of physical-layer diagnostics is reading signals _in the order they degrade_, so you catch a link before the customer does:
>
> **pre-FEC BER (rising)** → **FEC-corrected codewords (rising)** → **effective/post-FEC BER (still ~0)** → **uncorrectable codewords (first non-zero)** → **`SymbolErrorCounter` / `PortRcvErrors` climbing** → **`LinkErrorRecovery`** → **`LinkDowned` (flap the customer feels)**.
>
> The trap the whole team lives to avoid: **post-FEC looks perfectly clean while pre-FEC is climbing** — FEC is _masking_ a dying link, spending its correction budget, and the first uncorrectable error is the cliff edge. A monitor that only watches post-FEC errors or link-flap counters is structurally _reactive_; watching pre-FEC BER trend per lane is what makes it _predictive_. (This is precisely the "ONE new tool" answer above — now you can say _why_ it works.)
>
> > [!warning] The two gotchas — and they're your gotchas
> > **Clear-on-read (double-collection race):** some counters _reset when read_. If UFM's PM sweep and your ad-hoc `perfquery -R` both hit a port, each sees only the delta since the _other_ last cleared it — you silently lose events and both series look artificially quiet. Fix: one authoritative collector owns the reset, everyone else reads non-destructively (or reads the driver's _accumulating_ mirror, not the raw clear-on-read register). This is the exact "two scrapers on one counter" bug from a Prometheus pipeline.
> > **Wraparound:** the PMA volume/error counters are fixed-width monotonic and **roll over** (many IB error counters are alarmingly narrow — 8/16-bit — and saturate or wrap fast under load). Your `rate()` must detect the decrease and correct it, identical to Prometheus' `rate()`/`increase()` counter-reset handling — _except_ you also have to disambiguate a wrap from a clear-on-read reset from a genuine link bounce (`LinkDownedCounter` moving is your tie-breaker). Sampling too slowly means a narrow counter can wrap _more than once_ between scrapes and you undercount — a cardinality/interval tradeoff you've tuned before.
>
> #### The five pathologies in prose (the decision tree above, expanded)
>
> This is the section-14 framing made concrete — the diagnostic funnel that earns the role:
>
> - **"Slow" + PFC pause fraction high + ECN marks high, but pre-FEC BER and FEC all nominal** → not a broken link, a **congestion pathology** (incast / DCQCN mistuned / a hot rail). You go to [[C3 - Fabric Behavior Under Load]], not to a cable. The fix is routing/QoS/tuning, not a truck roll.
> - **"Slow" + pre-FEC BER rising on one lane + FEC-corrected climbing + eye margin shrinking on that lane, post-FEC still clean** → a **marginal link / connector / cable**. Localize with `ibdiagnet`/UFM across the fabric, confirm with `mlxlink` on the port, and you've converted a fleet symptom into "reseat/replace this one DAC on lane 3."
> - **"Slow" + one port's DDM shows Rx optical power drifting down or laser bias climbing, pre-FEC starting to rise** → a **dying transceiver**, caught _before_ the uncorrectable-error cliff. Replace the optic, not the switch.
> - **"Slow" + `PortRcvRemotePhysicalErrors` climbing while local symbol errors are clean** → the fault is **the far end / the neighbor's port**, and pointing there (instead of at your own HCA) is the single most credibility-building move in a field escalation.
> - **"Slow" + `LinkDownedCounter` incrementing periodically** → intermittent **flap**; correlate the timestamps with module temperature (DDM) or `dmesg`, because thermal-driven flaps are a different fix (airflow/optic) than a signal-integrity flap (cable/tuning).
>
> See also [[C1 - The Fabric Map]] for where these ports and links sit in the topology you're scoring.
>
> > [!question] Walk the pre-FEC → link-down hierarchy out loud. At which stage does a _predictive_ monitor fire, and why is watching post-FEC or flap counters structurally too late?
> > (Anchor: pre-FEC BER rising per lane is the earliest actionable signal; FEC-corrected is spending budget; post-FEC clean is the _masking_ trap; the first uncorrectable is the cliff. A monitor that trends pre-FEC per lane against the link's own baseline fires days before the flap the customer feels.)
>
> > [!question] You have UFM's PM sweep and your own `perfquery` both polling a port, and the error rate looks suspiciously flat. What are the two counter-mechanics that could be lying to you, and how would you prove which one?
> > (Anchor: clear-on-read double-collection race vs monotonic wraparound. Prove it by checking whether a counter _decreased_ between reads — wrap/reset — and cross-checking `LinkDownedCounter` to rule out a genuine bounce; then make one collector authoritative for the reset and have everyone else read non-destructively.)

## How this connects

C7 is the **convergence note** — every earlier technical thread lands here as one job, and it launches the positioning you sell:

- **[[C3 - Fabric Behavior Under Load|C3]] → C7:** C3's congestion physics (PFC/ECN/DCQCN, incast) become the RoCE/transport plane's counters. When PFC pause and ECN marks are high but FEC is clean, C7 sends you *back* to C3 — it's tuning, not a cable.
- **[[C4 - Physical Layer and Sideband|C4]] → C7:** C4's register discipline (pre-FEC BER, eye, FEC, DDM) is the PHY/optical planes here. Link-health fusion is literally C4's physical layer re-expressed as an observability pipeline.
- **[[C5 - Linux as the Debug Surface|C5]] → C7:** *how* you read a counter from the OS (PMA reads, sysfs, `ethtool`, clear-on-read semantics) is the debug surface C7 turns into a collection strategy.
- **[[C6 - Python as a Systems Language|C6]] → C7:** the Python-over-C split is exactly the codebase these tools live in — Python orchestration and telemetry over a C register core.
- **C7 → [[C8 - Positioning|C8]]:** the "ONE new tool" (predictive per-link monitor) and AI-assisted triage answers are the differentiator you *sell* in the interview — C8 is where this becomes your story.
- **C7 ↔ [[C1 - The Fabric Map|C1]]:** the `ibdiagnet`-to-localize then `mlxlink`-to-diagnose loop is breadth-then-depth *on the C1 topology* — you can't localize a bad link without the map.

**Relation map:** `C3 (congestion) · C4 (PHY/FEC/DDM) · C5 (how-read) · C6 (Python-over-C)  ──converge──▶  C7 (the toolchain, one job)  ──sell──▶  C8 (positioning)`, all scored on the `C1` topology.

**Related:** [[C2 - Data Movement and RDMA]] · [[C3 - Fabric Behavior Under Load]] · [[C4 - Physical Layer and Sideband]] · [[C6 - Python as a Systems Language]] · [[C8 - Positioning]] · [[Networking Diagnostics Glossary]]

> [!question] Check yourself
> 1. Given "the cluster lost 3% throughput," name the four planes and the *one counter per plane* you'd read first to branch the decision tree.
> 2. Why is `ibdiagnet` the wrong tool to *diagnose* a marginal link, and `mlxlink` the wrong tool to *find* it? State the breadth-vs-depth split in one sentence.
> 3. Post-FEC BER reads clean but the customer feels flaps. What single signal do you trend to catch this next time, and why is watching post-FEC structurally too late?
> 4. Your error counter looks flat while you *know* the link is noisy. Name the two counter-mechanics that could be lying, and the tie-breaker that tells wrap from clear-on-read from a real bounce.
> 5. `PortRcvRemotePhysicalErrors` is climbing but your local `SymbolErrorCounter` is clean. Whose fault is it, and why is saying so the most credibility-building move in an escalation?

**← Previous:** [[C6 - Python as a Systems Language|C6]] · **Next:** [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)|D1]] →
