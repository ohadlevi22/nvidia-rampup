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

## Learn it

### Tooling (know what each _reveals_)

- **`perf`** — `stat` (counters: cycles, cache, context switches), `record`/`top` (where CPU time goes).
- **`ftrace` / `bpftrace` (eBPF)** — trace kernel functions/events; eBPF = safe, programmable, low-overhead probes.
- **`strace`** — syscalls a process makes (spot per-op syscalls that shouldn't be on a fast path).
- **`ethtool`** — `-S` NIC stats, `-m` module DDM (temps/power), `-i` driver/firmware version, `-k` offloads.
- **`lspci -vvv`** — PCIe link _capability vs negotiated_ width/speed, AER, MSI-X.
- **`dmesg`** — kernel/driver/hardware messages (link up/down, resets, AER).
- **`/proc/interrupts`** — per-CPU IRQ counts (is one core doing all the NIC work?).
- **`mpstat` / `sar`** — per-CPU utilization / historical system activity.

### NUMA & affinity

Node locality matters: a NIC hangs off one socket's PCIe root complex. If the buffer/thread is on the **other** socket, every DMA and doorbell crosses the **inter-socket link (UPI/QPI)** — lower bandwidth, higher latency. `numactl` pins memory/CPU; `lstopo` (hwloc) shows the topology so you place the NIC's buffers on its local node. See [[Diagrams & Visual Maps]] #11.

### Interrupt path

**IRQ affinity** (which core services the NIC), **RSS** (spread flows across queues/cores), **interrupt coalescing** (batch IRQs — less CPU, more latency), **softirq** (deferred bottom-half work), **NAPI** (switch to polling under load to avoid interrupt storms).

### Memory

**Huge pages** (2 MB/1 GB) reduce **TLB** misses for large DMA/pinned buffers; **page pinning** for RDMA MRs; **DMA-able memory** must be physically contiguous / IOMMU-mapped.

### Userspace ↔ kernel seams (where your tool lives)

**sysfs** (device attrs), **procfs**, **debugfs** (driver debug), **character devices**, **`ioctl`** (device control), **`mmap` of BARs** (map device registers into your process), **`uio`/`vfio`** (userspace driver access; vfio adds IOMMU safety). _This is the exact seam your Python tooling sits on — know all the options and their safety tradeoffs._

### The mlx5 world

`mlx5_core` (PCI/HW), `mlx5_ib` (RDMA), plus the netdev side. Userspace: **DOCA-OFED / MLNX_OFED** (libibverbs, tools). Critical: **firmware ↔ driver ↔ userspace library versions must be compatible** — a mismatch is a classic field bug.

### Kernel bypass, conceptually

**DPDK** (userspace poll-mode NIC driver for packets), **XDP** (eBPF at the driver hook, early packet processing), **`io_uring`** (async syscall batching). **RDMA is a _different answer to the same problem_** — instead of a fast software packet path, it offloads the whole transport to the NIC and removes software from the data path entirely.

### Containers

**cgroups** (resource limits), **device passthrough** (expose `/dev/infiniband/*`, `/dev/mst/*` into the container), running a **privileged** diagnostic (needs `CAP_SYS_ADMIN`/`--privileged` or targeted caps + device mounts).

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

## Related

[[C2 - Data Movement and RDMA]] · [[C4 - Physical Layer and Sideband]] · [[C6 - Python as a Systems Language]] · [[C7 - The Actual Toolchain]] · [[Networking Diagnostics Glossary]] · [[Diagrams & Visual Maps]]
