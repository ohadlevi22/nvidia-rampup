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

> [!tip] Use this chapter if the role or conversation reaches link diagnostics. Prefer measured counters and a known-good comparison over confident claims from one snapshot.

## Learn it

### PCIe (the host↔device bus, often the real bottleneck)

- **Generations & encoding:** each gen ~doubles per-lane rate (Gen4 16 GT/s, Gen5 32, Gen6 64 w/ PAM4+FLIT). Gen1–5 use 128b/130b encoding (tiny overhead).
- **Lane width & negotiation:** x1…x16; link auto-negotiates width and speed. A x16 Gen5 card in a x8 slot silently runs x8.
- **LTSSM:** the link-training state machine (Detect → Polling → Config → L0 …). Degraded training (wrong width/speed) shows here.
- **TLPs:** Transaction Layer Packets — memory read/write, config, completions.
- **Config space / BAR / MMIO:** device identity + capabilities; BAR maps device registers into memory; MMIO = access them via loads/stores.
- **MSI-X:** message-signaled interrupts. **AER:** correctable/uncorrectable/fatal error logging. **ASPM:** link power-saving (can add latency — often disabled for perf). **Relaxed ordering:** TLP hint allowing reorder for throughput.

### SerDes & signaling

- **200G-per-lane PAM4** (Spectrum-6). **NRZ** = 2 levels, 1 bit/symbol, wide margin. **PAM4** = 4 levels, 2 bits/symbol — double the data but ~1/3 the vertical eye opening → far tighter error budget (see [[Diagrams & Visual Maps]] #9).
- **Equalization / pre- & post-emphasis:** shaping the signal to fight channel loss; "link tuning" adjusts these.

### Error metrics (know the hierarchy)

- **Raw / pre-FEC BER** — errors on the wire _before_ correction. The true health of the physical link.
- **Post-FEC BER** — errors _after_ FEC. It can remain zero while pre-FEC errors rise because correction is still succeeding; that is evidence of shrinking margin, not proof that failure is inevitable.
- **RS-FEC** — Reed-Solomon correction; has a correction budget (N correctable symbols per codeword).
- **Symbol errors / uncorrectable codewords** — a codeword exceeding FEC's budget → real loss.
- **Effective vs observed BER** — measured over a window; rare errors need long windows to observe.

### Eye diagrams & margin

An **eye** overlays many bit transitions; the open area = timing + voltage **margin**. A scalar BER says "how bad right now"; the **eye** shows _why_ and _how close to the edge_ — you can see a closing eye (marginal) before BER spikes.

### Link flap taxonomy

Dirty/damaged optics · marginal cable · thermal drift · bad seating · firmware bug · remote-side config mismatch (speed/FEC/lane). Each has a distinguishing signature.

### Transceivers

- **QSFP / OSFP** form factors; **MSA** = the interop standard.
- **DDM/DOM** — module telemetry: temperature, voltage, **Tx power**, **Rx power**.
- **Module EEPROM** — paged memory (identity + DDM), read over **I2C**.

### Co-packaged optics (CPO)

In NVIDIA's announced photonics switches, optical engines are co-packaged with switch silicon instead of living in ordinary faceplate transceivers. Service boundaries, telemetry, external lasers, and replacement procedures are product-specific; a failed optical engine can have a larger replacement domain than a pluggable module. Do not assume all Spectrum-6 systems use CPO.

### Sideband buses

**I2C** (transceiver EEPROM, board sensors), **MDIO** (PHY registers), **SMBus**. These reach hardware **not on the data path** — how software reads temps/registers when the link itself is down.

### Register discipline (the diagnostics-tooling traps)

- **Read-modify-write hazards** — two tools RMW the same register → lost update.
- **Latched bits** — stay set until cleared; capture a transient you'd otherwise miss.
- **Clear-on-read counters** — reading resets them → two readers each see partial counts.
- **Counter width & wraparound** — fixed-width overflow; must detect and accumulate.
- **Snapshot consistency** — a multi-register value read non-atomically can tear.

## Answer for yourself (talking points)

> [!question] A link flaps ~once an hour. Diagnostic sequence in order, and what each rules out.
> (1) **`dmesg`/driver + link-flap counters + timestamps** — confirm it's real & get periodicity → rules in/out a pattern (thermal cycles?). (2) **DDM temps/voltage over time** — correlate flaps with temperature drift → rules out/in thermal & power. (3) **Pre-FEC BER + eye** on the link — is the signal marginal? → rules out/in physical margin. (4) **Reseat / swap cable / swap port** — → isolates connector/cable vs port/optic. (5) **Check remote-side config** (speed, FEC mode, lane map) → rules out config mismatch. (6) **Firmware versions both ends** → rules out FW bug. Order = cheapest/least-invasive and most-common first, physical isolation last.

> [!question] Pre-FEC vs post-FEC BER — why does post-FEC zero still worry you?
> Post-FEC zero means FEC is currently correcting _everything_ — but FEC has a fixed budget. A rising **pre-FEC** BER means the link is degrading and eating into that margin; when it exceeds FEC's correction capacity you get a sudden cliff into **uncorrectable** errors and loss. So post-FEC=0 with climbing pre-FEC is a link living on borrowed time. You watch **pre-FEC trend and FEC-corrected counts**, not just the post-FEC "all clear."

> [!question] PCIe trained at x8 Gen4 instead of x16 Gen5 — five causes and how to distinguish.
> (1) **Physical slot is only x8** — check slot spec / `lspci` capability vs status. (2) **Card seated poorly / bent pins** — reseat, inspect, does it change? (3) **BIOS/firmware capped speed or bifurcation** — check BIOS PCIe settings. (4) **Signal integrity forced downtrain** — AER correctable errors + retrains in LTSSM logs point here. (5) **ASPM/power policy** limiting speed — check power management state. Distinguish via `lspci -vvv` (capability _vs_ negotiated status width/speed), AER counters (SI issues), BIOS config (caps), and reseat test (physical).

> [!question] Why is a clear-on-read counter dangerous with two pollers? Design around it.
> If tool A and tool B both read it, each read **zeroes** it, so each sees only the delta since the _other's_ last read → both undercount, neither has the truth, and the sum is unreliable. Design: **single owner** of the counter (one poller/daemon) that reads at a fixed cadence and _publishes_ accumulated totals; everyone else consumes the published value, never the raw register. Or use non-clear-on-read snapshot registers if the HW offers them. Have the opinion: **clear-on-read + multiple readers is a correctness bug**, and diagnostics tooling must centralize the read.

> [!question] Read a transceiver's temperature from Python — full path.
> `read_temp()` → (ctypes into vendor lib **or** `ethtool -m` **or** a sysfs module attr) → **ioctl / sysfs read** → **mlx5 driver** → **I2C sideband** controller → transceiver **EEPROM DDM page** → temperature sensor register → value scaled per the MSA spec and returned. The key insight: it's a **sideband (I2C)** access, independent of the data path, which is _why_ you can read it even when the link is down. See [[Diagrams & Visual Maps]] #10.

> [!question] NRZ → 200G PAM4: what happens to error budget and FEC?
> PAM4 packs 2 bits/symbol into 4 amplitude levels → **3 stacked eyes**, each ~1/3 the vertical margin of NRZ's single eye → ~**9.5 dB** worse SNR budget, so raw BER is orders of magnitude higher _by design_. Consequence: **RS-FEC is mandatory** (NRZ could sometimes run FEC-less; PAM4 cannot), tuning/equalization matters far more, and you now _monitor pre-FEC BER as the real health metric_ because the raw link is expected to be errory and FEC is doing heavy lifting. This is the crux of why C4 diagnostics got harder at 200G/lane.

> [!question] What can an eye diagram tell you that a BER number can't? When each?
> BER is a scalar outcome — _how many_ errors. The **eye** shows the _shape and cause_: vertical closure = amplitude/SNR problem (loss, bad optic), horizontal closure = jitter/timing (clock, reflections), asymmetry between PAM4 eyes = level/equalization issue. Use **BER** for pass/fail and trending (cheap, always-on); use the **eye** when you need to _diagnose why_ a marginal link is marginal or to see it degrading _before_ BER moves.

> [!question] Counters say errors, link says healthy, customer says slow — reconcile three sources that disagree.
> They measure different things and different _times_. Reconcile by: (1) **Timescale** — counters may be lifetime/latched (old event); check _rate_ and clear/re-observe. (2) **Layer** — "link healthy" (post-FEC, current) can coexist with historical pre-FEC errors _and_ a performance problem that isn't physical at all (congestion, NUMA, PCIe downtrain). (3) **Correlate** — align counter timestamps with the customer's slow window; if errors don't coincide, the slowness is elsewhere (go to [[C3 - Fabric Behavior Under Load]]/[[C5 - Linux as the Debug Surface]]). The senior move: don't trust any single source — establish _what each counter actually counts, over what window_, then find the one story that fits all three.

## Deep dive — Optics failure modes & counter signatures

Diagnosing a degrading transceiver is root-causing a flaky dependency purely from its telemetry signature — a skill you already have. Rising Rx-power variance, temperature creep, and **pre-FEC BER** climbing on one lane while post-FEC still reads clean is a service that's degrading but hasn't thrown an error yet: the **DDM/DOM** pages are the module's `/metrics` endpoint, a **link flap** is a pod crash-looping, and "every dashboard green but the link is dying" is the same "all green but users are slow" you've chased in production.

> [!tip] The whole game here is _counter → root cause_ before the link hard-fails. A hard-down link is trivial to detect and useless to a customer running a 100k-GPU job. The differentiator is calling the bad module while it's still passing traffic.

### The leading-indicator chain (the one timeline to internalize)

Physical degradation propagates up a fixed ladder, and each rung is a different counter that moves _in this order_:

1. **Raw eye margin shrinks** — the analog symptom. Visible on the **eye** (vertical or horizontal closure) before any error counter moves.
2. **Pre-FEC BER rises** — first _numeric_ leading indicator. The wire is now making errors; nobody downstream has noticed.
3. **FEC correction budget gets consumed** — **RS-FEC** corrected-symbol/corrected-codeword counts climb. This is the single most useful trend counter you have: it's proportional to how hard FEC is working, and it moves _smoothly_ while post-FEC is still flat.
4. **Post-FEC (uncorrectable) errors appear** — the cliff. Corrected-codeword rate saturates FEC's budget → uncorrectable codewords → CRC/symbol errors escape to the MAC layer. By now you're already losing frames.
5. **Link flap** — the link partner declares loss of sync, retrains (LTSSM/PMD resync), and traffic stalls during each renegotiation.
6. **Link down** — persistent loss of lock; the port is out of the fabric.

> [!info] Steps 1–3 are silent to everyone who only watches "is the link up?" The senior instinct is to alert on the **FEC-corrected-symbol _rate_ and its slope**, not on post-FEC errors — post-FEC is a lagging, cliff-shaped signal. Watching post-FEC is watching the smoke detector; watching pre-FEC trend + FEC budget is smelling the wiring.

### Failure taxonomy → counter signature

Each mechanism leaves a _distinguishable_ fingerprint across DDM analog telemetry (Rx/Tx optical power, laser bias current, module temperature, supply voltage) and the FEC/BER/eye stack. This mapping is the core of the section.

| Failure mode                                                             | DDM / analog signature                                                                                                                           | FEC / BER / eye footprint                                                                                          | Tell-tale that isolates it                                                                                                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dirty / contaminated connector** (dust, oil, a bad mate)               | **Rx power drops** (insertion loss at the ferrule); **Tx power normal**; bias & temp normal                                                      | Pre-FEC BER up; eye closes **vertically** (amplitude/SNR loss)                                                     | Step-change _at a mate/reseat event_; a clean-and-reseat **recovers Rx power fully**. Tx-normal-but-Rx-low points at _this end's receive path or the far Tx_                       |
| **Laser bias-current drift / aging**                                     | **Bias current creeps up over weeks** while **Tx power sags** (the control loop pushes harder to hold output, then loses); temp may rise locally | Pre-FEC BER slowly rises on the far end's Rx; degradation is **monotonic, not event-driven**                       | Long-horizon trend on _bias vs Tx power_ — the classic end-of-life laser curve. No reseat helps. This is the "replace before it dies" case                                         |
| **Bent / macro-bend fiber** (over-tight bend radius, pinched patch cord) | **Rx power down** (bend loss), often wavelength-dependent; Tx normal                                                                             | Pre-FEC BER up; vertical eye closure                                                                               | Persistent (not event-driven), tied to a _physical routing change_; flexing/rerouting the cable moves the number. No amount of module swapping fixes it                            |
| **Thermal runaway** (blocked airflow, failed TEC/heatsink, hot aisle)    | **Module temperature climbs**; bias current tracks temperature; Rx/Tx wander                                                                     | BER rises _with_ temperature; flaps **correlate to thermal cycles** (time-of-day, load spikes)                     | Overlay flap timestamps on the temp trace — they line up. Cooling the module (airflow fix) _reverses_ it. See [[D3 - Power and Cooling as Network Constraints]]                    |
| **Marginal receiver / CDR** (weak photodiode, failing clock-recovery)    | Rx power may read **fine**; voltage may show noise                                                                                               | High BER **despite adequate Rx power**; eye closes **horizontally** (jitter/timing) or PAM4 eyes go **asymmetric** | The diagnostic paradox: _"enough light, still errors."_ Adequate Rx + high BER + horizontal/asymmetric eye = the module's receive silicon, not the fiber. Swap-the-module confirms |
| **Supply / voltage fault** (PDN sag, bad regulator)                      | **Voltage rail out of spec**; bias/Tx jitter follows it                                                                                          | Broadband BER rise, often across _all_ lanes of a module at once                                                   | _All lanes degrade together_ + voltage excursion → power, not optics. Distinguishes a module/board power fault from a single-lane optical fault                                    |

> [!tip] The two orthogonal axes that crack most cases: **(a) Rx power normal vs low** — low Rx ⇒ _loss in the path_ (dirty connector, bent fiber, far-end Tx); normal Rx with high BER ⇒ _this end's receiver/CDR_. **(b) Eye closure direction** — **vertical** ⇒ amplitude/SNR (loss, aging laser, dirty optic); **horizontal** ⇒ jitter/timing (CDR, reflections, clock); **PAM4 eye asymmetry** ⇒ level/equalization. Two counters, and you've already partitioned the whole taxonomy.

### AECs / DACs vs optical modules — different failure physics

Not every "link" is an optic, and the copper interconnects fail differently — know which telemetry even exists:

- **DAC** (**Direct Attach Copper**) — passive twinax. No laser, no photodiode, so **there is no optical DDM to read** — no Rx/Tx power, no bias. Failures are mechanical/electrical: crimp/connector damage, kinked conductor, bad seating. Signature lives almost entirely in **pre-FEC BER + eye + link-flap counters**, not analog optics. Reach is short (~a couple of metres) — a DAC "degrading" is usually damage or a marginal channel, not aging.
- **AEC** (**Active Electrical Cable**) — copper with **retimers/CDRs** baked into the ends (Astera Labs, Credo territory in the primer's signal-integrity row). It has _active silicon_ — so it can have **firmware, thermal, and per-side eye/BER telemetry** a DAC lacks, and it can fail like a tiny transceiver (retimer overheating, FW bug) while still being copper. Diagnose it with the retimer's eye/BER registers, not optical power.
- **Optical module** — the full DDM analog surface above. The _only_ class where "Rx power" is a meaningful counter.

> [!info] First triage question on any degrading link: **what medium is this — DAC, AEC, or optics?** It decides which counters even exist. Reaching for "check Rx power" on a DAC is a category error, and it wastes the expensive minutes during a live job.

### CPO changes the _economics_ of the diagnosis

With **co-packaged optics** (Spectrum-6, primer §7) the optical engine is inside the switch package — there is **no pluggable module to swap**. That inverts the cost model:

- **Pluggable era:** cheap to be wrong. Suspect a module → swap it (a few minutes, a spare from the shelf) → confirm by substitution. Diagnosis could be _sloppy_ because remediation was cheap.
- **CPO era:** field-replaceability collapses to the **package/board** — a bad optic can mean a **board or switch RMA**, not a 2-minute faceplate swap. "Swap to confirm" stops being a free move. So the burden shifts onto **isolating the fault from counters alone** — proving _which lane, which engine, and that it's the optic and not the fiber/far-end_ — **before** anyone pulls a switch out of a live fabric. CPO is exactly why this section matters: it makes counter-only root-cause the _only_ affordable path. Thermal coupling also tightens (optics now share the ASIC's thermal envelope), which raises the stakes on the thermal-runaway signature above — see [[D3 - Power and Cooling as Network Constraints]].

### How you isolate a bad module from counters _before_ it hard-fails

The senior workflow, cheapest-and-most-diagnostic first (this is the [[C7 - The Actual Toolchain]] telemetry loop applied):

1. **Establish the trend, not the snapshot.** One BER reading is noise. Pull **pre-FEC BER and FEC-corrected-symbol rate over time** per lane — a _rising slope_ is the signal. (Mind the register discipline above: clear-on-read and latched bits will lie to a naive poller.)
2. **Localize the lane.** Multi-lane modules fail one lane first. Per-lane pre-FEC + per-lane eye isolates _which_ lane, which already narrows mechanism (single lane ⇒ optical/connector; all lanes ⇒ power/thermal/module-wide).
3. **Read the analog DDM and classify with the two axes.** Rx-normal-vs-low and eye-closure-direction (table above) partition connector/fiber vs receiver vs laser vs thermal vs power.
4. **Correlate against time and environment.** Overlay flap/error timestamps on temperature and load. Thermal and congestion-induced marginality both hide here — a link that only errors under load may be a _power/thermal_ limit, not a bad optic (hand off to [[C3 - Fabric Behavior Under Load]] to rule out congestion masquerading as a physical fault).
5. **Confirm cheaply where you still can.** Clean-and-reseat (recovers a dirty connector), reroute (moves a bent-fiber number), check the far-end Tx (their laser can be your Rx problem). On CPO, these non-destructive tests are _most_ of what you have left before an RMA decision.
6. **Call it before the cliff.** The whole point of steps 1–5: schedule the replacement while the module is still _correcting_ (pre-FEC rising, post-FEC clean), not after uncorrectable errors are already dropping frames from a running training step.

> [!question] A module shows **Rx power in spec but pre-FEC BER climbing** on one lane. Which failure modes fit, which are excluded, and what's your next reading?
> Rx power in range makes gross attenuation less likely but does **not** exclude connector contamination, reflections, dispersion, transmitter quality, receiver/CDR, or equalization faults. Next inspect per-lane eye/margin, far-end transmit telemetry, corrected-codeword trend, and swap/loopback evidence where supported. Treat eye shape as a clue, not a unique cause.

> [!question] You have **pre-FEC BER**, **FEC-corrected-symbol rate**, and **post-FEC (uncorrectable) errors**. Which do you alert on to catch a dying laser weeks early, and why not the others?
> Alert on the **FEC-corrected-symbol _rate_ and its slope** (with pre-FEC trend as backup). It's a smooth, early, proportional measure of how hard FEC is working. Pre-FEC BER is early too but noisier; post-FEC is a **lagging, cliff-shaped** signal — by the time it moves you're already dropping frames. A dying laser (bias creeping up, Tx sagging) shows as a slow rise in corrected-symbol rate long before the post-FEC cliff.

> [!question] Same degradation signature on a **DAC**, an **AEC**, and an **optical module** — how does your diagnostic path differ for each?
> **DAC:** no optical DDM exists — work pre-FEC BER + eye + flap counters + physical inspection (crimp/seating/kink); it's mechanical. **AEC:** interrogate the **retimer's** per-side eye/BER and check FW/thermal — it fails like active silicon, not passive copper. **Optical module:** use the full DDM analog surface (Rx/Tx power, bias, temp, voltage) with the two-axis classification. First move on any of them is naming the medium, because it decides which counters are even real.

## Related

[[C3 - Fabric Behavior Under Load]] · [[C5 - Linux as the Debug Surface]] · [[C7 - The Actual Toolchain]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]

## Primary sources

- [NVIDIA Spectrum SN6000 specifications](https://networking-docs.nvidia.com/sn6000hw/specifications)
- [NVIDIA Spectrum-X Photonics announcement](https://nvidianews.nvidia.com/news/nvidia-spectrum-x-co-packaged-optics-networking-switches-ai-factories/)
- [PCI-SIG PCI Express specifications overview](https://pcisig.com/pci-express-6.0-specification)
