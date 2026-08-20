---
title: "C5 · Linux as the Debug Surface"
tags:
  - nvidia
  - networking
  - diagnostics
  - cluster-c5
  - interview-prep
budget: ~6h
priority: core
---

# C5 · Linux as the Debug Surface

_They will probe this. ~6h._ Part of [[00 - Networking Diagnostics MOC]]. Pairs with [[Diagrams & Visual Maps]] #11. Do alongside [[C2 - Data Movement and RDMA]].

> [!abstract] TL;DR
> Every counter in C4, every tool in C7, and every line of Python in C6 reaches the hardware through **Linux** — through a small set of kernel seams (sysfs, `ioctl`, `mmap` of device registers, vfio) that trade **safety against speed**. This note is the operating surface: the handful of tools worth knowing (and what each one _reveals_, not just what it prints), the **NUMA/PCIe placement** checklist that catches the most common "60% of line rate" host bug, the interrupt and memory paths a NIC actually runs on, the mlx5 driver stack, and the discipline for the case that defines the job — **`dmesg` empty, counters clean, and the customer is still right.** If you remember one thing: absence of evidence at one layer redirects the search; it does not close the case.

**Where you are:** Technical Track · 15 of 22 — **Prerequisites:** [[C2 - Data Movement and RDMA|C2]], [[C4 - Physical Layer and Sideband|C4]] — **Next:** [[C6 - Python as a Systems Language|C6]]

> [!question] Why you care (from your world → this world)
> You already debug distributed systems from the OS down: `perf`, `strace`, `/proc`, CPU affinity, "is this a tail-latency problem the mean is hiding?" That instinct **is** the job here — only the device on the other side of the syscall is a 400G NIC instead of a socket, and the "slow" you're chasing is a stalled `AllReduce` across a training cluster instead of a slow API. The skills transfer almost one-to-one: NUMA placement, IRQ affinity, and huge pages are the same knobs; the userspace↔kernel seam where you'd write a probe is the exact seam a diagnostics tool lives on. What's new is _which_ registers matter and _which_ counters lie — and that the customer reporting "slow" is often right even when your first three commands come back clean. This note gives you the map of that surface so C6 (the language) and C7 (the toolchain) have somewhere to stand.

## The skim path

- **The seam** — a diagnostics tool reaches hardware through sysfs / `ioctl` / `mmap`-BAR / vfio; these are ranked by **safety vs speed** (Diagram 1). Know all four and their tradeoffs.
- **The placement bug** — a NIC hangs off one socket's PCIe root complex; a buffer on the _other_ socket taxes every DMA across the inter-socket link (Diagram 2). This is the most common host-side "why only 60% of line rate?"
- **The tools** — a small kit (`perf`, `ftrace`/`bpftrace`, `strace`, `ethtool`, `lspci`, `dmesg`, `/proc/interrupts`, `mpstat`), each chosen for what it _reveals_. Reference callout below; per-tool detail in a collapsible.
- **The paths under the NIC** — the interrupt path (IRQ/RSS/NAPI/coalescing) and the memory path (huge pages/pinning/IOMMU) are collapsed reference; open them when you need the mechanism.
- **The mlx5 stack & bypass** — driver/firmware/userspace-library version compatibility is a classic field bug; kernel-bypass (DPDK/XDP/`io_uring`) and RDMA are two answers to the same "software is in the way" problem.
- **The senior move** — `dmesg` empty, counters clean, customer still right: reframe (p99 not mean), look above the NIC, look at timescales counters hide.

## Learn it

### The seam your tool sits on (start here)

A diagnostics tool is a userspace program that has to read (and sometimes write) device state living on the far side of the kernel. Linux offers several doorways from your process down to the NIC's registers, and choosing among them **is** the first design decision of any tool you build — it's the same choice C6 opens with. They line up on two axes: **safety** (can I hang the device or race the driver?) and **speed/access** (how fast, and how much can I see?).

Expanding the seams: **sysfs** is a virtual filesystem of device attributes (`/sys/class/...`); **procfs** (`/proc`) exposes process/kernel state; **debugfs** is a driver's debug dumping ground; **character devices** are `/dev/...` nodes you open like files; **`ioctl`** (I/O control) is a driver-mediated "do this specific thing" call on such a node; **`mmap` of a BAR** (Base Address Register — a PCIe device's memory-mapped register window) maps the device's registers straight into your process's address space for direct MMIO (Memory-Mapped I/O); **`uio`** (Userspace I/O) and **`vfio`** (Virtual Function I/O) give userspace drivers direct device access, and vfio adds **IOMMU** (I/O Memory Management Unit) protection so a stray DMA can't corrupt arbitrary memory.

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    PY["Python diagnostics tool<br/>(userspace process)"]

    subgraph US["Userspace doorways — ranked safe → fast"]
        SYS["sysfs / procfs / debugfs<br/>read text attrs<br/>SAFEST · portable · slow (string parse)<br/>only what the driver publishes"]
        IOC["ioctl on char device<br/>driver-mediated · safe-ish<br/>device-specific request codes"]
        VF["vfio (userspace driver)<br/>direct MMIO + IOMMU guard<br/>fast · clean ownership · some setup"]
        MM["mmap the BAR (raw MMIO)<br/>FASTEST · full register access<br/>DANGEROUS: can hang device,<br/>races the driver, needs privilege"]
        LIB["vendor lib via ctypes/cffi<br/>reuses tested register maps<br/>portable across silicon revs"]
    end

    subgraph K["Kernel"]
        MLXC["mlx5_core (PCI / HW)"]
        MLXIB["mlx5_ib (RDMA verbs)"]
        NET["netdev path"]
    end

    NIC["NIC hardware registers<br/>(ConnectX / BlueField)"]

    PY --> SYS
    PY --> IOC
    PY --> VF
    PY --> MM
    PY --> LIB
    LIB -.-> IOC

    SYS --> MLXC
    IOC --> MLXC
    NET --> MLXC
    MLXIB --> MLXC
    VF ==> NIC
    MM ==> NIC
    MLXC --> NIC

    classDef safe fill:#1b4d3e,stroke:#7fd1ae,color:#eafff5;
    classDef fast fill:#5a1e1e,stroke:#f2a6a6,color:#ffecec;
    classDef mid fill:#3a3a5a,stroke:#a6b0f2,color:#eef0ff;
    class SYS safe;
    class MM fast;
    class IOC,VF,LIB mid;
```

</div>

Read the diagram two ways. **Down the safe lane** (green): sysfs is the friendliest — a text read, portable, hard to break — but it's slow and only shows what the driver _chose_ to publish. **Down the fast lane** (red): `mmap`-ing the BAR is direct MMIO, fastest and total-access, but it can hang the device, races the live driver, and needs privilege. **vfio** is the grown-up version of the fast lane: same direct access with IOMMU protection and clean ownership. And the pragmatic default (C6's recommendation) is the **vendor library via cffi** — reuse tested code and register maps rather than re-deriving them. The axes: safety (sysfs/vfio > raw mmap), speed (mmap/vfio > sysfs), portability (sysfs/vendor-lib > raw mmap). Notice everything funnels through **mlx5** on the way to silicon — which is why the next section matters.

### NUMA & affinity — the placement bug, mechanically

Now the single most common host-side reason a NIC delivers a fraction of line rate — and it's not a network fault at all, it's **where the memory lives.** A modern server is two (or more) CPU sockets, each with its own DRAM and its own PCIe root complex. **NUMA** (Non-Uniform Memory Access) means "which socket you're on changes how fast memory is." A NIC hangs off _one_ socket's root complex. If the buffer or the polling thread lands on the _other_ socket, every descriptor fetch, doorbell, and data DMA has to cross the **inter-socket interconnect** — Intel's **UPI** (Ultra Path Interconnect, formerly **QPI**, QuickPath Interconnect) or AMD's Infinity Fabric.

<div style="overflow-x:auto;">

```mermaid
flowchart LR
    subgraph S0["Socket 0"]
        CPU0["CPU 0"]
        RC0["PCIe root complex"]
        NIC["NIC<br/>(DMA engine + doorbell)"]
        CPU0 --- RC0
        RC0 === NIC
    end

    subgraph S1["Socket 1"]
        CPU1["CPU 1"]
        DRAM1["DRAM 1<br/>← buffer lives HERE (wrong)"]
        CPU1 --- DRAM1
    end

    NIC -. "every descriptor fetch,<br/>doorbell, data DMA" .-> UPI
    UPI["UPI / QPI link<br/>lower BW · higher latency · SHARED"]
    UPI -. "crosses to reach buffer" .-> DRAM1

    DRAM1 -. "DMA completions<br/>stall on the far hop" .-> NIC

    RES["RESULT: NIC stalls waiting on completions<br/>→ effective throughput drops<br/>→ latency variance rises"]
    UPI --> RES

    FIX["FIX: numactl pins buffer + polling<br/>thread to the NIC's LOCAL node (socket 0);<br/>lstopo/hwloc shows the map"]
    RES -.-> FIX

    classDef bad fill:#5a1e1e,stroke:#f2a6a6,color:#ffecec;
    classDef good fill:#1b4d3e,stroke:#7fd1ae,color:#eafff5;
    classDef link fill:#4a3a1e,stroke:#f2d6a6,color:#fff7ea;
    class DRAM1,RES bad;
    class FIX good;
    class UPI link;
```

</div>

The mechanism, said out loud (this is the answer they want — not "it's slower"): the NIC's DMA engine reads and writes buffers through its **local** root complex on socket 0. If the buffer physically lives in socket 1's DRAM, every transfer adds a hop across a link that has **less bandwidth, more latency, and is shared with all other cross-socket traffic.** You've inserted a slower link into the critical data path, so the NIC stalls waiting on DMA completions → effective throughput drops and latency variance rises. The fix is placement, not tuning: `numactl` pins memory and CPU to the NIC's local node; `lstopo` (from hwloc) draws the topology so you can see which node that is. This host-side "fabric or placement?" fork is the same one C3 and D2 run from the network side. See [[Diagrams & Visual Maps]] #11.

### The tool kit — what each one _reveals_

> [!info] Reference — the eight-tool kit (what to reach for)
> - **`perf`** — CPU-time truth: `stat` for hardware counters (cycles, cache, context switches), `record`/`top` for where CPU time goes.
> - **`ftrace` / `bpftrace` (eBPF)** — trace kernel functions/events. **eBPF** (extended Berkeley Packet Filter) = safe, programmable, low-overhead in-kernel probes; the way to catch microbursts.
> - **`strace`** — the syscalls a process makes (spot per-op syscalls that shouldn't be on a fast path).
> - **`ethtool`** — `-S` NIC stats, `-m` module DDM (temps/power), `-i` driver/firmware version, `-k` offloads, `-c` coalescing.
> - **`lspci -vvv`** — PCIe link **capability vs negotiated** width/speed, AER, MSI-X.
> - **`dmesg`** — kernel/driver/hardware messages (link up/down, resets, AER).
> - **`/proc/interrupts`** — per-CPU IRQ counts (is one core doing all the NIC work?).
> - **`mpstat` / `sar`** — per-CPU utilization / historical system activity.

> [!note]- Per-tool detail — the reveal behind each command
> The point isn't the flag, it's the question each tool answers:
> - **`perf stat`** tells you whether the CPU is stalled on cache/branches vs genuinely busy; **`perf top`** shows if you're burning time in the driver, in softirq, or in your own parse loop.
> - **`ftrace`** is the built-in function tracer (no compile step); **`bpftrace`** lets you write a one-liner probe ("histogram of time between NIC IRQs") that runs safely in-kernel — this is how you see events that never move a lifetime counter.
> - **`strace`** exposes the syscall-per-operation antipattern: if a "fast path" is doing a `read()`/`write()` per packet, you'll see it here, and that's a design bug, not a tuning one.
> - **`ethtool -S`** is the driver's stats view (convenient, but a _view_ — see the counter-trust talking point); **`ethtool -m`** reads the transceiver's DDM (Digital Diagnostics Monitoring) — Rx power, bias, temperature — the same optical plane C4 lives in; **`ethtool -i`** is your first stop for the version-skew bug.
> - **`lspci -vvv`** is the single highest-value first command for "slow NIC": it shows **negotiated** link width/speed against **capability**, so a x16 card that trained at x4 (PCIe downtrain) is caught in one line.
> - **`dmesg`** is the hardware's own diary — link flaps, resets, AER (Advanced Error Reporting) corrected/uncorrected events — but note that _empty_ `dmesg` is a real (and misleading) state, see the last talking point.
> - **`/proc/interrupts`** answers "is one core doing all the NIC work?" at a glance; **`mpstat -P ALL`** confirms it as CPU utilization; **`sar`** gives you the historical version when the incident is already over.

### The interrupt path & the memory path (under the NIC)

Two kernel subsystems sit directly under a high-rate NIC and shape whether it keeps up. They're reference material — collapsed here — but you should be able to name the mechanism when a `perf` profile points at them.

> [!note]- Interrupt path — IRQ affinity, RSS, coalescing, softirq, NAPI
> When a packet arrives the NIC raises an interrupt; at line rate, naïve interrupt-per-packet would melt a core. The kernel's defenses:
> - **IRQ affinity** — which core services the NIC's interrupts (`/proc/interrupts` shows the current spread; a single hot core is a classic misconfiguration).
> - **RSS** (Receive Side Scaling) — the NIC hashes flows across multiple receive queues, each steered to a different core, so one 400G stream doesn't pin one CPU.
> - **Interrupt coalescing** — batch several completions into one IRQ (`ethtool -c`): less CPU, but added latency. A latency-sensitive workload wants it low; a throughput one wants it higher.
> - **softirq** — the deferred "bottom half" where the kernel does the heavy network processing after the interrupt returns; **`perf` showing 40% in softirq means the box is drowning in bottom-half work** (interrupt storm or bad batching).
> - **NAPI** (New API) — under load the driver switches from interrupts to **polling**, draining many packets per poll to avoid an interrupt storm entirely. NAPI + RSS + right-sized coalescing is the healthy combination.

> [!note]- Memory path — huge pages, pinning, IOMMU-mapped DMA
> RDMA and high-rate DMA need memory the hardware can reach directly and predictably:
> - **Huge pages** (2 MB / 1 GB instead of 4 KB) shrink the number of page-table entries a large buffer needs, cutting **TLB** (Translation Lookaside Buffer — the CPU's virtual→physical address cache) misses during big DMA. Fewer misses → less stall.
> - **Page pinning** — RDMA **MRs** (Memory Regions, from C2) must stay put in physical RAM so the NIC can DMA to them; the pages are pinned (locked) so the kernel can't swap or move them mid-transfer.
> - **DMA-able memory** must be physically contiguous or **IOMMU**-mapped, so the device's view of an address resolves to the right physical page. vfio's IOMMU protection (Diagram 1) is the safe way to hand such memory to a userspace tool.

### The mlx5 world

The NVIDIA/Mellanox driver stack, because every doorway in Diagram 1 lands on it: **`mlx5_core`** (PCI and hardware layer), **`mlx5_ib`** (the RDMA/InfiniBand verbs side), plus the netdev path for ordinary Ethernet. Userspace rides on **DOCA-OFED / MLNX_OFED** (the OpenFabrics Enterprise Distribution — `libibverbs` and the vendor tools). The field-critical rule: **firmware ↔ driver ↔ userspace-library versions must be compatible.** A skew among the three is a classic, maddening field bug — it can produce wrong readings or crashes rather than a clean error, and it's the first thing `ethtool -i` and `mlxfwmanager` help you rule in or out.

### Kernel bypass, conceptually

> [!note]- DPDK, XDP, io_uring — and why RDMA is a different answer
> All of these exist because, on a fast path, **software (and the kernel) is the bottleneck.** Three families attack it without leaving the packet model:
> - **DPDK** (Data Plane Development Kit) — a userspace **poll-mode driver**: the kernel is bypassed entirely and userspace spins on the NIC queues.
> - **XDP** (eXpress Data Path) — run an **eBPF** program at the driver's earliest hook, dropping/redirecting packets before the stack ever sees them.
> - **`io_uring`** — batch and async-ify syscalls so the per-op kernel-crossing cost collapses.
> - **RDMA is a _different answer to the same problem_**: instead of a faster software packet path, it offloads the entire transport to the NIC and removes software from the data path altogether (C2). Same motivation — "get the CPU/kernel out of the way" — opposite strategy. This is 00's "fast paths reduce visibility" in concrete form: the faster the path, the fewer counters it leaves behind, which is exactly why C7's counter fusion and this note's placement checks matter.

### Containers

> [!note]- Giving a container raw device access — and what breaks
> Diagnostics increasingly run in containers, and hardware access there has sharp edges:
> - **cgroups** (control groups) enforce the resource limits; the tool may need memlock/hugepage limits raised to pin MRs.
> - **Device passthrough** — you must expose the actual device nodes (`/dev/infiniband/*`, `/dev/mst/*`) into the container, or `ibv_open_device` simply finds nothing.
> - **Privilege** — MMIO and `ioctl` need capabilities; prefer targeted caps (`CAP_SYS_ADMIN` where truly required) plus device mounts over a blanket `--privileged`.
> - The subtle killer is again **version skew**: the container's userspace libs must match the _host's_ driver/firmware, or you get wrong results inside an otherwise "working" container.

## Answer for yourself (talking points)

> [!question] NIC delivers 60% of line rate. Ordered checklist, and what each step eliminates.
> (1) **`lspci -vvv` link status vs capability** — is PCIe trained at full width/gen? → eliminates the single most common cause (PCIe downtrain/bottleneck). (2) **NUMA placement** (`lstopo`, is the buffer/IRQ on the NIC's local socket?) → eliminates cross-socket penalty. (3) **IRQ affinity / RSS / coalescing** (`/proc/interrupts`, `ethtool`) → eliminates single-core saturation. (4) **`ethtool -S` + IB counters** for pause/ECN/errors → eliminates congestion/physical loss. (5) **MTU / message size / regime** — are you small-message bound? → eliminates a benchmarking artifact. (6) **firmware/driver/OFED versions** → eliminates a mismatch/regression. Cheapest & most-common first.

> [!question] The actual _mechanism_ by which NUMA misplacement costs bandwidth.
> Not "it's slower" — the mechanism: the NIC's DMA engine reads/writes buffers via its **local PCIe root complex** on socket 0. If the buffer physically lives in socket 1's DRAM, every descriptor fetch, doorbell, and data DMA must traverse the **inter-socket interconnect (UPI/QPI)**, which has lower bandwidth and higher latency than the local path and is _shared_ with all cross-socket traffic. So you add a hop with less bandwidth to the critical data path → the NIC stalls waiting on DMA completions → effective throughput drops and latency variance rises. Fix: pin the buffer and the polling thread to the NIC's local NUMA node. See [[Diagrams & Visual Maps]] #11.

> [!question] Read a device register from Python — enumerate every path with tradeoffs.
> (1) **sysfs attribute** — read a text file; _safest, most portable_, but only exposes what the driver chose to publish, and it's slow (string parse). (2) **ioctl on the char device** — driver-mediated, safe-ish, but device-specific and needs the right request codes. (3) **`mmap` the BAR (via `/sys/.../resource` or vfio)** — direct MMIO, _fastest, full access_, but _dangerous_ (can hang the device, races with the driver, needs privilege). (4) **vfio** — like mmap but with **IOMMU protection** and clean ownership; safest of the direct options, some setup cost. (5) **vendor lib via ctypes/cffi** — reuse tested code + register maps, portable across silicon revs, but adds a dependency and FFI boundary. Axes: safety (sysfs/vfio > mmap-raw), speed (mmap/vfio > sysfs), portability (sysfs/vendor-lib > raw mmap). See [[C6 - Python as a Systems Language]].

> [!question] `perf` shows 40% of time in softirq. What does that tell you? Next command?
> 40% in softirq = the kernel is spending huge effort on **deferred interrupt / network bottom-half** processing — likely an **interrupt storm** or poor NAPI batching (too many small packets/IRQs, coalescing off, or RSS funneling everything to one core). **Next:** `cat /proc/interrupts` to see if one CPU owns all NIC IRQs (affinity problem), and `ethtool -c` to check coalescing, then `ethtool -S` for packet-rate/queue stats. If it's genuine high packet rate, tune coalescing/RSS; if it's one core, fix IRQ affinity.

> [!question] Is a bug in firmware, driver, or your own tool? What experiment isolates each?
> **Bisect by layer.** (1) Reproduce with a **known-good reference tool** (e.g., `mlxlink`, `ib_write_bw`) — if it also fails, the bug isn't in _your_ tool. (2) Check **versions**: does it appear only after a firmware or driver bump? Roll one back independently (FW via `mlxfwmanager`, driver/OFED separately) — whichever change makes it vanish localizes it. (3) Read **the same register two ways** (your tool vs vendor lib vs sysfs) — divergence means your tool's parsing; agreement means it's below you. (4) Check `dmesg`/AER for driver/HW complaints. The discipline: change **one layer at a time** and keep a known-good baseline.

> [!question] `ethtool` counters vs driver counters vs hardware counters — which do you trust, when do they diverge?
> **Hardware counters** are ground truth for what the silicon saw. **Driver counters** may aggregate/derive from HW and can lag or reset on driver reload. **`ethtool -S`** surfaces driver-exposed stats — convenient but a _view_, subject to the driver's interpretation and naming. They diverge when: the driver resets on reload (HW keeps counting), counters are **clear-on-read** and something else read them, **wraparound** isn't handled, or the driver derives a stat differently than HW meant it. Trust HW counters for correctness; use ethtool for convenience but verify against HW when they disagree. (See clear-on-read trap in [[C4 - Physical Layer and Sideband]].)

> [!question] Give a container raw device access safely — what breaks if you don't?
> Mount the specific device nodes (`/dev/infiniband/uverbs*`, `/dev/mst/*`), grant only the **needed capabilities** (avoid blanket `--privileged` where possible), map hugepages if the tool pins memory, and match the container's userspace libs to the host **driver/firmware** versions. If you don't: `ibv_open_device` fails (no device node), MR registration fails (no lock-memory ulimit / hugepages), MMIO/ioctl is denied (missing caps), or — subtly — a **library/firmware version mismatch** inside the container gives wrong results or crashes. The version-skew failure is the nasty one.

> [!question] `dmesg` empty, counters clean, customer still right. Your approach.
> Trust the customer — the problem is real but _not where you've looked_. (1) Reframe: is "slow" a **latency** (tail) problem invisible to bandwidth counters? Measure p99, not mean. (2) Look **above the NIC**: NCCL/collective imbalance, a straggler rank, CPU/NUMA placement, GPU-side (`nvidia-smi`, DCGM), thermal throttling. (3) Look at **timescales counters hide**: microbursts and transient congestion that don't move lifetime counters — use eBPF/`bpftrace` or high-frequency sampling to catch them. (4) Compare against a **known-good baseline** run (`all_reduce_perf`) to localize which phase regressed. (5) Widen the aperture: it may be _systemic_ (a noisy neighbor, a slow link elsewhere in the ring) not local to this node. The senior move: absence of evidence at one layer redirects the search, it doesn't close the case.

## How this connects

- **← [[C2 - Data Movement and RDMA|C2]] and [[C4 - Physical Layer and Sideband|C4]] (counters):** C5 is the operating surface for both. C2's registered MRs and QP doorbells, and C4's pre-FEC BER / FEC / DDM counters, are all _read through_ the seams this note enumerates — sysfs, `ioctl`, `mmap`-BAR, vfio. When C4 says "read the counter," C5 is _how_.
- **← [[C3 - Fabric Behavior Under Load|C3]] and D2 (isolation):** the NUMA / PCIe-downtrain checklist here is the **host-side branch** of the same "fabric or placement?" isolation C3 and D2 run from the network side. A clean fabric with a mis-placed buffer looks exactly like a network problem until you check the socket.
- **→ [[C6 - Python as a Systems Language|C6]] (the seam, in code):** the userspace↔kernel seam of Diagram 1 is precisely where C6's Python tooling is _written_ — the safety/speed ranking here becomes C6's FFI-and-register-access decision.
- **→ [[C7 - The Actual Toolchain|C7]] (the tools that ride the surface):** `mlxlink`, `ibdiagnet`, `perfquery`, DCGM and the rest all reach hardware through the exact doorways in Diagram 1; C7 fuses their four counter planes into a link-health verdict on top of this surface.
- **↑ [[00 - Networking Diagnostics MOC|00]] (the thesis):** "`dmesg` empty, counters clean, customer still right" operationalizes 00's claim that _every layer can produce "slow"_ — and that a diagnostician's job is ordered isolation, not first-command closure.

## Relation map

```mermaid
flowchart LR
    C2["C2 · RDMA<br/>QP/MR registers"] -->|read through| C5
    C4["C4 · Physical layer<br/>BER/FEC/DDM counters"] -->|read through| C5
    C3["C3 · Fabric under load<br/>fabric-vs-placement"] -->|host-side branch| C5
    C5["C5 · Linux debug surface<br/>the seams + placement"]
    C5 -->|seam written in| C6["C6 · Python<br/>as a systems language"]
    C5 -->|tools ride the surface| C7["C7 · The actual toolchain"]

    classDef here fill:#3a3a5a,stroke:#a6b0f2,color:#eef0ff;
    class C5 here;
```

> [!question] Check yourself
> Cover the note and answer aloud:
> 1. Name the four kernel doorways from a Python tool to a NIC register, and rank them safety-vs-speed. Which is the pragmatic default, and why?
> 2. State the NUMA-misplacement mechanism in one breath — not "it's slower," the actual reason bandwidth drops.
> 3. Your first command for a NIC stuck at 60% of line rate is `lspci -vvv`. What exactly are you comparing, and what does a mismatch mean?
> 4. `perf` shows 40% in softirq. What's happening, and what are your next two commands?
> 5. `dmesg` empty, `ethtool -S` clean, customer insists it's slow. Give three places you look next and the timescale/aperture reason for each.
> 6. Why does a mismatched firmware/driver/OFED trio produce _wrong answers_ rather than a clean error, and which command rules it in?

## Related

[[C2 - Data Movement and RDMA]] · [[C4 - Physical Layer and Sideband]] · [[C6 - Python as a Systems Language]] · [[C7 - The Actual Toolchain]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]

**← Previous:** [[C4 - Physical Layer and Sideband|C4]] · **Next:** [[C6 - Python as a Systems Language|C6]] →
