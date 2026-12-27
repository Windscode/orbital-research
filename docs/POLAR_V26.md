# 天宫二号 POLAR 如何记录 GRB 170207A

同一次爆发有三段显著起伏。先把第一段与第二段各取 10 s，比较单位活时间内的净计数，再选择较弱的第三段，检查改变本底后结论是否还站得住。对任意一段，光变和能谱含有全部入选触发，只有部分触发能确定散射方位。响应图回答另一个问题，即指定入射能量的光子被记录后，重建能量可能落到哪些道。

## 原始资料与使用范围

数据来自 POLAR Collaboration 的 [GRB light curves 第 2 页](https://www.astro.unige.ch/polar/grb-light-curves?page=1)。[使用说明](https://www.astro.unige.ch/polar/content/readme-data-products)允许科学界使用数据产品，并要求在科学发表时引用目录论文并致谢数据提供方。本站仅提供自行计算的分箱、校验值和复算代码。原始逐事件表、响应原件和论文图像均未打包，未给原始产品另行指定许可。

We acknowledge the Department of Astronomy of the University of Geneva for providing the data products.

应引用 M. Kole et al. (2020), [The POLAR Gamma-Ray Burst Polarization Catalog](https://doi.org/10.1051/0004-6361/202037915), *Astronomy & Astrophysics* 644, A124。可对读[期刊全文](https://www.aanda.org/articles/aa/pdf/2020/12/aa37915-20.pdf)表 1、§4.2、图 7–11 和 [arXiv 原稿](https://arxiv.org/abs/2009.04871)。

复核日期为 2026-12-26 UTC。核对时，校方文件站的 HTTPS 证书匹配有困难。实际读取的是校方公开文件的 2025 年归档。可以对照[文件列表快照](https://web.archive.org/web/20251017084942id_/https://www.astro.unige.ch/polar/grb-light-curves?page=1)和[使用说明快照](https://web.archive.org/web/20260420163937id_/https://www.astro.unige.ch/polar/content/readme-data-products)。

| 机构原件 | 实际读取的快照（UTC） | 字节数 | SHA-256 |
| --- | --- | ---: | --- |
| [触发事件表](https://www.astro.unige.ch/polar/sites/default/Public/photons/data_GRB_for_170207A.root) | [2025-11-06 21:35:48](https://web.archive.org/web/20251106213548id_/https://www.astro.unige.ch/polar/sites/default/Public/photons/data_GRB_for_170207A.root) | 2,238,425 | `b0da4a9f8b3c0c9db71bdbff711f23d7394a8dbbec6fbb01f97d0b824ad4a87d` |
| [能量响应](https://www.astro.unige.ch/polar/sites/default/Public/photons/RMF_ARF_170207A.root) | [2025-11-06 21:15:05](https://web.archive.org/web/20251106211505id_/https://www.astro.unige.ch/polar/sites/default/Public/photons/RMF_ARF_170207A.root) | 147,183 | `8891b9d47676f27c0462ad9380e9a527660083cae16b302f41c1c919583b2ec3` |

程序同时检查 ROOT 文件头、文件末端指针 `fEND`、字节数、SHA-256 和 Internet Archive 的 CDX 内容摘要。CDX 的 `length` 指归档记录长度，不能直接和下载长度比较。两份原件的 CDX 内容摘要分别为 `BUZB22PR53CZC7TPV5TTQHDVRIER3V6Y` 和 `5HX732USSUQXX3OQUWGVETLEGXJ62HCQ`。本次再次从空目录下载并重算，输出逐字节一致。

机构目录还列出了 FITS 产品。本次未取得可独立核验的完整 FITS，因此选用同一场爆发的两份完整 ROOT。校方另列的偏振响应 `polarization_plus_data_170207A.root` 在取到的归档中只有 5,242,880 B，文件末端指针为 27,154,061 B。未使用这份截断文件。

## 核验和重建

在项目根目录运行以下两行即可**离线**检查，不需要 ROOT、NumPy 或网络。Python 检查固定文件摘要并独立计算表中数值。Node 使用项目已有的 TypeScript 依赖核对交互算法。

```sh
python public/repro/polar_burst.py --check public/data/polar/grb170207a.json
node scripts/test-polar-burst.mjs
```

如需从原始文件重建，在独立 Python 环境中运行以下命令。验证时使用 Python 3.14、NumPy 2.5.5、uproot 5.7.9。已有同一版本的原件时可放入 `raw` 目录，省略 `--download`。程序只对缺失的产品发起下载，先验证原件再用 uproot 读取。输入路径应位于站点的公开目录之外。

```sh
python -m pip install numpy==2.5.5 uproot==5.7.9
python public/repro/polar_burst.py --root test-results/v26/polar/raw --download --output test-results/v26/polar/rebuilt.json
python public/repro/polar_burst.py --check test-results/v26/polar/rebuilt.json
```

[聚合 JSON](../public/data/polar/grb170207a.json) 共 334,610 B，gzip 约 73 kB，SHA-256 为 `6a1008de2965e5fbec842797f027d7897b9b89fde2ba239a2150c3a5a2727878`。[重建脚本](../public/repro/polar_burst.py)固定输入和输出摘要。页面只需读取这份 JSON，所有选窗和分组由[浏览器端算法](../src/polar/burst.ts)执行。

## 时标与事件筛选

[GBM 通报 GCN 20630](https://gcn.nasa.gov/circulars/20630)与目录 §4.2 共同采用 2017-02-07 21:45:03.67 UTC 为触发零点。事件相对时间为 `tunix − 1486503903.67` 秒，直接使用 Unix 时间戳。[POLAR 初报 GCN 20645](https://gcn.nasa.gov/circulars/20645)采用 21:45:04.00 UTC，零点比这里晚 0.33 s。

`polar_out` 树已有合作组的清理和标定。最早、最晚的记录分别约在 21:43:20.005 和 21:47:29.999 UTC。每行代表一次保留下来的探测器触发，可能来自本底，不能据此直接推回入射光子数。`Energy` 为各闪烁棒重建沉积能量之和，单位 keV。[Li 等的在轨标定报告](https://arxiv.org/abs/1805.07605)说明了噪声、非线性、温度与串扰等影响。

| 操作 | 计数 |
| --- | ---: |
| 原始清理表 | 248,499 |
| 排除相对时间 [−100, 145) s 以外的触发 | 4,382 |
| 再排除沉积能量 [10, 750) keV 以外的触发 | 218 |
| 保留用于光变和能谱 | 243,899 |
| 其中有可用方位角 | 130,673 |
| 其中方位角缺失 | 113,226 |

所有区间左闭右开。时间、沉积能量、方位的联合分箱保存为一维整数数组 `counts`。下标为 `(时间箱 × 6 + 能段) × 25 + 方位槽`，从 0 起算。时间有 980 箱，每箱 0.25 s。六个能段的边界依次为 10、50、100、150、300、500、750 keV。能段宽度不同，比较每 keV 计数率时还须除以各自的宽度。选择能段会改变光变和方位分布，能谱保留六段以便交叉比较。

`scatter_angle` 是仪器平面内的方位角。角度由沉积能量最大的棒和与它不相邻、沉积能量最大的另一根棒确定，0° 沿与飞行方向垂直的仪器 x 轴。单棒触发、只有相邻棒或有棒超量程等情况会记作 −1。槽 0–23 覆盖 0° 到 360°，每槽 15°。257 条标为 360° 的记录与 237 条标为 0° 的记录同在首槽。槽 24 单列所有 −1，保留其时间和能段。

## 有效曝光、本底和计数误差

[Produit 等的仪器报告 §6.1.4](https://arxiv.org/pdf/1709.07191)指出死时间主要来自各模块的前端电子学。使用说明把占比写作 `dead_fraction`，本次 ROOT 文件的实际分支名为 `dead_ratio`。[POLAR 数据读取代码](https://github.com/grburgess/polarpy/blob/7390560bc691f8339ee71d5aa7bce920a2fe70f8/polarpy/polar_data.py)和 [threeML 2.6.1 的曝光计算](https://github.com/threeML/threeML/blob/v2.6.1/threeML/utils/time_series/event_list.py#L970-L989)都可核对这一字段的含义。不能给每个触发一律扣除相同的微秒数。

对第 i 个基础时间箱，取其中所有入选触发的死时间占比算术平均值 dᵢ，估计活时间 eᵢ = 0.25 × (1 − dᵢ) s。各基础箱都有样本，最少 182 次。结果取整到纳秒写入 `liveNs`，这只是存储精度。关闭校正时 eᵢ = 0.25 s。后续能段和方位子集共用同一组 eᵢ，保证改变显示步长时总曝光不变，各子集计数率相加也可复原总计数率。

这是基于公开数据的近似。threeML 在所给区间内求均值，[它对能量和方位事件分别传递死时间](https://github.com/threeML/threeML/blob/v2.6.1/threeML/utils/data_builders/time_series_builder.py#L1348-L1414)。本站统一了基础时间箱和筛选样本。以 [0, 25) s 为例，逐 0.25 s 累加得到 23.99515 s，改成整窗对触发求均值得 23.82406 s，仅取有效方位触发再逐箱累加得 23.77162 s。这三种口径的差距提示曝光处理也会引入系统差异。

默认把 [−75, −10) 和 [55, 110) s 作为前、后两个安静区，留出第三段爆发及其尾部。它们是本站选择的本底窗。论文图 7 展示了部分本底，不能由该图恢复原作者全部拟合设置。[Burgess 等的分析方法](https://www.aanda.org/articles/aa/pdf/2019/07/aa35056-19.pdf)为每个方位道拟合随时间变化的多项式。这里用两个平均率建立更容易逐项检查的近似。

1. 记录各窗的计数 N、活时间 E = Σ eᵢ 和时间质心 x = Σ(eᵢ × 箱中心时间) / E。以 S 表示信号，L、R 表示前后本底。
2. 线性本底取 w = (x_S − x_L) / (x_R − x_L)。单用前窗取 w = 0，单用后窗取 w = 1。合并两侧并假定本底恒定时取 w = E_R / (E_L + E_R)。
3. 设 a = E_S (1 − w) / E_L，b = E_S w / E_R。信号内预计本底为 B = a N_L + b N_R，净计数为 N_S − B。计数和净计数分别除以 E_S 得到单位活时间的率。光变图对每个时间箱重复计算，在两个质心之外属于外推。
4. 固定曝光和权重、假设互不重叠的窗内计数服从独立泊松分布，用实际计数估计方差。净计数的 σ² = N_S + a² N_L + b² N_R。光变箱若与本底窗共享计数，还应减去 2a N_{S∩L} + 2b N_{S∩R}。不同光变箱共用本底，计算整段误差时须从整段计数重算。

保留负净计数。这里的 σ 仅反映上述统计近似，未覆盖本底形状、曝光估计、位置、响应及标定误差。稀疏道中的正态近似可能很差，零计数给出的零估计方差不能用来宣称无不确定性。

| 信号窗（s） | 记录次数 | 曝光（s） | 预计本底 | 净计数 ± σ | 净率（s⁻¹） |
| --- | ---: | ---: | ---: | ---: | ---: |
| [0, 25) | 41,650 | 23.99515 | 22,414.62 | 19,235.38 ± 215.11 | 801.64 |
| [0, 10) | 17,068 | 9.58761 | 8,938.83 | 8,129.17 ± 133.49 | 847.88 |
| [15, 25) | 19,747 | 9.55766 | 8,945.36 | 10,801.64 ± 143.13 | 1,130.16 |
| [30, 50) | 20,703 | 19.37169 | 18,223.64 | 2,479.36 ± 155.72 | 127.99 |
| [0, 50) | 67,009 | 48.21567 | 45,185.18 | 21,823.82 ± 293.72 | 452.63 |

上表使用 10–750 keV、活时间校正和线性本底。前两段分别与目录 §4.2 的两个 10 s 分析窗对齐，较弱的 [30, 50) s 为本站选窗。在 [0, 25) s 内，若只用前窗，净率变为 814.84 s⁻¹。只用后窗为 784.83 s⁻¹，合并两窗假定本底恒定为 801.09 s⁻¹。在线性本底下改用自然经过时间，净率降至 759.19 s⁻¹。

## 窗内累计时间和目录值

`polarDuration(curve, signal)` 对完整落在所选窗内的时间箱积分。每一步增加净率乘该箱的实际跨度，以补偿活时间损失。保留负增量，对终值的 5% 和 95% 分别找第一次向上穿越的位置，假定箱内速率恒定做线性内插。若总量不为正、数据有缺口、时间箱和窗口不对齐或读数无效，返回 `null`。比较不同显示步长时可始终传入 0.25 s 曲线。弱信号下，早期一次涨落也可能造成上穿，读数会很不稳定。

| [0, 50) s 内的本底选择 | 5% 时刻（s） | 95% 时刻（s） | 相距（s） |
| --- | ---: | ---: | ---: |
| 线性 | 2.298 | 40.194 | 37.896 |
| 只用前窗 | 2.312 | 40.315 | 38.002 |
| 只用后窗 | 2.307 | 40.156 | 37.849 |

若把窗口缩到 [0, 25) s，第三段被排除，线性本底读数缩短为 19.450 s。目录表 1 和 §4.2 的 POLAR **T₉₀ 为 38.76 ± 0.26 s**，能量范围为 10–750 keV。本站 50 s 窗内的近似结果与目录相差约 0.86 s，尚未复现目录拟合和误差评估，不能套用其 ±0.26 s。POLAR 初报给出约 20–500 keV 的 39.47 s，GBM 初报则给出 50–300 keV 的约 39 s。零点、筛选、仪器、能段与分析阶段都要分别记录。

## 能量响应和方位分布的边界

专用响应文件的 `rsp` 为 150 × 150 矩阵。ROOT 横轴是重建道，纵轴是入射道。两轴的直方图编号不能当作 keV 读取。本次以文件中的 `ER_low`、`ER_high` 和 `EM_bounds` 为准，通道边界从 2.5 至 752.5 keV，每道宽 5 keV，中心从 5 到 750 keV。这与说明页对典型产品给出的首道边界有差异。响应使用原生全范围，和光变的 [10, 750) keV 筛选分开。

对每个入射道，先对 `rsp` 沿重建轴求和得到有效面积 A。重建轴每五道合为一组，写出 30 个面积贡献，`areaMicro` 顺序为入射道优先，单位为百万分之一 cm²。总面积量化误差不超过 0.000015 cm²。若 A > 0，各组面积除以 A 得到**以该入射道且已探测为条件**的重建能量分布。A = 0 时概率无定义。面积与条件概率都不能直接解出观测源的入射能谱。

| 入射道中心（keV） | A（cm²） | 概率最大的重建区间（keV） | 条件概率 |
| ---: | ---: | --- | ---: |
| 5 或 10 | 0 | 无 | 未定义 |
| 100 | 33.000 | [27.5, 52.5) | 46.08% |
| 200 | 222.000 | [52.5, 77.5) | 40.66% |
| 500 | 398.000 | [227.5, 252.5) | 10.37% |
| 750 | 396.251 | [327.5, 352.5) | 6.84% |

逐道用独立的 `Graph × RMF_XX` 校验矩阵方向和尺度，各元素差小于 10⁻⁶ cm²。少数高能 RMF 的和略高于 1，最大偏差约 0.000634，因此以 `rsp` 的实际列和归一化。750 keV 道的 `Graph` 为 396 cm²，直接求和为 396.2511 cm²。前两道虽有 RMF 数值，实际面积均为零。响应还取决于源方向和探测器温度，未套用论文与 GBM 联合拟合中的跨仪器面积修正。

目录 §4.2 给出的入射离轴角是 67.2°，图 8 的 85° 是另一种模拟条件。离轴照射和仪器几何本身就能造成方位分布不均匀。没有完备的偏振响应、入射谱、姿态与系统误差模型时，不能由这里的方位计数给出偏振度或天球偏振角。本例只复核探测器坐标中的触发、净计数和能量响应。

## 网页重放与装置图

[查看默认数据](https://windscode.github.io/orbital-research/#/research?view=polar)或[重放一次自定义分析](https://windscode.github.io/orbital-research/#/research?view=polar&signal=0,40.25&band=1&background=after&step=2&net=1&incident=750&channel=12&sector=23)。第二个链接的信号窗是 [0, 40.25) s，光变只用 50–100 keV，后窗估计本底，每 2 s 合箱。响应表的 750 keV 是独立选定的入射道。仪器读出的沉积能量不等于入射能量。CSV 的 time 与 azimuth 记录采用所选能段，energy 记录始终列出六个能段各自的积分。response 使用原生响应边界，零面积时 p_given_detected 留空。各条记录均包含 T₀、前后本底、信号窗、方法和显示箱宽。

光变线用整箱选峰。信号窗的积分和时长回到 0.25 s 基础箱，端点与 2 s 显示箱错开时同样适用。默认前两段读出 19.450 s，扩到 50 s 后为 37.896 s。弱尾部对 95% 时刻的影响明显大于对 5% 时刻的影响。对照 [Kole 等 §4.2](https://www.aanda.org/articles/aa/pdf/2020/12/aa37915-20.pdf#page=12) 时请保留本页的选窗和本底约定。

[装置论文图 2 与 §5](https://arxiv.org/pdf/1709.07191#page=8)提供塑料闪烁棒的截面、端部收窄和耦合垫信息。三维件见 `src/polar/detector.ts`。阵列与读出模块均为本站据此绘制的解释图，省略外封装，支架和电路板间隔、颜色、分开展示量为示意。用 `python scripts/render-polar.py` 从现有模型重新渲染。康普顿图假定静止自由电子和单次散射，电子静能取 [CODATA 2022](https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf#page=45) 给出的 510.99895069 keV。由入射与出射光子的动量差确定反冲方向，前向零反冲时不画箭头。这里的三维散射角和第 4 节的探测器方位角相互独立。

`node scripts/test-polar-controls.mjs` 遍历 150 个入射能量与 181 个角度，检查能量及二维动量守恒。还检查 2,000 次窗边调整、103,136 次光变取点、7,590 行导出值、两种极端本底以及 URL 往返。原始矩阵、计数和独立本底计算另见 `scripts/test-polar-burst.mjs`。
