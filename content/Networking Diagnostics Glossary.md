---
title: "Networking Diagnostics Glossary"
tags:
  - nvidia
  - networking
  - diagnostics
  - glossary
  - reference
  - interview-prep
last_validated: 2026-08-20
---

# Networking Diagnostics Glossary

The dictionary. Every acronym in the prep map, defined for fast recall. Part of [[00 - Networking Diagnostics MOC]]. Grouped by cluster so you can drill one area at a time.

> [!note] Read the definition, then say it back in your own words. Recall > recognition.

## Products & platforms (see [[C1 - The Fabric Map]])

| Term                          | What it is                                                                              | Why it matters                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **NVLink / NVSwitch**         | NVIDIA scale-up interconnect and switch fabric for GPU domains                          | Supports high-bandwidth GPU memory access and collectives; semantics and generation depend on the product |
| **NVL72**                     | A rack-scale system with 72 GPUs joined by NVLink/NVSwitch                              | A large scale-up domain; “one big GPU” is a useful analogy, not literal unified cache-coherent memory     |
| **InfiniBand (Quantum-X800)** | Scale-**out** switch fabric; node-to-node, message-semantic, lossless by design         | NVIDIA's premium AI fabric; SM-managed                                                                    |
| **Spectrum-6 / Spectrum-X**   | Scale-out **Ethernet** switch (200G/lane PAM4); Spectrum-X = Ethernet tuned for RDMA/AI | Ethernet option for AI; RoCE-based                                                                        |
| **Spectrum-XGS**              | Scale-**across** — datacenter-to-datacenter fabric                                      | Ties multiple DCs into one training domain                                                                |
| **ConnectX-9**                | SuperNIC — the network adapter (host NIC), RDMA/RoCE/IB engine                          | The endpoint your diagnostics inspect most                                                                |
| **BlueField-4 (DPU)**         | Data Processing Unit = Grace Arm cores + ConnectX-9 onboard                             | Runs an OS; offloads networking/storage/security from host                                                |
| **Rubin / Vera**              | Rubin = next-gen GPU; Vera = the paired Arm CPU                                         | Codesigned compute half of the platform                                                                   |
| **LinkX**                     | NVIDIA's cables and optical transceivers                                                | The physical layer you diagnose in C4                                                                     |
| **SuperNIC**                  | A NIC purpose-built for GPU east-west RDMA traffic at scale                             | vs a generic NIC: built for AI collectives                                                                |
| **DPU**                       | NIC that also runs its own compute/OS for infra offload                                 | Cloud providers isolate tenant infra here                                                                 |
| **Codesign**                  | HW+SW+network engineered together, not integrated after the fact                        | Marketing word; technically = shared roadmap, matched capabilities end-to-end                             |

## Software stack (see [[C1 - The Fabric Map]], [[C5 - Linux as the Debug Surface]])

| Term                             | Definition                                                                                                                                                                        |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **mlx5**                         | The Mellanox/NVIDIA Linux kernel driver for ConnectX-4+ and BlueField                                                                                                             |
| **OFED / MLNX_OFED / DOCA-OFED** | OpenFabrics Enterprise Distribution — the userspace RDMA stack (libibverbs, librdmacm, tools)                                                                                     |
| **DOCA**                         | NVIDIA's SDK/runtime for BlueField DPUs (services, drivers, APIs)                                                                                                                 |
| **UCX**                          | Unified Communication X — a communications framework that can select transports such as RDMA, TCP, or shared memory; useful in some stacks but not a universal layer beneath NCCL |
| **NCCL**                         | NVIDIA Collective Communications Library — implements AllReduce etc. over the fabric; the layer frameworks call                                                                   |
| **libibverbs**                   | The userspace "verbs" API to program RDMA hardware directly                                                                                                                       |
| **rshim**                        | Host↔BlueField management channel (out-of-band access to the DPU)                                                                                                                |
| **SR-IOV**                       | Single-Root I/O Virtualization — one physical NIC presents many virtual functions (VFs) so VMs/containers get direct RDMA-capable devices                                       |

## RDMA & verbs (see [[C2 - Data Movement and RDMA]])

| Term                       | Definition                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **RDMA**                   | Remote Direct Memory Access — a NIC can read/write registered remote memory without a remote CPU copying each payload on the fast path                              |
| **Verbs**                  | The low-level API/abstraction for RDMA (queue pairs, memory regions, etc.)                                                                                          |
| **QP (Queue Pair)**        | A connection endpoint = **SQ** (Send Queue) + **RQ** (Receive Queue)                                                                                                |
| **CQ (Completion Queue)**  | Where the NIC posts completions (CQEs) so software knows work finished                                                                                              |
| **WQE / CQE**              | Work Queue Element (a posted request) / Completion Queue Element (a finished notification)                                                                          |
| **PD (Protection Domain)** | Isolation boundary tying QPs and MRs together; prevents cross-tenant memory access                                                                                  |
| **MR (Memory Region)**     | Memory registered for NIC access; traditionally pinned, with ODP available on supported systems                                                                     |
| **lkey / rkey**            | Local / Remote key — tokens proving a QP may access an MR (rkey travels to the peer)                                                                                |
| **SEND / RECV**            | Two-sided operation: the receiver posts receive work and consumes the completion                                                                                    |
| **RDMA WRITE / READ**      | One-sided operation: the initiator specifies remote address and rkey; remote setup/synchronization is still required even though the CPU does not copy each payload |
| **ATOMIC**                 | One-sided fetch-add / compare-swap on remote memory                                                                                                                 |
| **RC / UC / UD**           | Reliable Connected / Unreliable Connected / Unreliable Datagram transport types                                                                                     |
| **Doorbell**               | An MMIO write that tells the NIC "new work is posted" — the kernel-bypass trigger                                                                                   |
| **Kernel bypass**          | Fast path where userspace posts work directly to HW; no syscall per operation                                                                                       |
| **GPUDirect RDMA**         | NIC DMAs straight to/from GPU HBM, skipping the bounce through host memory                                                                                          |
| **DMABUF**                 | Linux buffer-sharing mechanism used to expose GPU memory to the NIC                                                                                                 |
| **Peer memory**            | Non-host memory (e.g., GPU) registered as an RDMA target                                                                                                            |
| **LID / GID**              | Local ID (16-bit, subnet-local IB address) / Global ID (128-bit, IPv6-like, cross-subnet)                                                                           |
| **SM / opensm**            | Subnet Manager — discovers IB topology, assigns LIDs, programs switch routing tables                                                                                |
| **Path record**            | SM-provided route info (LIDs, MTU, service level) for a src↔dst pair                                                                                               |
| **pkey (partition key)**   | IB partitioning/isolation — like a VLAN for InfiniBand                                                                                                              |
| **RoCEv2**                 | RDMA over Converged Ethernet v2 — RDMA transport over UDP/IP; deployments can use ECN with or without PFC according to the supported design                         |

## Fabric behavior (see [[C3 - Fabric Behavior Under Load]])

| Term                            | Definition                                                                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lossless network**            | An engineering target/profile that avoids congestion drops; reliable RDMA transports can recover loss, but retries hurt synchronized workloads |
| **Credit-based flow control**   | IB approach: sender only transmits when it holds credits (buffer guarantees) from the receiver                                                 |
| **PFC (Priority Flow Control)** | Ethernet 802.1Qbb per-priority PAUSE; a coarse safety mechanism used in some, but not all, RoCE designs                                        |
| **ECN**                         | Explicit Congestion Notification — switch marks packets instead of dropping them                                                               |
| **DCQCN**                       | Data Center Quantized Congestion Notification — the RoCE congestion-control algorithm reacting to ECN marks                                    |
| **Incast**                      | Many senders → one receiver simultaneously; classic congestion collapse trigger                                                                |
| **HOL blocking**                | Head-of-Line blocking — one stuck packet/flow stalls everything queued behind it                                                               |
| **PFC pause storm**             | PAUSE frames propagate backward hop-by-hop, freezing large parts of the fabric                                                                 |
| **PFC deadlock**                | Circular PAUSE dependency (cyclic buffer wait) — fabric permanently stuck                                                                      |
| **Congestion spreading**        | Backpressure pushes congestion from the hotspot outward to innocent links                                                                      |
| **ECMP**                        | Equal-Cost Multi-Path — hash flows across equal parallel uplinks                                                                               |
| **Elephant flow**               | A large, long-lived flow (e.g., a GPU's allreduce stream) that dominates a link                                                                |
| **Flow collision**              | Two elephants hash to the same uplink under ECMP → one link saturates, others idle                                                             |
| **Adaptive routing**            | Switch dynamically re-routes to avoid congested links (vs static ECMP hash)                                                                    |
| **Packet spraying**             | Spread packets of one flow across many paths; requires out-of-order reassembly at the receiver                                                 |
| **Collective**                  | Group communication op (AllReduce, AllGather, Broadcast, ReduceScatter)                                                                        |
| **AllReduce**                   | Every rank ends with the sum (or op) of all ranks' data — the core training collective                                                         |
| **Ring vs tree**                | AllReduce algorithms: ring = bandwidth-optimal, tree = latency-optimal (log hops)                                                              |
| **SHARP**                       | Scalable Hierarchical Aggregation & Reduction Protocol — switch does the reduction arithmetic in-network                                       |
| **Line rate**                   | Raw signaling bit rate of the link                                                                                                             |
| **Goodput**                     | Useful application bytes/sec after headers, FEC, retransmit, protocol overhead                                                                 |
| **FEC**                         | Forward Error Correction — redundancy that repairs bit errors without retransmit (costs latency + overhead)                                    |
| **MTU**                         | Max Transmission Unit — larger MTU = fewer headers = better goodput                                                                            |
| **Straggler**                   | The slowest rank/link that a synchronous collective must wait for                                                                              |
| **Tail latency**                | p99/p99.9 latency — what synchronous training is actually hostage to                                                                           |

## Physical layer (see [[C4 - Physical Layer and Sideband]])

| Term                         | Definition                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------ |
| **PCIe**                     | Peripheral Component Interconnect Express — host↔NIC/GPU bus; often the _real_ bottleneck |
| **LTSSM**                    | Link Training and Status State Machine — PCIe's link bring-up/recovery state machine       |
| **TLP**                      | Transaction Layer Packet — PCIe's unit of transfer (memory read/write, config, etc.)       |
| **BAR**                      | Base Address Register — where a device's MMIO region is mapped into address space          |
| **MMIO**                     | Memory-Mapped I/O — access device registers via memory loads/stores                        |
| **MSI-X**                    | Message-Signaled Interrupts (extended) — how PCIe devices raise interrupts                 |
| **AER**                      | Advanced Error Reporting — PCIe's error logging (correctable/uncorrectable/fatal)          |
| **ASPM**                     | Active State Power Management — PCIe link power saving; can _hurt_ latency/bandwidth       |
| **Relaxed ordering**         | PCIe TLP hint allowing reordering for throughput                                           |
| **ACS (Access Control Services)** | PCIe feature that forces peer-to-peer traffic up to the root complex; left on, it silently breaks GPUDirect P2P and tanks bandwidth |
| **CDR (Clock & Data Recovery)** | Receiver circuit that recovers the clock from the data stream; a marginal CDR shows as a closing eye / rising errors before link-down |
| **SerDes**                   | Serializer/Deserializer — the analog engine turning bits into line signals                 |
| **NRZ**                      | Non-Return-to-Zero — 2-level signaling, 1 bit/symbol                                       |
| **PAM4**                     | Pulse Amplitude Modulation 4-level — 2 bits/symbol; doubles rate but shrinks eye/margin    |
| **200G-per-lane**            | Spectrum-6 SerDes rate; achieved with PAM4                                                 |
| **BER**                      | Bit Error Rate — errored bits / total bits                                                 |
| **Pre-FEC vs post-FEC BER**  | Error rate on the wire vs after FEC correction; post-FEC=0 can still hide a dying link     |
| **RS-FEC**                   | Reed-Solomon FEC — the standard high-speed correction code                                 |
| **Symbol error**             | An errored PAM4 symbol (can carry multiple bit errors)                                     |
| **Eye diagram**              | Overlaid signal transitions; open eye = margin, closed eye = marginal link                 |
| **Link flap**                | A link repeatedly going down/up                                                            |
| **QSFP / OSFP**              | Quad / Octal Small Form-factor Pluggable — transceiver module form factors                 |
| **MSA**                      | Multi-Source Agreement — the standard that makes modules interoperable                     |
| **DDM / DOM**                | Digital Diagnostics/Optical Monitoring — module telemetry: temp, voltage, Tx/Rx power      |
| **Module EEPROM**            | Paged memory in a transceiver holding identity + DDM data (read over I2C)                  |
| **Co-packaged optics (CPO)** | Optics inside the switch package (new in Spectrum-6) — no pluggable module to swap         |
| **I2C / MDIO / SMBus**       | Sideband buses: transceiver EEPROM / PHY registers / board sensors                         |
| **Sideband**                 | Management access to HW that is _not_ on the data path                                     |
| **Clear-on-read counter**    | A counter that resets when read — dangerous when two tools poll it                         |
| **Latched bit**              | A status bit that stays set until explicitly cleared (captures transient events)           |
| **Counter wraparound**       | Fixed-width counter overflowing back to 0; must handle in tooling                          |

## Linux debug surface (see [[C5 - Linux as the Debug Surface]])

| Term                         | Definition                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------- |
| **perf**                     | Linux profiler — `stat`, `record`, `top`; CPU counters, hotspots                  |
| **ftrace / bpftrace / eBPF** | Kernel tracing; eBPF = safe programmable in-kernel probes                         |
| **strace**                   | Traces syscalls made by a process                                                 |
| **ethtool**                  | NIC query/config: `-S` stats, `-m` module (DDM), `-i` driver info                 |
| **lspci -vvv**               | PCIe device details: link speed/width, capabilities, AER                          |
| **dmesg**                    | Kernel ring buffer — driver/hardware messages                                     |
| **/proc/interrupts**         | Per-CPU interrupt counts (check IRQ balancing)                                    |
| **NUMA**                     | Non-Uniform Memory Access — memory closer to one socket than another              |
| **UPI / QPI**                | Ultra Path Interconnect / (older) QuickPath Interconnect — the inter-socket CPU link a cross-NUMA transfer crosses |
| **IOMMU**                    | I/O Memory Management Unit — translates/guards device DMA addresses; the mechanism behind vfio and DMA isolation  |
| **numactl / lstopo**         | Pin to NUMA nodes / visualize machine topology (hwloc)                            |
| **IRQ affinity / RSS**       | Which CPU handles an interrupt / Receive Side Scaling spreads flows across queues |
| **Interrupt coalescing**     | Batch interrupts to cut CPU cost (adds latency)                                   |
| **softirq / NAPI**           | Deferred interrupt work / polling mode that reduces interrupt storms              |
| **Huge pages**               | Large memory pages → fewer TLB misses; used for DMA/pinned buffers                |
| **TLB**                      | Translation Lookaside Buffer — caches virtual→physical page translations          |
| **sysfs / procfs / debugfs** | Kernel-exposed filesystems for device state / process info / debug data           |
| **ioctl**                    | Device-specific control syscall                                                   |
| **uio / vfio**               | Userspace I/O frameworks; vfio = safe userspace device access with IOMMU          |
| **DPDK / XDP / io_uring**    | Kernel-bypass / fast-path packet & I/O frameworks                                 |
| **cgroups**                  | Kernel resource isolation (containers)                                            |

## Python (systems) (see [[C6 - Python as a Systems Language]])

| Term                                  | Definition                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **ctypes / cffi / pybind11 / Cython** | Python↔C bridges (FFI); tradeoffs in speed, ergonomics, build complexity                            |
| **FFI**                               | Foreign Function Interface — calling native (C) code from Python; each crossing has real per-call overhead |
| **struct**                            | Pack/unpack binary ↔ Python types; handles endianness                                               |
| **memoryview**                        | Zero-copy view into a buffer                                                                         |
| **GIL**                               | Global Interpreter Lock — one thread runs Python bytecode at a time; released during I/O and C calls |
| **cProfile / py-spy / austin**        | Python profilers (py-spy/austin = sampling, no code change)                                          |
| **tracemalloc**                       | Tracks Python memory allocations                                                                     |
| **pytest / xdist**                    | Test framework / parallel test runner                                                                |

## Toolchain (see [[C7 - The Actual Toolchain]])

| Tool                    | What it does                                                                |
| ----------------------- | --------------------------------------------------------------------------- |
| **MFT**                 | Mellanox Firmware Tools suite                                               |
| **mst**                 | Enumerate/start Mellanox devices (creates device nodes)                     |
| **mlxlink**             | Link status, BER, eye, physical tuning — the key link-triage tool           |
| **mlxconfig**           | Read/set firmware configuration                                             |
| **mlxfwmanager**        | Firmware query/burn                                                         |
| **mlxcables / mlxdump** | Cable/transceiver info / register dumps                                     |
| **ibdiagnet**           | Full-fabric IB health scan (topology, errors, credit loops)                 |
| **ibnetdiscover**       | Enumerate the IB topology                                                   |
| **UFM**                 | NVIDIA Unified Fabric Manager — fabric-wide IB management, telemetry, and health monitoring |
| **ibstat / ibstatus**   | Local HCA port state (LID, rate, state)                                     |
| **perfquery**           | Read IB port performance/error counters                                     |
| **perftest**            | Microbenchmarks: `ib_write_bw`, `ib_write_lat`, `ib_read_lat`, `ib_send_bw` |
| **nvidia-smi**          | GPU status; `nvidia-smi nvlink` for NVLink counters                         |
| **DCGM / dcgmi**        | Data Center GPU Manager — health/telemetry at scale                         |
| **nvbandwidth**         | Measures GPU/NVLink/PCIe bandwidth                                          |
| **all_reduce_perf**     | NCCL test — the workload-level view a customer cares about                  |
| **ss / netstat**        | Socket/network stats (Ethernet/RoCE side)                                   |

## Supply chain & manufacturing (see [[B1 - How a Chip Gets Built]])

| Term                          | What it is                                                                                                                   | Why it matters                                                                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Fabless**                   | A company that designs chips but owns no fab (NVIDIA, AMD, Apple)                                                            | NVIDIA's existence rides on a foundry it doesn't control — TSMC is a hard external dependency                                          |
| **Foundry**                   | A pure-play manufacturer that builds other companies' designs (TSMC)                                                         | The most contended resource in AI; leading-node + packaging capacity gates every GPU                                                   |
| **Fab**                       | The fabrication plant itself                                                                                                 | A $20B+ facility; only a handful exist at the leading node                                                                             |
| **EUV / DUV**                 | Extreme / Deep Ultraviolet lithography — the light that prints features; EUV (13.5nm) for the finest layers, DUV for coarser | ASML is the sole EUV source — the chokepoint before the chokepoint                                                                     |
| **Reticle limit**             | Max area one lithography exposure can print (~858 mm²)                                                                       | Caps single-die size; forces multi-die/chiplet designs once hit                                                                        |
| **Multi-reticle stitching**   | Combining multiple reticle-sized dies into one package                                                                       | How modern GPUs exceed the reticle limit                                                                                               |
| **Interposer**                | A silicon substrate wiring the compute die to HBM stacks with dense short traces                                             | The CoWoS interposer is what makes GPU↔HBM bandwidth physically possible                                                              |
| **CoWoS / CoWoS-L**           | Chip-on-Wafer-on-Substrate (-L uses local silicon interconnect) — TSMC advanced packaging                                    | One important capacity/qualification dependency among good die, HBM, substrates, packaging, and system deployment                      |
| **HBM / HBM4**                | High Bandwidth Memory — stacked DRAM placed near an accelerator; HBM4 is used by announced Rubin products                    | Capacity and bandwidth can constrain AI-system output and workload performance; do not reduce every workload to memory bandwidth alone |
| **TSV (through-silicon via)** | Vertical copper connections through a die that let DRAM stack                                                                | The physical trick that makes HBM stacking possible                                                                                    |
| **Photoresist**               | Light-sensitive material used during lithographic patterning                                                                 | A specialized upstream input whose qualification and regional concentration can affect resilience                                      |
| **OSAT**                      | Outsourced Semiconductor Assembly and Test — the packaging/test houses (ASE, Amkor)                                          | The back-end tier that turns dies into shippable packages                                                                              |
| **ABF substrate**             | Ajinomoto Build-up Film substrate — the high-layer-count PCB the package sits on                                             | A recurring supply bottleneck (Ibiden / Unimicron)                                                                                     |

## Systems & assembly (see [[B2 - From Chip to Rack to Cluster]])

| Term          | What it is                                                                                           | Why it matters                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **OEM**       | Original Equipment Manufacturer — builds and brands its own supported systems (Dell, HPE)            | Buying a car from Toyota — branded, supported                                                                      |
| **ODM**       | Original Design Manufacturer — builds unbadged systems a hyperscaler brands itself (Foxconn, Quanta) | White-label; where NVIDIA hands the NVL72 reference design                                                         |
| **HGX / DGX** | HGX = the GPU baseboard OEMs build around; DGX = NVIDIA's own branded full server                    | The two productization tiers of the same silicon                                                                   |
| **TDP**       | Thermal Design Power — the heat a chip/rack must dissipate                                           | The number that sizes cooling; drives the kW-per-rack wall (see [[D3 - Power and Cooling as Network Constraints]]) |

## Players & chokepoints (see [[B3 - The Players and the Supply-Chain Map]])

| Term                                       | What it is                                                                        | Why it matters                                                                                                                               |
| ------------------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **ASML**                                   | Dutch maker of lithography scanners; sole EUV supplier                            | The deepest single point of failure in the whole chain                                                                                       |
| **TSMC**                                   | A leading foundry and advanced-packaging provider                                 | A major dependency; NVIDIA's filing also names Samsung as a foundry, so avoid calling TSMC the sole source without product-specific evidence |
| **SK Hynix / Samsung / Micron (HBM trio)** | The three HBM makers                                                              | A three-vendor oligopoly with no fourth; HBM supply gates GPU count                                                                          |
| **Retimer / AEC**                          | A signal-conditioning chip (retimer) / an Active Electrical Cable that embeds one | Needed as copper reach shrinks at 200G/lane; Astera / Credo territory                                                                        |
| **Arm (CPU IP)**                           | The CPU instruction-set/IP licensed into Grace/Vera and the DPU cores             | NVIDIA's CPUs and DPUs are Arm-based — another licensed dependency                                                                           |

## Competitive & protocol war (see [[B4 - The Competitive and Protocol War]])

| Term                                 | What it is                                                                                      | Why it matters                                                                                                                   |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **UEC (Ultra Ethernet Consortium)**  | Consortium specification for an AI/HPC-oriented Ethernet transport and surrounding capabilities | One open ecosystem competing for scale-out designs; not a blanket claim of feature parity with InfiniBand                        |
| **UALink**                           | Open scale-up interconnect standard (AMD/Broadcom/etc.)                                         | The open attack on NVLink                                                                                                        |
| **SUE (Scale-Up Ethernet)**          | Broadcom's Ethernet-based scale-up approach                                                     | Alternative to NVLink built on merchant Ethernet silicon                                                                         |
| **LLR (Link-Layer Retry)**           | Retransmit at the link layer to hide loss                                                       | How Ethernet gets lossless-like behavior without relying only on PFC                                                             |
| **CBFC (Credit-Based Flow Control)** | Sender transmits only while holding receiver credits                                            | The flow-control model IB uses and UEC borrows; contrast with PFC PAUSE                                                          |
| **Merchant silicon**                 | Switch/NIC chips sold to anyone (Broadcom Tomahawk)                                             | The commoditization force; Arista/Cisco/white-box build boxes around it                                                          |
| **Tomahawk 6**                       | Broadcom's 102.4 Tbps merchant Ethernet switch chip                                             | A scale-out competitor; compare shipping dates, radix, telemetry, endpoints, and system software rather than one headline number |
| **NVLink Fusion**                    | NVIDIA opening NVLink to third-party CPUs/accelerators                                          | NVIDIA's answer to UALink — open a little to keep the center                                                                     |

## Customers & alternatives (see [[B5 - The Customers Are the Threat]])

| Term                             | What it is                                                                                           | Why it matters                                                                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **ASIC**                         | Application-Specific Integrated Circuit — a fixed-function chip                                      | The substitution threat; every big customer is building one                                                                                |
| **TPU / Trainium / MTIA / Maia** | Google / AWS / Meta / Microsoft custom AI accelerators                                               | Evidence that large customers can substitute selected workloads; NVIDIA does not identify its largest end customers in the 10-K            |
| **LPU (Groq)**                   | Language Processing Unit — Groq's inference architecture                                             | An example of a specialized inference alternative; do not attach unverified transaction claims                                             |
| **Neocloud**                     | GPU-first cloud (CoreWeave and peers)                                                                | A growth channel and the node in the circular-financing loop                                                                               |
| **Sovereign AI**                 | Nation-state-owned AI infrastructure                                                                 | A new demand class NVIDIA courts directly                                                                                                  |
| **Ecosystem financing**          | Vendors and capital providers invest in AI infrastructure companies that may also buy their products | Analyze end usage, funding source, terms, receivables, channel inventory, and revenue recognition; avoid assuming a dollar-for-dollar loop |

## Software moat (see [[B6 - Why It Holds - the CUDA Moat]])

| Term                    | What it is                                                                                                     | Why it matters                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **CUDA / CUDA moat**    | NVIDIA's GPU programming platform plus accumulated libraries, tools, framework paths, documentation, and users | Raises switching and porting costs, while portability layers and specialized stacks remain credible erosion paths |
| **cuDNN**               | CUDA Deep Neural Network library — optimized primitives used by supported frameworks                           | One important library in the software advantage; frameworks can also use other libraries, compilers, or backends  |
| **ROCm**                | AMD's open software stack for GPU computing                                                                    | A competing stack whose viability depends on workload support, performance, tools, supply, and total economics    |
| **Triton / MLIR / XLA** | Higher-level kernel/compiler layers targeting multiple backends                                                | The wedge that could erode CUDA lock-in by abstracting it                                                         |
| **NIM**                 | NVIDIA Inference Microservices — packaged, optimized model containers                                          | Moves the moat up-stack from libraries to deployable services                                                     |

## Topology (see [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]])

| Term                                | What it is                                                             | Why it matters                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Fat-tree / Clos**                 | A multi-tier non-blocking topology with full bisection                 | The AI-cluster default; any node to any node at full rate, at the cost of more optics |
| **Dragonfly**                       | Router-groups joined by global links                                   | Cost-optimized (fewer long cables) at lower bisection — the cheaper tradeoff          |
| **Bisection bandwidth**             | Bandwidth across a cut that splits the cluster in half                 | The headline number for how well collectives scale                                    |
| **Rail-optimized**                  | Wiring where GPU rank i rides its own dedicated rail across every rack | Keeps an AllReduce on one rail so collectives don't contend cross-rail                |
| **Oversubscription / non-blocking** | Downlink:uplink capacity ratio; non-blocking = 1:1                     | Oversubscribed tiers are where congestion shows up first                              |
| **Leaf / spine**                    | The two switch tiers of a Clos (leaf = ToR, spine = aggregation)       | The vocabulary for where in the fabric a fault sits                                   |
| **ToR**                             | Top-of-Rack switch — the leaf a rack's nodes connect to                | First hop; first place a diagnostic looks                                             |

## Power & cooling (see [[D3 - Power and Cooling as Network Constraints]])

| Term                                | What it is                                                  | Why it matters                                                                                                 |
| ----------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **PUE**                             | Power Usage Effectiveness — total facility power / IT power | The datacenter efficiency metric; ~1.0 is ideal                                                                |
| **DLC (direct liquid cooling)**     | Coolant delivered to cold plates on high-power components   | Enables current 100kW-class AI racks; megawatt figures usually describe multi-rack power domains or facilities |
| **CDU (coolant distribution unit)** | Pumps and heat-exchanges coolant into a rack loop           | The rack-level plumbing node liquid cooling depends on                                                         |
| **PSU (power supply unit)**         | Converts facility AC to the DC rails the rack's components draw | A power cap or a sagging rail shows up as throttling before any "network" symptom                             |

## RDMA control plane — extended (see [[C2 - Data Movement and RDMA]])

| Term                              | What it is                              | Why it matters                                      |
| --------------------------------- | --------------------------------------- | --------------------------------------------------- |
| **SRQ (Shared Receive Queue)**    | One RECV queue shared across many QPs   | Cuts memory as connection counts scale to thousands |
| **SA (Subnet Administration)**    | The SM's query service for path records | What an endpoint asks for a path before it connects |
| **SMA (Subnet Management Agent)** | The per-port agent the SM talks to      | How the SM programs each switch/HCA during a sweep  |
| **PMA (Performance Management Agent)** | The per-port agent serving performance/error counters | What `perfquery` reads to pull port counters over the fabric |

## Congestion & collectives — extended (see [[C3 - Fabric Behavior Under Load]])

| Term                                     | What it is                                             | Why it matters                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| **CNP (Congestion Notification Packet)** | The RoCE packet a receiver returns on seeing ECN marks | The signal that drives DCQCN's rate cut — the feedback in the loop                                                     |
| **AllGather**                            | Every rank ends with every rank's data concatenated    | The gather half of a training step (e.g., gathering shards); see [[D2 - CUDA to Fabric - A Training Step on the Wire]] |
| **ReduceScatter**                        | Reduce across ranks, each keeping one slice            | The map-side combine; ring-AllReduce = ReduceScatter + AllGather                                                       |

## DPU & offload — extended (see [[C1 - The Fabric Map]])

| Term         | What it is                                                    | Why it matters                                                    |
| ------------ | ------------------------------------------------------------- | ----------------------------------------------------------------- |
| **SmartNIC** | A NIC with programmable offload but not necessarily a full OS | The tier below a DPU; a blurred marketing line worth pinning down |
| **NVMe-oF**  | NVMe over Fabrics — remote SSDs accessed like local over RDMA | A canonical DPU storage-offload workload                          |

## Physical layer — extended (see [[C4 - Physical Layer and Sideband]])

| Term                           | What it is                                                    | Why it matters                                                                              |
| ------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Transceiver**                | The pluggable module converting bits ↔ light (or electrical) | The field-replaceable unit whose DDM you read to catch a dying link                         |
| **DAC (Direct Attach Copper)** | A short passive copper cable for in-rack links                | Cheaper and lower-power than optics for short reach; where AEC/CPO take over as reach grows |

## Related

[[00 - Networking Diagnostics MOC]] · [[Diagrams & Visual Maps]] · [[Study Guidelines & Roadmap]]
