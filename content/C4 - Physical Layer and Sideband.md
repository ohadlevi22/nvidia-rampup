---
title: "C4 · Physical Layer & Sideband"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-c4
  - interview-prep
budget: ~5h
priority: differentiator
last_validated: 2026-08-20
---

# C4 · Physical Layer & Sideband

_Optional physical-layer depth. ~5h._ Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]] #9–10.

> [!abstract] TL;DR
> This is the bottom of the stack — where bits become analog voltages on copper or light in fibre, and where the fabric lives closest to the physics margin. The one idea to carry out: **failure here is a slow slide, not a switch**. An optic or lane degrades along a fixed ladder — the eye closes, pre-FEC errors rise, FEC works harder to hide them, and only at the very end do post-FEC errors, flaps, and a down link appear. The senior move is to read the **leading indicators** (pre-FEC BER trend + FEC-corrected-symbol rate) and call a dying module while it is *still passing traffic*, instead of waiting for the "link down" alert that any junior can catch. Two counters — **Rx power** (normal vs low) and **eye-closure direction** (vertical vs horizontal vs PAM4-asymmetry) — partition almost the whole optics failure taxonomy. And the medium itself (DAC vs AEC vs optics) decides which counters even exist before you read a single one.

**Where you are:** Technical Track · 14 of 22 — **Prerequisites:** [[C3 - Fabric Behavior Under Load|C3]], [[C1 - The Fabric Map|C1]] — **Next:** [[C5 - Linux as the Debug Surface|C5]]

> [!question] Why you care (from your world → this world)
> You already root-cause a flaky dependency from its telemetry signature: a service whose latency p99 is creeping, whose error rate is still zero because retries are absorbing it, whose `/metrics` endpoint is quietly getting worse while every dashboard stays green — and you learn to page on the *creeping* signal, not the *outage*. A degrading transceiver is exactly that flaky dependency, one layer down. The module's **DDM/DOM** pages (per-lane optical telemetry) are its `/metrics` endpoint; **FEC correction** is the retry layer silently absorbing errors so nobody downstream notices; a **link flap** is a pod crash-looping; and "every counter green but the customer's training job is slow" is the same "all dashboards green but users are slow" you have chased in production. The physical layer feels alien because it is analog, but the *diagnostic reflex* — trend over snapshot, alert on the leading indicator, don't trust a single source — is the one you already own. This chapter gives that reflex a set of concrete counters and a taxonomy to hang them on.

## The skim path

- **Physics sets a tighter budget than you think.** PAM4 signalling (4 levels, 2 bits/symbol) trades ~9.5 dB of SNR margin for double the bandwidth — so at 200G/lane the raw link is *expected* to be errory and FEC is load-bearing. That is the whole reason C4 diagnostics got harder.
- **The error hierarchy is a ladder, not a gauge.** Pre-FEC BER → FEC-corrected → post-FEC. Post-FEC = 0 is *not* "healthy"; it can mean FEC is one bad day from a cliff. Watch the leading rungs — this is the mandatory first diagram below.
- **Two counters crack most optics cases.** Rx power (loss-in-path vs receiver fault) × eye-closure direction (amplitude vs timing vs equalization). Second diagram frames this before the taxonomy table.
- **Name the medium first.** DAC (passive copper, no optical telemetry), AEC (active copper with retimers and its own eye/BER/FW), optical module (full DDM surface) — the medium decides which counters are real.
- **Register discipline is a correctness problem.** Clear-on-read counters, latched bits, and wraparound will lie to a naive poller. Collapsed below; it resurfaces as tooling design in [[C7 - The Actual Toolchain|C7]].
- **CPO changes the *economics*, not just the parts.** Co-packaged optics remove the "swap to confirm" move, so counter-only root cause becomes the only affordable path.
- **Everything non-data-path is reached over sideband.** I2C/MDIO/SMBus let software read temps and registers even when the link itself is down — the reason you can diagnose a dead link at all.

## Learn it

### PCIe — the host↔device bus (often the real bottleneck)

- **Generations & encoding:** each generation roughly doubles per-lane rate (Gen4 16 GT/s, Gen5 32, Gen6 64 with PAM4 + FLIT framing). Gen1–5 use 128b/130b encoding (tiny overhead).
- **Lane width & negotiation:** x1…x16; the link auto-negotiates both width and speed. A x16 Gen5 card in a x8 slot silently runs x8 — a classic invisible bottleneck.
- **LTSSM (Link Training and Status State Machine):** the state machine that brings a PCIe link up (Detect → Polling → Config → L0 …). Degraded training — wrong negotiated width or speed — shows up here.
- **TLP (Transaction Layer Packet):** the PCIe transaction unit — memory read/write, config, completions.
- **Config space / BAR / MMIO:** *config space* holds device identity + capabilities; a **BAR (Base Address Register)** maps the device's registers into the host's physical address space; **MMIO (Memory-Mapped I/O)** = reaching those registers via ordinary loads/stores. This is how a diagnostics tool reads hardware.
- **MSI-X (Message-Signaled Interrupts, extended):** interrupts delivered as memory writes instead of dedicated pins. **AER (Advanced Error Reporting):** PCIe's correctable/uncorrectable/fatal error log. **ASPM (Active-State Power Management):** link power-saving that can add latency — often disabled for performance. **Relaxed ordering:** a TLP hint that permits reordering for throughput.

### SerDes & signalling

- **SerDes (Serializer/Deserializer):** the analog block that turns parallel bits into a serial line signal and back — where "the wire" actually lives.
- **NRZ vs PAM4:** **NRZ (Non-Return-to-Zero)** = 2 voltage levels, 1 bit/symbol, wide margin. **PAM4 (4-level Pulse-Amplitude Modulation)** = 4 levels, 2 bits/symbol — double the data but only ~1/3 the vertical eye opening, so a far tighter error budget (see [[Diagrams & Visual Maps]] #9). NVIDIA's Spectrum-6 runs **200G-per-lane PAM4**.
- **Equalization / pre- & post-emphasis:** shaping the transmitted or received signal to fight channel loss; "link tuning" adjusts these knobs.

### Error metrics — know the hierarchy

- **Raw / pre-FEC BER (Bit Error Rate):** errors on the wire *before* correction. The true health of the physical link.
- **Post-FEC BER:** errors *after* **FEC (Forward Error Correction)**. It can stay zero while pre-FEC errors rise, because correction is still succeeding — that is evidence of shrinking margin, not proof that failure is inevitable.
- **RS-FEC (Reed-Solomon FEC):** the correction scheme, with a fixed budget of N correctable symbols per **codeword** (the block of symbols FEC protects together).
- **Symbol errors / uncorrectable codewords:** a codeword whose errors exceed FEC's budget → real, escaping loss.
- **Effective vs observed BER:** BER is measured over a window; rare errors need long windows to observe at all.

### Eye diagrams & margin

An **eye diagram** overlays many bit transitions on top of each other; the open area in the middle is the timing + voltage **margin** the receiver has to work with. A scalar BER tells you "how bad, right now"; the **eye** shows *why* and *how close to the edge* — you can watch a closing eye (marginal) *before* BER spikes. Vertical closure ⇒ amplitude/SNR; horizontal closure ⇒ jitter/timing; asymmetry between the stacked PAM4 eyes ⇒ level/equalization.

### Link-flap taxonomy

Dirty/damaged optics · marginal cable · thermal drift · bad seating · firmware bug · remote-side config mismatch (speed/FEC/lane). Each leaves a distinguishing signature — worked in full in the collapsible deep dive below.

### Transceivers & module telemetry

- **QSFP / OSFP** form factors; **MSA (Multi-Source Agreement)** = the interop standard that makes modules interchangeable.
- **DDM / DOM (Digital Diagnostics/Optical Monitoring):** the module's live telemetry — temperature, supply voltage, **Tx power**, **Rx power**, laser bias current. This is the module's `/metrics` endpoint.
- **Module EEPROM:** paged memory (identity + DDM), read over the **I2C** sideband bus.

### Co-packaged optics (CPO)

In NVIDIA's announced photonics switches, optical engines are **co-packaged with the switch silicon** instead of living in ordinary faceplate transceivers. Service boundaries, telemetry, external lasers, and replacement procedures are product-specific; a failed optical engine can have a much larger replacement domain than a pluggable module. (Do not assume all Spectrum-6 systems use CPO.) The diagnostic consequences are worked out in the deep dive.

### Sideband buses

**I2C** (transceiver EEPROM, board sensors), **MDIO** (PHY registers), **SMBus** — low-speed control buses that reach hardware **not on the data path**. They are how software reads temperatures and registers even when the high-speed link itself is down, which is why a dead link is still diagnosable.

> [!note]- Register discipline — the diagnostics-tooling traps (opt-in; resurfaces in [[C7 - The Actual Toolchain|C7]])
> Reading hardware counters correctly is itself a correctness problem. Five traps a naive poller falls into:
>
> - **Read-modify-write (RMW) hazards** — two tools RMW the same register → lost update.
> - **Latched bits** — stay set until explicitly cleared; they capture a transient you would otherwise miss (a feature, if you know they are latched).
> - **Clear-on-read counters** — the act of reading resets them to zero → two independent readers each see only a partial count, and neither has the truth.
> - **Counter width & wraparound** — fixed-width counters overflow silently; tooling must detect the wrap and accumulate.
> - **Snapshot consistency** — a value spread across multiple registers, read non-atomically, can *tear* (mix old and new halves).
>
> The senior stance: **clear-on-read + multiple readers is a correctness bug**, and diagnostics tooling must centralize the read behind a single owning poller that publishes accumulated totals. Everyone else consumes the published value, never the raw register.

## The leading-indicator ladder (internalize this one timeline)

Physical degradation propagates up a **fixed ladder**, and each rung is a *different counter* that moves in this order. The trap is that everyone watching only "is the link up?" sees nothing until rung 5 — by which point frames are already dropping from a running training step. A predictive monitor has to fire on the early, silent rungs.

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    A["1 · Eye margin shrinks<br/>analog symptom — visible on the eye<br/>before any counter moves"] --> B["2 · Pre-FEC BER rises<br/>first NUMERIC leading indicator<br/>the wire is making errors"]
    B --> C["3 · FEC-corrected symbols/codewords climb<br/>smooth + proportional to how hard FEC works<br/>the single best trend counter"]
    C --> D["4 · Post-FEC still 0<br/>MASKING TRAP — the all-clear is a lie<br/>FEC is absorbing everything, for now"]
    D --> E["5 · First uncorrectable codeword<br/>THE CLIFF — FEC budget exceeded<br/>errors escape to the MAC, frames lost"]
    E --> F["6 · Link flap<br/>loss of sync → LTSSM/PMD retrain<br/>traffic stalls each renegotiation"]
    F --> G["7 · Link down<br/>persistent loss of lock<br/>port out of the fabric"]

    FIRE(["✅ Predictive monitor fires HERE<br/>alert on FEC-corrected RATE + slope,<br/>pre-FEC trend as backup"]) -.-> B
    FIRE -.-> C

    subgraph silent ["Silent to anyone watching only 'is the link up?'"]
        A
        B
        C
        D
    end
```

</div>

Watching post-FEC errors is watching the smoke detector; watching the **pre-FEC trend + FEC-budget consumption** is smelling the wiring. Post-FEC is a *lagging, cliff-shaped* signal — by the time it moves, you are already losing frames. This ladder is the physical-layer full form of the "pre-FEC BER fires first" handoff you met in [[C3 - Fabric Behavior Under Load|C3]].

## The two orthogonal axes (frame before you read the table)

Before the six-row optics taxonomy in the deep dive, hold onto the two **orthogonal** measurements that partition most of it. They are independent — reading both narrows the cause from two directions at once.

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    START["Degrading optical link"]

    START --> AX1{"Axis 1 — Rx power?"}
    AX1 -->|"Low Rx"| LOSS["LOSS in the path<br/>dirty connector · bent fiber · far-end Tx weak"]
    AX1 -->|"Normal Rx, high BER"| RCV["THIS end's receiver / CDR<br/>'enough light, still errors'"]

    START --> AX2{"Axis 2 — Eye-closure direction?"}
    AX2 -->|"Vertical"| AMP["AMPLITUDE / SNR<br/>loss · aging laser · dirty optic"]
    AX2 -->|"Horizontal"| JIT["JITTER / TIMING<br/>CDR · reflections · clock"]
    AX2 -->|"PAM4 asymmetry"| EQ["LEVEL / EQUALIZATION<br/>equalizer or level-set fault"]
```

</div>

**CDR = Clock-and-Data Recovery**, the receiver block that reconstructs the sender's clock from the data stream; a failing CDR produces horizontal (timing) eye closure with *adequate* Rx power — the diagnostic paradox "enough light, still errors." Two counters (Rx power, eye direction) and you have already halved the search space before opening the taxonomy.

> [!note]- Deep dive — Optics failure modes & counter signatures (opt-in depth: the six-row taxonomy, DAC/AEC/optics split, CPO economics, isolation workflow)
> Diagnosing a degrading transceiver is root-causing a flaky dependency purely from its telemetry signature — a skill you already have. Rising Rx-power variance, temperature creep, and **pre-FEC BER** climbing on one lane while post-FEC still reads clean is a service that is degrading but has not thrown an error yet.
>
> > [!tip] The whole game here is *counter → root cause* before the link hard-fails. A hard-down link is trivial to detect and useless to a customer running a 100k-GPU job. The differentiator is calling the bad module while it is still passing traffic.
>
> **Failure taxonomy → counter signature.** Each mechanism leaves a *distinguishable* fingerprint across DDM analog telemetry (Rx/Tx optical power, laser bias current, module temperature, supply voltage) and the FEC/BER/eye stack. This mapping is the core of the section — and note how every row resolves along the two axes above.
>
> | Failure mode | DDM / analog signature | FEC / BER / eye footprint | Tell-tale that isolates it |
> | --- | --- | --- | --- |
> | **Dirty / contaminated connector** (dust, oil, a bad mate) | **Rx power drops** (insertion loss at the ferrule); Tx power normal; bias & temp normal | Pre-FEC BER up; eye closes **vertically** (amplitude/SNR loss) | Step-change *at a mate/reseat event*; clean-and-reseat **recovers Rx power fully**. Tx-normal-but-Rx-low points at this end's receive path or the far Tx |
> | **Laser bias-current drift / aging** | **Bias current creeps up over weeks** while **Tx power sags** (control loop pushes harder to hold output, then loses); temp may rise locally | Pre-FEC BER slowly rises on the far end's Rx; degradation is **monotonic, not event-driven** | Long-horizon trend on *bias vs Tx power* — the classic end-of-life laser curve. No reseat helps. The "replace before it dies" case |
> | **Bent / macro-bend fiber** (over-tight bend radius, pinched patch cord) | **Rx power down** (bend loss), often wavelength-dependent; Tx normal | Pre-FEC BER up; vertical eye closure | Persistent (not event-driven), tied to a *physical routing change*; flexing/rerouting the cable moves the number. Module swaps don't fix it |
> | **Thermal runaway** (blocked airflow, failed TEC/heatsink, hot aisle) | **Module temperature climbs**; bias current tracks temperature; Rx/Tx wander | BER rises *with* temperature; flaps **correlate to thermal cycles** (time-of-day, load spikes) | Overlay flap timestamps on the temp trace — they line up. Cooling the module (airflow fix) *reverses* it. See [[D3 - Power and Cooling as Network Constraints]] |
> | **Marginal receiver / CDR** (weak photodiode, failing clock-recovery) | Rx power may read **fine**; voltage may show noise | High BER **despite adequate Rx power**; eye closes **horizontally** (jitter/timing) or PAM4 eyes go **asymmetric** | The paradox: *"enough light, still errors."* Adequate Rx + high BER + horizontal/asymmetric eye = the module's receive silicon, not the fiber. Swap-the-module confirms |
> | **Supply / voltage fault** (PDN sag, bad regulator) | **Voltage rail out of spec**; bias/Tx jitter follows it | Broadband BER rise, often across *all* lanes of a module at once | *All lanes degrade together* + voltage excursion → power, not optics. Distinguishes a module/board power fault from a single-lane optical fault |
>
> **TEC = Thermoelectric Cooler**, the little Peltier element that holds a laser at temperature; when it fails the laser drifts off wavelength and BER climbs with heat. **PDN = Power Delivery Network.**
>
> > [!tip] The two orthogonal axes, restated at the table's edge: **(a) Rx power normal vs low** — low Rx ⇒ *loss in the path* (dirty connector, bent fiber, far-end Tx); normal Rx with high BER ⇒ *this end's receiver/CDR*. **(b) Eye-closure direction** — vertical ⇒ amplitude/SNR (loss, aging laser, dirty optic); horizontal ⇒ jitter/timing (CDR, reflections, clock); PAM4 asymmetry ⇒ level/equalization. Two counters, and you have already partitioned the whole taxonomy.
>
> **AECs / DACs vs optical modules — different failure physics.** Not every "link" is an optic, and copper interconnects fail differently — know which telemetry even exists:
>
> - **DAC (Direct Attach Copper)** — passive twinax. No laser, no photodiode, so **there is no optical DDM to read** — no Rx/Tx power, no bias. Failures are mechanical/electrical: crimp/connector damage, kinked conductor, bad seating. Signature lives almost entirely in **pre-FEC BER + eye + link-flap counters**, not analog optics. Reach is short (~a couple of metres) — a DAC "degrading" is usually damage or a marginal channel, not aging.
> - **AEC (Active Electrical Cable)** — copper with **retimers/CDRs** baked into the ends (Astera Labs, Credo territory in the primer's signal-integrity row). It has *active silicon*, so it can carry **firmware, thermal, and per-side eye/BER telemetry** a DAC lacks, and it can fail like a tiny transceiver (retimer overheating, FW bug) while still being copper. Diagnose it with the retimer's eye/BER registers, not optical power.
> - **Optical module** — the full DDM analog surface above. The *only* class where "Rx power" is a meaningful counter.
>
> > [!info] First triage question on any degrading link: **what medium is this — DAC, AEC, or optics?** It decides which counters even exist. Reaching for "check Rx power" on a DAC is a category error, and it wastes the expensive minutes during a live job.
>
> **CPO changes the *economics* of the diagnosis.** With **co-packaged optics** (Spectrum-6) the optical engine is inside the switch package — there is **no pluggable module to swap**. That inverts the cost model:
>
> - **Pluggable era:** cheap to be wrong. Suspect a module → swap it (a few minutes, a spare from the shelf) → confirm by substitution. Diagnosis could be *sloppy* because remediation was cheap.
> - **CPO era:** field-replaceability collapses to the **package/board** — a bad optic can mean a **board or switch RMA**, not a 2-minute faceplate swap. "Swap to confirm" stops being a free move. So the burden shifts onto **isolating the fault from counters alone** — proving *which lane, which engine, and that it's the optic and not the fiber/far-end* — **before** anyone pulls a switch out of a live fabric. CPO is exactly why this section matters: it makes counter-only root cause the *only* affordable path. Thermal coupling also tightens (optics now share the ASIC's thermal envelope), which raises the stakes on the thermal-runaway signature above — see [[D3 - Power and Cooling as Network Constraints]].
>
> **How you isolate a bad module from counters *before* it hard-fails** — the senior workflow, cheapest-and-most-diagnostic first (the [[C7 - The Actual Toolchain]] telemetry loop applied):
>
> 1. **Establish the trend, not the snapshot.** One BER reading is noise. Pull **pre-FEC BER and FEC-corrected-symbol rate over time** per lane — a *rising slope* is the signal. (Mind the register discipline above: clear-on-read and latched bits will lie to a naive poller.)
> 2. **Localize the lane.** Multi-lane modules fail one lane first. Per-lane pre-FEC + per-lane eye isolates *which* lane, which already narrows the mechanism (single lane ⇒ optical/connector; all lanes ⇒ power/thermal/module-wide).
> 3. **Read the analog DDM and classify with the two axes.** Rx-normal-vs-low and eye-closure-direction (table above) partition connector/fiber vs receiver vs laser vs thermal vs power.
> 4. **Correlate against time and environment.** Overlay flap/error timestamps on temperature and load. Thermal and congestion-induced marginality both hide here — a link that only errors under load may be a *power/thermal* limit, not a bad optic (hand off to [[C3 - Fabric Behavior Under Load]] to rule out congestion masquerading as a physical fault).
> 5. **Confirm cheaply where you still can.** Clean-and-reseat (recovers a dirty connector), reroute (moves a bent-fiber number), check the far-end Tx (their laser can be your Rx problem). On CPO, these non-destructive tests are *most* of what you have left before an RMA decision.
> 6. **Call it before the cliff.** The whole point of steps 1–5: schedule the replacement while the module is still *correcting* (pre-FEC rising, post-FEC clean), not after uncorrectable errors are already dropping frames from a running training step.

## Answer for yourself (talking points)

> [!question] A link flaps ~once an hour. Diagnostic sequence in order, and what each rules out.
> (1) **`dmesg`/driver + link-flap counters + timestamps** — confirm it's real & get periodicity → rules in/out a pattern (thermal cycles?). (2) **DDM temps/voltage over time** — correlate flaps with temperature drift → rules out/in thermal & power. (3) **Pre-FEC BER + eye** on the link — is the signal marginal? → rules out/in physical margin. (4) **Reseat / swap cable / swap port** → isolates connector/cable vs port/optic. (5) **Check remote-side config** (speed, FEC mode, lane map) → rules out config mismatch. (6) **Firmware versions both ends** → rules out FW bug. Order = cheapest/least-invasive and most-common first, physical isolation last.

> [!question] Pre-FEC vs post-FEC BER — why does post-FEC zero still worry you?
> Post-FEC zero means FEC is currently correcting *everything* — but FEC has a fixed budget. A rising **pre-FEC** BER means the link is degrading and eating into that margin; when it exceeds FEC's correction capacity you get a sudden cliff into **uncorrectable** errors and loss. So post-FEC=0 with climbing pre-FEC is a link living on borrowed time. You watch **pre-FEC trend and FEC-corrected counts**, not just the post-FEC "all clear."

> [!question] PCIe trained at x8 Gen4 instead of x16 Gen5 — five causes and how to distinguish.
> (1) **Physical slot is only x8** — check slot spec / `lspci` capability vs status. (2) **Card seated poorly / bent pins** — reseat, inspect, does it change? (3) **BIOS/firmware capped speed or bifurcation** — check BIOS PCIe settings. (4) **Signal integrity forced downtrain** — AER correctable errors + retrains in LTSSM logs point here. (5) **ASPM/power policy** limiting speed — check power management state. Distinguish via `lspci -vvv` (capability *vs* negotiated status width/speed), AER counters (SI issues), BIOS config (caps), and reseat test (physical).

> [!question] Why is a clear-on-read counter dangerous with two pollers? Design around it.
> If tool A and tool B both read it, each read **zeroes** it, so each sees only the delta since the *other's* last read → both undercount, neither has the truth, and the sum is unreliable. Design: **single owner** of the counter (one poller/daemon) that reads at a fixed cadence and *publishes* accumulated totals; everyone else consumes the published value, never the raw register. Or use non-clear-on-read snapshot registers if the HW offers them. Have the opinion: **clear-on-read + multiple readers is a correctness bug**, and diagnostics tooling must centralize the read.

> [!question] Read a transceiver's temperature from Python — full path.
> `read_temp()` → (ctypes into vendor lib **or** `ethtool -m` **or** a sysfs module attr) → **ioctl / sysfs read** → **mlx5 driver** → **I2C sideband** controller → transceiver **EEPROM DDM page** → temperature sensor register → value scaled per the MSA spec and returned. The key insight: it's a **sideband (I2C)** access, independent of the data path, which is *why* you can read it even when the link is down. See [[Diagrams & Visual Maps]] #10.

> [!question] NRZ → 200G PAM4: what happens to error budget and FEC?
> PAM4 packs 2 bits/symbol into 4 amplitude levels → **3 stacked eyes**, each ~1/3 the vertical margin of NRZ's single eye → ~**9.5 dB** worse SNR budget, so raw BER is orders of magnitude higher *by design*. Consequence: **RS-FEC is mandatory** (NRZ could sometimes run FEC-less; PAM4 cannot), tuning/equalization matters far more, and you now *monitor pre-FEC BER as the real health metric* because the raw link is expected to be errory and FEC is doing heavy lifting. This is the crux of why C4 diagnostics got harder at 200G/lane.

> [!question] What can an eye diagram tell you that a BER number can't? When each?
> BER is a scalar outcome — *how many* errors. The **eye** shows the *shape and cause*: vertical closure = amplitude/SNR problem (loss, bad optic), horizontal closure = jitter/timing (clock, reflections), asymmetry between PAM4 eyes = level/equalization issue. Use **BER** for pass/fail and trending (cheap, always-on); use the **eye** when you need to *diagnose why* a marginal link is marginal or to see it degrading *before* BER moves.

> [!question] Counters say errors, link says healthy, customer says slow — reconcile three sources that disagree.
> They measure different things and different *times*. Reconcile by: (1) **Timescale** — counters may be lifetime/latched (old event); check *rate* and clear/re-observe. (2) **Layer** — "link healthy" (post-FEC, current) can coexist with historical pre-FEC errors *and* a performance problem that isn't physical at all (congestion, NUMA, PCIe downtrain). (3) **Correlate** — align counter timestamps with the customer's slow window; if errors don't coincide, the slowness is elsewhere (go to [[C3 - Fabric Behavior Under Load]]/[[C5 - Linux as the Debug Surface]]). The senior move: don't trust any single source — establish *what each counter actually counts, over what window*, then find the one story that fits all three.

> [!question] A module shows **Rx power in spec but pre-FEC BER climbing** on one lane. Which failure modes fit, which are excluded, and what's your next reading?
> Rx power in range makes gross attenuation less likely but does **not** exclude connector contamination, reflections, dispersion, transmitter quality, receiver/CDR, or equalization faults. Next inspect per-lane eye/margin, far-end transmit telemetry, corrected-codeword trend, and swap/loopback evidence where supported. Treat eye shape as a clue, not a unique cause.

> [!question] You have **pre-FEC BER**, **FEC-corrected-symbol rate**, and **post-FEC (uncorrectable) errors**. Which do you alert on to catch a dying laser weeks early, and why not the others?
> Alert on the **FEC-corrected-symbol *rate* and its slope** (with pre-FEC trend as backup). It's a smooth, early, proportional measure of how hard FEC is working. Pre-FEC BER is early too but noisier; post-FEC is a **lagging, cliff-shaped** signal — by the time it moves you're already dropping frames. A dying laser (bias creeping up, Tx sagging) shows as a slow rise in corrected-symbol rate long before the post-FEC cliff.

> [!question] Same degradation signature on a **DAC**, an **AEC**, and an **optical module** — how does your diagnostic path differ for each?
> **DAC:** no optical DDM exists — work pre-FEC BER + eye + flap counters + physical inspection (crimp/seating/kink); it's mechanical. **AEC:** interrogate the **retimer's** per-side eye/BER and check FW/thermal — it fails like active silicon, not passive copper. **Optical module:** use the full DDM analog surface (Rx/Tx power, bias, temp, voltage) with the two-axis classification. First move on any of them is naming the medium, because it decides which counters are even real.

## How this connects

- **← C3 hands off the leading indicator.** [[C3 - Fabric Behavior Under Load|C3]] notes that "pre-FEC BER fires first" among all the load-time symptoms; C4 *is* that indicator in full — the ladder above is the physical bottom of C3's stack.
- **→ C7 fuses these counters into a score.** C4's counters (pre-FEC BER, FEC-corrected, DDM analog) are two of the four *counter planes* [[C7 - The Actual Toolchain|C7]] fuses into a single link-health verdict; the isolation workflow here is that telemetry loop applied to one link.
- **↔ D3 shares the thermal axis.** The thermal-runaway signature and CPO's tightened thermal coupling are the physics [[D3 - Power and Cooling as Network Constraints|D3]] proves from the power side; "don't RMA on temperature alone" is the same discipline read from both ends.
- **↘ C5/C6/C7 code around the register traps.** The clear-on-read / latched / wraparound gotchas in the collapsed register-discipline section are exactly the hazards the tooling in [[C5 - Linux as the Debug Surface|C5]] and C7 must be written to survive.

**Relation map:**

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    C3["C3 · Fabric Under Load"] -->|"pre-FEC fires first"| C4["C4 · Physical Layer"]
    C4 -->|"PHY/FEC + DDM planes"| C7["C7 · Toolchain"]
    C4 <-->|"thermal coupling / RMA discipline"| D3["D3 · Power & Cooling"]
    C4 -.->|"register traps to code around"| C5["C5 · Linux Debug Surface"]
```

</div>

> [!question] Check yourself
> 1. Name the seven rungs of the leading-indicator ladder in order, and mark the rung where a predictive monitor should fire.
> 2. Post-FEC BER reads 0. Give two *opposite* things that could mean and the single counter that disambiguates them.
> 3. You get "high BER, Rx power normal." Which axis is that, and what does it point at? Now add "eye closes horizontally" — has your answer changed?
> 4. Why is `check Rx power` a category error on a DAC, and what do you read instead?
> 5. In one sentence, why does CPO make counter-only root cause mandatory rather than merely nice-to-have?
> 6. A clear-on-read counter is polled by two tools. What goes wrong, and what's the fix?

## Related

[[C3 - Fabric Behavior Under Load]] · [[C5 - Linux as the Debug Surface]] · [[C7 - The Actual Toolchain]] · [[D3 - Power and Cooling as Network Constraints]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]

## Primary sources

- [NVIDIA Spectrum SN6000 specifications](https://networking-docs.nvidia.com/sn6000hw/specifications)
- [NVIDIA Spectrum-X Photonics announcement](https://nvidianews.nvidia.com/news/nvidia-spectrum-x-co-packaged-optics-networking-switches-ai-factories/)
- [PCI-SIG PCI Express specifications overview](https://pcisig.com/pci-express-6.0-specification)

---

**← Previous:** [[C3 - Fabric Behavior Under Load|C3]] · **Next:** [[C5 - Linux as the Debug Surface|C5]] →
