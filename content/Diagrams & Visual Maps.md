---
title: "Diagrams & Visual Maps"
tags:
  - nvidia
  - networking
  - diagnostics
  - diagrams
  - reference
  - interview-prep
---
# Diagrams & Visual Maps

The graphs. Every mental model you need to be able to *redraw on a whiteboard*. Part of [[00 - Networking Diagnostics MOC]].

> [!tip] The test isn't reading these — it's reproducing them from memory. Cover the diagram, redraw it, then compare.

## 1. The three scales
```mermaid
flowchart LR
    subgraph UP["SCALE-UP · memory-semantic"]
        direction TB
        G1[GPU]:::g -- NVLink 6 --- NVS[NVSwitch]:::sw
        G2[GPU]:::g -- NVLink 6 --- NVS
        G3[GPU]:::g -- NVLink 6 --- NVS
    end
    subgraph OUT["SCALE-OUT · message-semantic"]
        direction TB
        N1[Node/Rack]:::n -- ConnectX-9 --- SW[Quantum-X800 IB<br/>or Spectrum-6 Eth]:::sw
        N2[Node/Rack]:::n -- ConnectX-9 --- SW
    end
    subgraph ACROSS["SCALE-ACROSS"]
        DC1[Datacenter]:::n -- Spectrum-XGS --- DC2[Datacenter]:::n
    end
    UP -->|rack = NVL72| OUT --> ACROSS
    classDef g fill:#76b900,color:#fff,stroke:#4a7500
    classDef sw fill:#2b6cb0,color:#fff,stroke:#1a4a80
    classDef n fill:#4a5568,color:#fff,stroke:#2d3748
```
**Say it:** Scale-**up** = load/store, GPUs share memory inside a rack (NVLink/NVSwitch). Scale-**out** = send/receive between racks (IB or Ethernet). Scale-**across** = DC-to-DC (Spectrum-XGS). Bandwidth drops and latency rises as you move right.

## 2. The gradient tensor's full journey (GPU A rack 1 → GPU B rack 2)
```mermaid
flowchart LR
    GA[GPU A HBM]:::g --> NV1[NVSwitch<br/>NVLink 6]:::sw
    NV1 --> CX1[ConnectX-9 NIC]:::nic
    CX1 -->|PCIe / GPUDirect| CX1
    CX1 --> L1[LinkX optic/cable]:::phy
    L1 --> S1[Leaf switch]:::sw
    S1 --> S2[Spine switch]:::sw
    S2 --> S3[Leaf switch]:::sw
    S3 --> L2[LinkX optic/cable]:::phy
    L2 --> CX2[ConnectX-9 NIC]:::nic
    CX2 --> NV2[NVSwitch<br/>NVLink 6]:::sw
    NV2 --> GB[GPU B HBM]:::g
    classDef g fill:#76b900,color:#fff
    classDef sw fill:#2b6cb0,color:#fff
    classDef nic fill:#805ad5,color:#fff
    classDef phy fill:#d69e2e,color:#fff
```
**Say it:** Intra-rack over NVLink → NIC via PCIe (GPUDirect skips host copy) → SerDes/optics → leaf→spine→leaf → remote NIC → NVLink → remote HBM. Every box is a place a diagnostic can point. See [[C1 - The Fabric Map]].

## 3. Software stack layers
```mermaid
flowchart TB
    APP[Framework: PyTorch / training loop]:::top
    NCCL[NCCL — collectives]:::top
    UCX[UCX — transport selection]:::mid
    VERBS[OFED / DOCA userspace · libibverbs]:::mid
    DRV["Driver (mlx5) — kernel"]:::low
    FW[Firmware]:::hw
    HW[ConnectX-9 / BlueField-4 silicon]:::hw
    APP --> NCCL --> UCX --> VERBS --> DRV --> FW --> HW
    VERBS -. kernel bypass fast path .-> HW
    classDef top fill:#76b900,color:#fff
    classDef mid fill:#2b6cb0,color:#fff
    classDef low fill:#805ad5,color:#fff
    classDef hw fill:#4a5568,color:#fff
```
**Say it:** Your diagnostic tooling lives mostly at the **userspace verbs / driver seam**, but must *observe* every layer — from firmware counters up to NCCL-level symptoms. The dotted line is the kernel-bypass path (no syscall per op). See [[C5 - Linux as the Debug Surface]].

## 4. RDMA WRITE — who does what
```mermaid
sequenceDiagram
    participant LC as Local CPU
    participant LN as Local NIC
    participant RN as Remote NIC
    participant RC as Remote CPU
    LC->>LN: post WQE to SQ + ring doorbell (MMIO)
    Note over LC: CPU is now FREE
    LN->>LN: read local MR via DMA (lkey)
    LN->>RN: RDMA WRITE (remote addr + rkey)
    RN->>RN: DMA into remote MR
    Note over RC: Remote CPU does NOTHING
    RN-->>LN: ACK (RC transport)
    LN->>LC: post CQE to CQ (poll/event)
```
**The punchline:** on a one-sided WRITE the **remote CPU is never involved**. If your answer for the remote CPU isn't "nothing," reread [[C2 - Data Movement and RDMA]].

## 5. GPUDirect: copies eliminated
```mermaid
flowchart TB
    subgraph WITHOUT["WITHOUT GPUDirect — 2 extra copies"]
        direction LR
        g1[GPU HBM] -->|copy 1| h1[Host bounce buffer] -->|copy 2| n1[NIC]
    end
    subgraph WITH["WITH GPUDirect RDMA — NIC DMAs HBM directly"]
        direction LR
        g2[GPU HBM] -->|single DMA| n2[NIC]
    end
```
**Say it:** GPUDirect removes the staging copy through host memory (and its two PCIe crossings + CPU cost). See [[C2 - Data Movement and RDMA]].

## 6. Ring AllReduce (why one slow link kills everyone)
```mermaid
flowchart LR
    R0((Rank0)) --> R1((Rank1)) --> R2((Rank2)) --> R3((Rank3)) --> R0
    linkStyle 1 stroke:#e53e3e,stroke-width:4px
```
**Say it:** In a ring, data flows rank→rank in lockstep. One degraded link (red) throttles the *entire* ring — everyone waits for the straggler. This is why synchronous training is hostage to its slowest link. See [[C3 - Fabric Behavior Under Load]].

## 7. Congestion control loop (ECN → DCQCN)
```mermaid
sequenceDiagram
    participant S as Sender NIC
    participant SW as Switch (queue filling)
    participant R as Receiver NIC
    S->>SW: data flows
    SW->>SW: queue > threshold → mark ECN bit
    SW->>R: forward marked packet
    R->>S: CNP (Congestion Notification Packet)
    S->>S: DCQCN cuts sending rate
    Note over S: rate recovers gradually if no more marks
```
**Say it:** The reaction is a *round-trip* loop — its latency bounds how fast congestion control can respond. Too slow → queues overflow → PFC pauses. See [[C3 - Fabric Behavior Under Load]].

## 8. PFC deadlock (cyclic buffer dependency)
```mermaid
flowchart LR
    A[Switch A buffer full] -->|PAUSE| B[Switch B waits]
    B -->|PAUSE| C[Switch C waits]
    C -->|PAUSE| D[Switch D waits]
    D -->|PAUSE| A
    style A fill:#e53e3e,color:#fff
    style B fill:#e53e3e,color:#fff
    style C fill:#e53e3e,color:#fff
    style D fill:#e53e3e,color:#fff
```
**Say it:** A cycle of PAUSE dependencies = nobody can drain = permanent stall. IB credit flow control avoids this by design; lossless Ethernet is exposed to it (mitigations: careful buffer/routing config, deadlock-free routing). See [[C3 - Fabric Behavior Under Load]].

## 9. NRZ vs PAM4 eye
```mermaid
flowchart LR
    subgraph NRZ["NRZ — 1 eye, wide margin"]
        n["◇ 2 levels · 1 bit/symbol"]
    end
    subgraph PAM4["PAM4 — 3 stacked eyes, 1/3 the margin"]
        p["◇◇◇ 4 levels · 2 bits/symbol"]
    end
    NRZ -->|double the rate, shrink the eye| PAM4
```
**Say it:** PAM4 doubles throughput per symbol but splits the amplitude into 4 levels → 3 eyes, each ~1/3 the vertical opening → far tighter error budget → RS-FEC becomes mandatory. Your BSc edge. See [[C4 - Physical Layer and Sideband]].

## 10. Reading a transceiver temp from Python (the full path)
```mermaid
flowchart TB
    PY["Python: read_temp()"]:::py --> LIB["ctypes → vendor lib / ethtool -m / sysfs"]:::py
    LIB --> IOCTL["ioctl / sysfs read"]:::os
    IOCTL --> DRV["mlx5 driver"]:::os
    DRV --> I2C["I2C sideband controller"]:::hw
    I2C --> EE["Transceiver EEPROM page (DDM)"]:::hw
    EE --> WIRE["temperature sensor register"]:::hw
    classDef py fill:#76b900,color:#fff
    classDef os fill:#2b6cb0,color:#fff
    classDef hw fill:#d69e2e,color:#fff
```
**Say it:** Function → FFI/sysfs → ioctl → driver → **I2C sideband** → EEPROM DDM page → sensor. Sideband is how software reaches hardware that isn't on the data path. See [[C4 - Physical Layer and Sideband]] and [[C6 - Python as a Systems Language]].

## 11. NUMA misplacement (the mechanism, not "it's slow")
```mermaid
flowchart LR
    subgraph GOOD["NIC on local socket"]
        C0[CPU sock0] --- M0[(RAM sock0)]
        C0 --- NIC0[NIC]
    end
    subgraph BAD["NIC on remote socket"]
        C1[CPU sock0] --- M1[(RAM sock0)]
        C1 -->|QPI/UPI hop| C2[CPU sock1]
        C2 --- NIC1[NIC]
    end
```
**Say it:** Wrong-socket NIC forces every DMA descriptor + doorbell + data crossing to traverse the **inter-socket link (UPI/QPI)**, which has lower bandwidth and higher latency than local PCIe root complex access → measurable bandwidth loss and jitter. See [[C5 - Linux as the Debug Surface]].

## 12. Sand → GPU → package pipeline
```mermaid
flowchart LR
    SAND[Silica sand]:::raw --> INGOT[Purified Si ingot]:::raw
    INGOT --> WAFER[Sliced wafer]:::raw
    WAFER --> EUV["EUV lithography (ASML)"]:::litho
    EUV --> DIE[Compute die]:::die
    DIE --> COWOS["CoWoS-L interposer<br/>+ HBM4 stacks"]:::pkg
    COWOS --> SUB[Package substrate]:::pkg
    SUB --> PKG[Finished GPU package]:::done
    classDef raw fill:#4a5568,color:#fff
    classDef litho fill:#805ad5,color:#fff
    classDef die fill:#76b900,color:#fff
    classDef pkg fill:#2b6cb0,color:#fff
    classDef done fill:#d69e2e,color:#fff
```
**Say it:** Sand becomes an ingot, sliced to wafers, patterned by **EUV** (the one machine only ASML makes), diced into compute die, then the die + **HBM4 stacks** sit on a **CoWoS-L interposer** on substrate → the finished package. The value is created at packaging, not the wafer. See [[B1 - How a Chip Gets Built]].

## 13. The master supply equation
```mermaid
flowchart TB
    COWOS[CoWoS packaging slots]:::c --> MULT(("×")):::op
    HBM[HBM bits]:::c --> MULT
    MULT --> GPUS[GPUs that exist this year]:::out
    DEMAND[Customer demand]:::x -. does NOT cap .-> REV[Revenue]:::rev
    GPUS -->|the real ceiling| REV
    classDef c fill:#2b6cb0,color:#fff
    classDef op fill:#4a5568,color:#fff
    classDef out fill:#76b900,color:#fff
    classDef rev fill:#d69e2e,color:#fff
    classDef x fill:#e53e3e,color:#fff
```
**Say it:** `CoWoS packaging slots × HBM bits → GPUs that exist this year`. Demand is effectively infinite; it does **not** cap revenue — **packaging capacity** does. Whoever books the CoWoS slots books the revenue. See [[B1 - How a Chip Gets Built]].

## 14. Chip → HGX → NVL72 → cluster nesting
```mermaid
flowchart LR
    PKG[GPU package]:::u -->|scale-up| HGX["HGX board (8 GPU)"]:::u
    HGX -->|scale-up| NVL["NVL72<br/>72-GPU NVLink domain"]:::u
    NVL -->|scale-out| CLU[Multi-rack cluster]:::o
    CLU -->|scale-across| DC[DC-to-DC]:::a
    classDef u fill:#76b900,color:#fff
    classDef o fill:#2b6cb0,color:#fff
    classDef a fill:#4a5568,color:#fff
```
**Say it:** Package → HGX board → **NVL72** (one 72-GPU NVLink domain = the scale-**up** boundary) → multi-rack cluster is scale-**out** → DC-to-DC is scale-**across**. Everything inside NVL72 shares memory; past it you send messages. See [[B2 - From Chip to Rack to Cluster]].

## 15. Supply-chain tier map with chokepoints
```mermaid
flowchart TB
    LITHO["Lithography<br/>⚠ single source · ASML"]:::warn --> MAT[Materials / photoresist]:::t
    MAT --> FOUND["Foundry<br/>⚠ single source · TSMC"]:::warn
    FOUND --> PKG[Packaging · CoWoS]:::t
    PKG --> MEM[Memory · HBM]:::t
    MEM --> SUB[Substrates]:::t
    SUB --> OPT[Optics · LinkX]:::t
    OPT --> SI[Signal integrity]:::t
    SI --> PWR[Power / cooling]:::t
    PWR --> ASM[Assembly]:::t
    classDef t fill:#2b6cb0,color:#fff
    classDef warn fill:#e53e3e,color:#fff,stroke:#a02020,stroke-width:3px
```
**Say it:** Walk the chain lithography→materials→foundry→packaging→memory→substrates→optics→signal-integrity→power/cooling→assembly. Two nodes are **single-source** (red): **ASML** for EUV lithography and **TSMC** for the foundry — the whole industry's chokepoints. See [[B3 - The Players and the Supply-Chain Map]].

## 16. Three fronts of the protocol war
```mermaid
flowchart TB
    subgraph UP["SCALE-UP"]
        NVLINK[NVLink]:::nv --- UALINK[UALink / SUE]:::rival
    end
    subgraph OUT["SCALE-OUT"]
        IB[InfiniBand / Spectrum-X]:::nv --- UEC[UEC / Tomahawk 6]:::rival
    end
    subgraph ACROSS["SCALE-ACROSS"]
        XGS[Spectrum-XGS]:::nv --- JER[Jericho4]:::rival
    end
    classDef nv fill:#76b900,color:#fff
    classDef rival fill:#e53e3e,color:#fff
```
**Say it:** Three fronts, NVIDIA (green) vs the field (red). Scale-**up**: NVLink vs UALink/SUE. Scale-**out**: InfiniBand/Spectrum-X vs UEC/Tomahawk 6. Scale-**across**: Spectrum-XGS vs Jericho4. Same war, three layers. See [[B4 - The Competitive and Protocol War]].

## 17. Circular-financing loop
```mermaid
flowchart LR
    NV[NVIDIA]:::nv -->|invests $| CLOUD[Neocloud / AI lab]:::c
    CLOUD -->|buys GPUs| NV
    NV -->|books as| REV[NVIDIA revenue]:::r
    REV -->|reinvested| NV
    classDef nv fill:#76b900,color:#fff
    classDef c fill:#2b6cb0,color:#fff
    classDef r fill:#d69e2e,color:#fff
```
**Say it:** NVIDIA invests in a neocloud/lab → that money buys NVIDIA GPUs → booked as NVIDIA revenue → reinvested. **Bull read:** priming a real market. **Bear read:** revenue circling back on itself, flattering the numbers. See [[B5 - The Customers Are the Threat]].

## 18. The CUDA moat as concentric rings
```mermaid
flowchart TB
    subgraph R5["talent / StackOverflow"]
        subgraph R4["frameworks (PyTorch / JAX)"]
            subgraph R3["cuDNN / cuBLAS"]
                subgraph R2["CUDA runtime"]
                    R1[Silicon]:::core
                end
            end
        end
    end
    ROCM["AMD ROCm<br/>stranded outside"]:::out
    ROCM -.->|can't reach the center| R5
    classDef core fill:#76b900,color:#fff
    classDef out fill:#e53e3e,color:#fff
```
**Say it:** The moat is rings around the silicon: **CUDA runtime → cuDNN/cuBLAS → frameworks → talent/StackOverflow**. Each ring locks in the next. **ROCm** can match a layer or two but stays stranded outside — you can't buy a decade of accumulated ecosystem. See [[B6 - Why It Holds - the CUDA Moat]].

## 19. Fat-tree (Clos) vs Dragonfly
```mermaid
flowchart TB
    subgraph FT["Fat-tree / Clos · full bisection"]
        SP1[Spine]:::sw --- LF1[Leaf]:::sw
        SP1 --- LF2[Leaf]:::sw
        SP2[Spine]:::sw --- LF1
        SP2 --- LF2
        LF1 --- H1[hosts]:::h
        LF2 --- H2[hosts]:::h
    end
    subgraph DF["Dragonfly · groups + global links"]
        GA[Group A router]:::r ===|global| GB[Group B router]:::r
        GB ===|global| GC[Group C router]:::r
        GC ===|global| GA
    end
    classDef sw fill:#2b6cb0,color:#fff
    classDef h fill:#4a5568,color:#fff
    classDef r fill:#805ad5,color:#fff
```
**Say it:** **Fat-tree** = leaf/spine, equal-cost paths, full-bisection bandwidth — expensive but non-blocking. **Dragonfly** = router-groups joined by a few **global links** — far cheaper cabling, but bisection is limited and global links become the contention point. Cost vs bisection is the whole tradeoff. See [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]].

## 20. Rail-optimized wiring
```mermaid
flowchart TB
    subgraph RACK1["Rack 1"]
        A0[GPU rank 0]:::g
        A1[GPU rank 1]:::g
    end
    subgraph RACK2["Rack 2"]
        B0[GPU rank 0]:::g
        B1[GPU rank 1]:::g
    end
    subgraph RACKN["Rack N"]
        C0[GPU rank 0]:::g
        C1[GPU rank 1]:::g
    end
    A0 --- RAIL0[Rail 0 switch]:::sw
    B0 --- RAIL0
    C0 --- RAIL0
    A1 --- RAIL1[Rail 1 switch]:::sw
    B1 --- RAIL1
    C1 --- RAIL1
    classDef g fill:#76b900,color:#fff
    classDef sw fill:#2b6cb0,color:#fff
```
**Say it:** Wire **GPU rank i → rail i** across all N racks. Then an AllReduce over same-rank GPUs stays entirely on **one rail** — one switch tier, no spine crossing → lower latency and no cross-rail contention. See [[D1 - Rail-Optimized Topology (Fat-Tree vs Dragonfly)]].

## 21. One training step on the wire (swimlane)
```mermaid
sequenceDiagram
    participant PT as PyTorch
    participant NC as NCCL
    participant UC as UCX
    participant VB as verbs
    participant PC as PCIe/GPUDirect
    participant OP as optics
    participant FB as leaf/spine/leaf
    participant RM as Remote GPU
    PT->>NC: AllReduce(gradients)
    NC->>UC: pick transport
    UC->>VB: post RDMA WQE
    Note over VB: stall: MR registration
    VB->>PC: DMA from HBM
    Note over PC: stall: PCIe contention
    PC->>OP: SerDes to light
    OP->>FB: leaf to spine to leaf
    Note over FB: stall: congestion / ECN
    FB->>RM: deliver
    RM-->>PT: reduced result back
    Note over PT,RM: end-of-step barrier — slowest rank = straggler
```
**Say it:** One step travels PyTorch → NCCL → UCX → verbs → PCIe/GPUDirect → optics → leaf/spine/leaf → remote → back, and the **barrier** at the end means the slowest rank sets the pace. Every annotated Note is a real stall point a diagnostic can name: **straggler, MR registration, PCIe contention, congestion**. See [[D2 - CUDA to Fabric - A Training Step on the Wire]].

## 22. Power/thermal envelope forces topology
```mermaid
flowchart LR
    AIR[100kW · air-cooled]:::a -->|density rises| LIQ[1MW · direct liquid-cooled]:::l
    LIQ -->|past the envelope| ACROSS[spill to scale-across]:::x
    subgraph WATTS["where the watts go"]
        SW[Switching ASIC]:::w
        OPT[Pluggable optics]:::w
    end
    OPT -->|motivates| CPO[Co-packaged optics]:::cpo
    classDef a fill:#2b6cb0,color:#fff
    classDef l fill:#d69e2e,color:#fff
    classDef x fill:#e53e3e,color:#fff
    classDef w fill:#4a5568,color:#fff
    classDef cpo fill:#76b900,color:#fff
```
**Say it:** A rack maxes ~**100kW on air**; **direct-liquid-cooling** pushes it to ~**1MW**; past that you must **spill to scale-across**. Of the watts, a growing share burns in **pluggable optics** (not just the switch ASIC) — which is exactly what motivates **co-packaged optics (CPO)**. Power is a network constraint. See [[D3 - Power and Cooling as Network Constraints]].

## 23. Subnet Manager control plane (bring-up & failover)
```mermaid
flowchart TD
    START([Fabric power-on / topology change]):::e --> DISC[Discovery sweep<br/>directed-route SMPs]:::sm
    DISC --> LID[Assign LIDs<br/>+ LMC]:::sm
    LID --> LFT[Compute routing<br/>program switch LFTs]:::sm
    LFT --> SA[Serve path records<br/>via the SA]:::sm
    SA --> STEADY{Steady state}:::ok
    STEADY -->|port flap / add / remove| LIGHT[Light sweep<br/>reconfigure delta]:::sm
    LIGHT --> STEADY
    subgraph ELECT["Master / standby election"]
        M[Master SM]:::master
        SB[Standby SM]:::sb
        M -. priority + GUID tiebreak .- SB
    end
    M --> DISC
    SB -.->|master lost| M
    classDef e fill:#2b6cb0,color:#fff
    classDef sm fill:#4a5568,color:#fff
    classDef ok fill:#76b900,color:#fff
    classDef master fill:#d69e2e,color:#fff
    classDef sb fill:#718096,color:#fff
```
**Say it:** The **subnet manager** is a control-plane reconcile loop — **discovery sweep → LID assignment → LFT programming → SA path-records → steady state**, with a **light sweep** on every port change. Two SMs are elected **master/standby** by **priority + GUID** to avoid split-brain. This is Kubernetes control plane + service discovery, in silicon. See [[C2 - Data Movement and RDMA]].

## Related
[[00 - Networking Diagnostics MOC]] · [[Networking Diagnostics Glossary]] · [[Study Guidelines & Roadmap]]
