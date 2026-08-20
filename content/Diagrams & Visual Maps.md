---
title: "Diagrams & Visual Maps"
tags:
  - nvidia
  - networking
  - diagnostics
  - diagrams
  - reference
  - interview-prep
last_validated: 2026-08-20
---

# Diagrams & Visual Maps

The graphs. Every mental model you need to be able to _redraw on a whiteboard_. Part of [[00 - Networking Diagnostics MOC]].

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

**Say it:** Scale-**up** uses memory-oriented access within an NVLink/NVSwitch domain. Scale-**out** carries messages between nodes or racks over InfiniBand or Ethernet. Scale-**across** connects sites. These are architectural boundaries, not guarantees about every product topology.

## 2. The gradient tensor's full journey (GPU A rack 1 → GPU B rack 2)

```mermaid
flowchart LR
    GA[GPU A HBM]:::g --> LOCAL1[Local topology<br/>PCIe and/or NVLink]:::sw
    LOCAL1 -->|GPUDirect-capable path| CX1[ConnectX NIC]:::nic
    CX1 --> L1[LinkX optic/cable]:::phy
    L1 --> S1[Leaf switch]:::sw
    S1 --> S2[Spine switch]:::sw
    S2 --> S3[Leaf switch]:::sw
    S3 --> L2[LinkX optic/cable]:::phy
    L2 --> CX2[ConnectX NIC]:::nic
    CX2 --> LOCAL2[Local topology<br/>PCIe and/or NVLink]:::sw
    LOCAL2 --> GB[GPU B HBM]:::g
    classDef g fill:#76b900,color:#fff
    classDef sw fill:#2b6cb0,color:#fff
    classDef nic fill:#805ad5,color:#fff
    classDef phy fill:#d69e2e,color:#fff
```

**Say it:** The actual GPU→NIC path is topology-dependent. GPUDirect RDMA can avoid a host-memory bounce; the fabric path then crosses adapters, cable/optics, and switches before the remote NIC reaches GPU memory. Verify the machine topology instead of drawing an automatic NVLink hop. See [[C1 - The Fabric Map]].

## 3. Software stack layers

```mermaid
flowchart TB
    APP[Framework: PyTorch / training loop]:::top
    NCCL[NCCL — collectives]:::top
    NET[Internal NCCL transport<br/>or external network plugin]:::mid
    UCX[UCX — optional in some stacks]:::mid
    VERBS[OFED / DOCA userspace · libibverbs]:::mid
    DRV["Driver (mlx5) — kernel"]:::low
    FW[Firmware]:::hw
    HW[ConnectX-9 / BlueField-4 silicon]:::hw
    APP --> NCCL --> NET --> VERBS --> DRV --> FW --> HW
    NCCL -. optional integration .-> UCX --> VERBS
    VERBS -. kernel bypass fast path .-> HW
    classDef top fill:#76b900,color:#fff
    classDef mid fill:#2b6cb0,color:#fff
    classDef low fill:#805ad5,color:#fff
    classDef hw fill:#4a5568,color:#fff
```

**Say it:** Your diagnostic tooling lives mostly at the **userspace verbs / driver seam**, but must _observe_ every layer — from firmware counters up to NCCL-level symptoms. The dotted line is the kernel-bypass path (no syscall per op). See [[C5 - Linux as the Debug Surface]].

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

**The punchline:** a one-sided WRITE does not require the remote CPU to copy each payload on the fast path. The remote application still owns setup, synchronization, authorization, and interpretation of the destination buffer. See [[C2 - Data Movement and RDMA]].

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

**Say it:** In a ring, data flows rank→rank in lockstep. One degraded link (red) throttles the _entire_ ring — everyone waits for the straggler. This is why synchronous training is hostage to its slowest link. See [[C3 - Fabric Behavior Under Load]].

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

**Say it:** The reaction is a _round-trip_ loop — its latency bounds how fast congestion control can respond. Too slow → queues overflow → PFC pauses. See [[C3 - Fabric Behavior Under Load]].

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

**Say it:** A cycle of buffer/PAUSE dependencies can stop progress. PFC-based Ethernet needs careful routing, priority/buffer mapping, and recovery. InfiniBand integrates credits, virtual lanes, and subnet routing, but it too depends on a correct deadlock-safe configuration. See [[C3 - Fabric Behavior Under Load]].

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

## 13. Supply-constrained output is a minimum, not a product

```mermaid
flowchart TB
    WAFER[Good compute die]:::c --> MIN{{minimum available<br/>across constraints}}:::op
    HBM[Qualified HBM]:::c --> MIN
    PKG[Advanced packaging<br/>and substrates]:::c --> MIN
    SYSTEM[System, networking,<br/>power and cooling readiness]:::c --> MIN
    MIN --> SHIP[Shippable systems]:::out
    SHIP --> REV[Revenue depends on<br/>demand, mix, timing and price]:::rev
    DEMAND[Customer demand]:::x --> REV
    classDef c fill:#2b6cb0,color:#fff
    classDef op fill:#4a5568,color:#fff
    classDef out fill:#76b900,color:#fff
    classDef rev fill:#d69e2e,color:#fff
    classDef x fill:#e53e3e,color:#fff
```

**Say it:** Output is limited by the tightest qualified resource across good die, HBM, packaging/substrates, and deployable systems. Revenue then depends on demand, mix, timing, price, and export rules. Never turn one bottleneck into a permanent law. See [[B1 - How a Chip Gets Built]].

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

**Say it:** Package → HGX-class baseboard/system building block → **NVL72** rack-scale NVLink domain → multi-rack scale-out fabric → site-to-site scale-across. Keep product generation and configuration explicit; “one shared memory” is a mental model, not literal cache-coherent host RAM. See [[B2 - From Chip to Rack to Cluster]].

## 15. Supply-chain tier map with chokepoints

```mermaid
flowchart TB
    LITHO["Lithography<br/>⚠ single source · ASML"]:::warn --> MAT[Materials / photoresist]:::t
    MAT --> FOUND["Foundry<br/>concentrated · qualified sources"]:::warn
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

**Say it:** Walk the chain lithography→materials→foundry→packaging→memory→substrates→optics→signal-integrity→power/cooling→assembly. Concentration and qualification lead time create risk, but NVIDIA's filing names both TSMC and Samsung as foundries; do not turn “important supplier” into an unsupported single-source claim. See [[B3 - The Players and the Supply-Chain Map]].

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

## 17. Ecosystem investment and customer demand

```mermaid
flowchart LR
    NV[NVIDIA]:::nv -->|equity, partnerships,<br/>platform support| CLOUD[Cloud / AI infrastructure company]:::c
    USERS[Independent end users]:::u -->|consume AI services| CLOUD
    FUND[Third-party capital]:::u -->|funds infrastructure| CLOUD
    CLOUD -->|may buy NVIDIA systems<br/>through direct or channel routes| NV
    classDef nv fill:#76b900,color:#fff
    classDef c fill:#2b6cb0,color:#fff
    classDef r fill:#d69e2e,color:#fff
    classDef u fill:#4a5568,color:#fff
```

**Say it:** Strategic investment can expand capacity, while independent usage and third-party funding help test whether demand is durable. Do not assume an invested dollar maps one-for-one to recognized NVIDIA revenue; inspect disclosures, channel terms, receivables, and end usage. See [[B5 - The Customers Are the Threat]].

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
    ALT["ROCm, custom stacks,<br/>higher-level compilers"]:::out
    ALT -. portability and substitution pressure .-> R5
    classDef core fill:#76b900,color:#fff
    classDef out fill:#e53e3e,color:#fff
```

**Say it:** The moat is accumulated across drivers, runtime, libraries, framework paths, tools, documentation, and trained users. Alternatives can erode it through compatibility, portability, workload specialization, or better economics, so compare outcomes instead of dismissing them. See [[B6 - Why It Holds - the CUDA Moat]].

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
    participant NT as NCCL transport/plugin
    participant VB as verbs
    participant PC as PCIe/GPUDirect
    participant OP as optics
    participant FB as leaf/spine/leaf
    participant RM as Remote GPU
    PT->>NC: AllReduce(gradients)
    NC->>NT: choose internal transport or plugin
    NT->>VB: post network work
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

**Say it:** One possible network path is framework → NCCL → internal transport or external plugin → verbs/network API → GPU/NIC path → fabric → remote rank. UCX is optional. Synchronization makes slow ranks visible, but exact barriers and paths depend on the algorithm and framework. See [[D2 - CUDA to Fabric - A Training Step on the Wire]].

## 22. Power/thermal envelope forces topology

```mermaid
flowchart LR
    RACK["Rack boundary<br/>GB200 ~120kW<br/>GB300 up to 142kW"]:::a --> ROW["Row / power domain<br/>multiple racks"]:::l
    ROW --> SITE["Data hall / site<br/>MW to GW planning"]:::x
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

**Say it:** Keep units straight: current NVL72 references are roughly **120–142kW per rack**; megawatts and gigawatts describe rows, halls, or sites. Cooling and power availability constrain placement and topology. Optics power is one reason vendors pursue co-packaged optics, not the only reason. See [[D3 - Power and Cooling as Network Constraints]].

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

## 24. B-cluster — business relation map

How the business notes depend on each other (not the same as reading order). B0 is the index B1/B2 unpack; B4/B5/B6 are the three threats B7 aggregates. The [[B0 - NVIDIA Business in One Page|B]]-track notes link back here. See also [[Reading Path & Map]].

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    B0["B0 · Business One Page"]:::hub
    B1["B1 · Chip Built"]:::b
    B2["B2 · Rack to Cluster"]:::b
    B3["B3 · Supply Chain"]:::b
    B4["B4 · Protocol War"]:::b
    B5["B5 · Customers"]:::b
    B6["B6 · CUDA Moat"]:::b
    B7["B7 · Risks & Scorecard"]:::hub
    B0 -->|unpacks supply box| B1
    B0 -->|unpacks systems box| B2
    B1 -->|supplies upstream half of| B3
    B2 -->|supplies channel half of| B3
    B4 -->|customers weaponize open standards| B5
    B5 -->|is why moat must exceed a matmul| B6
    B4 -->|open-networking risk| B7
    B5 -->|custom-silicon + concentration risk| B7
    B6 -->|moat-erosion risk| B7
    classDef hub fill:#76b900,color:#fff,stroke:#4a7500
    classDef b fill:#2b6cb0,color:#fff,stroke:#1a4a80
```

</div>

**Say it:** B0 is the one-page index; B1 (supply box) and B2 (systems box) each unpack one half of the B3 supply-chain map. The moat (B6) is what an open-standards attack (B4) and customer-owned silicon (B5) are measured against — and all three feed B7's risk register and scorecard. See [[B7 - Strategy Risks and Scorecard]].

## 25. C-cluster — technical relation map

The descent through the technical track: verbs → congestion → physics, read through Linux, built in Python, fused into the toolchain, sold as the job. The C-track notes link back here. See also [[Reading Path & Map]].

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    C1["C1 · Fabric Map"]:::c
    C2["C2 · RDMA"]:::c
    C3["C3 · Under Load"]:::c
    C4["C4 · Physical Layer"]:::c
    C5["C5 · Linux Surface"]:::c
    C6["C6 · Python"]:::c
    C7["C7 · Toolchain"]:::hub
    C8["C8 · Positioning"]:::role
    C1 -->|scale-out moves data by| C2
    C2 -->|transport under load| C3
    C3 -->|leading indicator = pre-FEC BER| C4
    C2 -->|read / registered via| C5
    C4 -->|counters read via| C5
    C5 -->|seam where tool sits| C6
    C3 -->|transport-plane counters| C7
    C4 -->|PHY / DDM-plane counters| C7
    C6 -->|language that builds| C7
    C7 -->|is the job you pitch| C8
    classDef c fill:#2b6cb0,color:#fff,stroke:#1a4a80
    classDef hub fill:#76b900,color:#fff,stroke:#4a7500
    classDef role fill:#d69e2e,color:#fff,stroke:#a06d1a
```

</div>

**Say it:** C1 orients; C2→C3→C4 descend from verbs to congestion to physics. C5 is the OS surface every counter is read through, C6 is the language tools are written in, and C7 fuses the transport-plane and PHY/DDM-plane counters into the job you pitch in C8. See [[C7 - The Actual Toolchain]].

## 26. D-cluster — deep-dive relation map

The deep dives interleave with the C-track rather than sitting after it: D1 supplies the topology C3 routes over, D2 threads the whole path, D3 constrains C1/C4/D2. The D-track notes link back here. See also [[Reading Path & Map]].

<div style="overflow-x:auto;">

```mermaid
flowchart TD
    C1["C1 · Fabric Map"]:::c
    C3["C3 · Under Load"]:::c
    C4["C4 · Physical Layer"]:::c
    D1["D1 · Topology"]:::d
    D2["D2 · Step on the Wire"]:::d
    D3["D3 · Power & Cooling"]:::d
    C1 -->|three scales wired into| D1
    D1 -->|provides the map C3 routes over| C3
    D1 -->|rails carry the collective in| D2
    D2 -->|integrates congestion + collectives| C3
    D3 -->|caps NVLink-domain size| C1
    D3 -->|thermal drives optics failure signature| C4
    D3 -->|throttled rank = step-1 stall| D2
    classDef c fill:#2b6cb0,color:#fff,stroke:#1a4a80
    classDef d fill:#805ad5,color:#fff,stroke:#553c9a
```

</div>

**Say it:** D1 names the topology C3's pathologies play out on; D2 threads C2+C3+C4+D1 into one training-step trace; D3 caps C1's NVLink-domain size, drives C4's thermal optics failure signature, and stalls a throttled rank in D2. See [[D2 - CUDA to Fabric - A Training Step on the Wire]].

## Related

[[Reading Path & Map]] · [[00 - Networking Diagnostics MOC]] · [[Networking Diagnostics Glossary]] · [[Study Guidelines & Roadmap]]
