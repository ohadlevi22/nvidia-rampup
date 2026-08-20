---
title: "Sources & Freshness"
tags:
  - nvidia
  - sources
  - validation
last_validated: 2026-08-20
---

# Sources & Freshness

This vault mixes durable mechanisms with fast-moving company facts. It was reviewed on **2026-08-20**. A page-level `last_validated` date means the time-sensitive claims on that page were checked; it does not mean a product roadmap is guaranteed.

## Source hierarchy

Prefer sources in this order:

1. **SEC filings** for revenue, margins, concentration, commitments, risks, and the company's own accounting definitions.
2. **Official technical documentation and specifications** for architecture, protocols, limits, and configuration.
3. **Company or consortium announcements** for launches, partnerships, and stated roadmaps; treat performance claims as vendor claims until independently benchmarked.
4. **Partner filings/announcements** for the other side of a transaction.
5. **Credible secondary reporting** only when a material fact is not publicly disclosed; label estimates and ranges explicitly.

Never promote an analyst estimate into a company fact. Avoid unnamed “largest customer” guesses. Separate an announcement, a nonbinding intention, a purchase commitment, a shipment, installed capacity, and paid utilization.

## Core primary sources

### Company and financials

- [NVIDIA FY2026 Form 10-K](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm)
- [NVIDIA Q1 FY2027 Form 10-Q](https://www.sec.gov/Archives/edgar/data/1045810/000104581026000052/nvda-20260426.htm)
- [NVIDIA Q1 FY2027 financial results](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-First-Quarter-Fiscal-2027/default.aspx)
- [NVIDIA annual reports and proxies](https://investor.nvidia.com/financial-info/annual-reports-and-proxies/default.aspx)

### Current platform

- [NVIDIA Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/) — preliminary specifications; values can change.
- [Rubin platform announcement](https://nvidianews.nvidia.com/news/rubin-platform-ai-supercomputer)
- [NVIDIA Data Center products](https://www.nvidia.com/en-us/data-center/products/)
- [NVLink](https://www.nvidia.com/en-us/data-center/nvlink/)
- [Spectrum-6 hardware specifications](https://networking-docs.nvidia.com/sn6000hw/specifications)
- [DGX GB rack hardware guide](https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html)
- [DSX infrastructure platform](https://nvidianews.nvidia.com/news/dsx-infrastructure-ai-factory)

### Networking and data movement

- [RDMA Aware Networks Programming User Manual](https://docs.nvidia.com/rdma-aware-networks-programming-user-manual-1-7.pdf)
- [Current Cumulus Linux RoCE guide](https://docs.nvidia.com/networking-ethernet-software/cumulus-linux/Layer-1-and-Switch-Ports/Quality-of-Service/RDMA-over-Converged-Ethernet-RoCE/)
- [GPUDirect RDMA documentation](https://docs.nvidia.com/cuda/gpudirect-rdma/)
- [NCCL documentation](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/)
- [Ultra Ethernet 1.0 specification](https://ultraethernet.org/uec-1-0-spec)
- [UALink specifications](https://ualinkconsortium.org/specification/)

### Ecosystem and alternatives

- [Google Cloud TPU documentation](https://docs.cloud.google.com/tpu/docs/tpu7x)
- [AWS Trainium](https://aws.amazon.com/ai/machine-learning/trainium/)
- [Meta MTIA engineering overview](https://engineering.fb.com/2024/08/22/ml-applications/meta-mtia-hardware-co-design/)
- [Microsoft Maia overview](https://azure.microsoft.com/en-us/blog/microsoft-azure-delivers-purpose-built-cloud-infrastructure-in-the-era-of-ai/)

## Refresh triggers

Refresh B0, B5, and B7 after each NVIDIA 10-Q/10-K. Refresh B1–B4 and C1 when a new platform ships or an interconnect specification changes. Refresh D3 when rack/platform power specifications become public. Re-run the whole link and build validation after dependency upgrades.

## Known scope limits

- Product specifications labeled “preliminary” are plans, not warranties.
- NVIDIA's public accounting does not provide a standalone revenue line for every product family.
- Customer identities behind concentration figures are not disclosed; this vault does not guess them.
- Supply-allocation percentages from analyst reports are deliberately excluded from the core path unless clearly labeled as estimates.
- Vendor performance claims describe vendor-stated results, not neutral benchmarks.

## Related

[[B0 - NVIDIA Business in One Page]] · [[B7 - Strategy Risks and Scorecard]] · [[E1 - Business Familiarity Capstone]]
