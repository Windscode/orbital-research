# K2 的两轮指向和星像漂移

专题入口为 `#/research?view=k2-drift`。观测覆盖 2015 年 K2 第 5 季（C05）。主例为 [《K2 手册》图 15–17](https://archive.stsci.edu/k2/manuals/k2_handbook.pdf#page=43)选取的 EPIC 211414081。它离视轴约 5.66°，能清楚显示滚转对像元位置的影响。对照星 EPIC 211412252 在同一 CCD 输出通道，角距约 103.513″，各有独立的目标像元窗口。

## 可直接复查的现象

以下参数追加到专题入口。两星的 A、B 标记只在本专题使用。

| 参数 | 现象与检查方法 |
|---|---|
| `&lc=108593&sc=4` | 第 4 格为 SC 3246253，带确定喷气位。滚转误差读数在此格内从约 +19″ 降到 0″ 附近。以任务孔径计算，前后两帧 A 的列质心移 −0.6550 px，B 移 −0.5912 px。 |
| `&lc=108605` | 卸载期间两星都缺失校准像元。工程遥测仍有 442 条 X 轴误差样本。窗口前后轮 1 转速增加 1924.23 rpm，轮 3 减少 1699.32 rpm。 |
| `&lc=108689` | 同一确定喷气 LC 有两格 SC 带确定喷气位，分别是第 4、6 格。按窗口计数与按动作计数有区别。 |
| `&lc=108701` | 第二次卸载。比较两次卸载的峰值，留意遥测纵轴自动变化。 |
| `&lc=108592&aperture=wide&axis=row&star=b` | 7 × 7 方框切进 B 左下的另一处亮源。改回任务孔径，查看两星行向相关系数与 B 的几何残差。 |
| `&lc=108667` | 工程编号式产生一条跨界样本。图上会说明长窗口与短窗口的取样差异。 |
| `&lc=108737` | B 的质量整数比 A 多 8192，说明该星孔径关联的辅助像元行或列检出宇宙线。 |
| `&intervals=raw&unload=107645` | 逐个检查 199 个确定喷气窗口。全季转速图从首次卸载看起。 |

焦面结构见 `#/vehicles?model=kepler&part=focal-plane`，轮组可控性见 `#/knowledge?read=lesson%2Fwheel-authority`，任意孔径练习见 `#/research?view=tess`。本页的孔径比较给两星应用同一选择规则，各星的窗口、掩模和归一化基准各自独立。

## 原始产品

观测来自 Kepler 任务，由空间望远镜科学研究所（STScI）的 MAST 提供。[MAST 使命署名](https://archive.stsci.edu/publishing/mission-acknowledgements)中说明，美国参与机构的经费由 NASA 科学任务理事会提供。AURA 依据 NASA 合同 NAS5–26555 运营 STScI。参见 [K2 数据集](https://doi.org/10.17909/t9-6zdf-eh42)、[K2 工程遥测](https://doi.org/10.17909/t9-pr3a-mf61)、[完整 C05 目标表](https://keplergo.github.io/KeplerScienceWebsite/data/campaigns/c5/K2Campaign5targets.csv)和 [MAST 产品下载目录](https://archive.stsci.edu/missions-and-data/k2/k2-bulk-downloads)。

两星均在模块 6、通道 13，C05 第 31 版。手册第 44 页一处文字写成 EPIC 211414082。本专题采用前一页、第 45 至 47 页图注和实取 FITS 主头一致的编号 211414081。

| 天体 | 目标像元 TPF | 光变曲线 |
|---|---|---|
| A · 211414081，Kp 12.447 | [长采样，11 列 × 11 行](https://archive.stsci.edu/missions/k2/target_pixel_files/c5/211400000/14000/ktwo211414081-c05_lpd-targ.fits.gz) | [长采样](https://archive.stsci.edu/missions/k2/lightcurves/c5/211400000/14000/ktwo211414081-c05_llc.fits)、[短采样](https://archive.stsci.edu/missions/k2/lightcurves/c5/211400000/14000/ktwo211414081-c05_slc.fits) |
| B · 211412252，Kp 12.617 | [长采样，11 列 × 10 行](https://archive.stsci.edu/missions/k2/target_pixel_files/c5/211400000/12000/ktwo211412252-c05_lpd-targ.fits.gz) | [长采样](https://archive.stsci.edu/missions/k2/lightcurves/c5/211400000/12000/ktwo211412252-c05_llc.fits) |

工程遥测按测量参数打包。MAST 的 [KSCI-19150-001](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/kepler/_documents/KSCI-19150-001.pdf) 列出所用参数、单位和文件。脚本始终先请求字节 0–5759 核对主头与表头，再以 HTTP Range 请求数据。下列字节区间首尾均含，行号从零开始。每端多读一条用来验证边界，核对后丢弃。完整 URL 见[数据索引](../public/data/k2/c05.json)。

| 工程表 | 请求字节范围 | 保留的零基行 | 有效条数 |
|---|---|---|---:|
| ktwo_anc-eng_ADATTERRX.fits | 464322745–469080629 | 8442128–8528632 | 86,505 |
| ktwo_anc-eng_ReactionWheelSpeeds.fits | 14419310–16547648 | 182451–209389 | 26,939 |

[工程手册图 2](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/kepler/_documents/KSCI-19150-001.pdf#page=19)的 MJD 范围 57160 至 57164 对应 UTC 2015 年 5 月 18 日至 22 日零时。取公共时间戳在此半开区间内的 LC 108575–108770，共 196 帧，连同按工程表 LC 编号归入这些窗口的完整读数。四秒遥测首尾实为 MJD 57159.999521678 和 57164.004476134。局部图在相邻误差读数相隔超过 6 秒处断开。工作轮转速的典型采样间隔约 239.9 秒，不能反演单次喷气过程。

## Lightkurve 的质量筛选与空时间

专题末尾的「观测依据」可以切换质量掩码。把当前窗口调到 LC 108605，先试 `default` 再试 `none`。默认读取时这一行消失，关闭筛选后这行还在，但像元缺测，工程包仍有 442 条滚转样本。工程事件计数和测光数据清理需要分开做。

用 [Lightkurve 2.6.0](https://pypi.org/project/lightkurve/2.6.0/) 实读五份 C05 DR31 FITS。下表前两列统计两颗星的长采样，格式为「像元行 / 光变行」。后三列统计像元表中保留的标记窗口，两颗星结果相同。标记可以重叠，37 个卸载窗口本身也都带有确定喷气位。

| `quality_bitmask` | 星 A | 星 B | 确定喷气 | 可能喷气 | 飞轮卸载 |
| --- | ---: | ---: | ---: | ---: | ---: |
| none · 0 | 3663 / 3657 | 3663 / 3657 | 199 | 2 | 37 |
| default · 1130799 | 3446 / 3446 | 3446 / 3446 | 0 | 2 | 0 |
| hard · 1664431 | 3419 / 3419 | 3430 / 3430 | 0 | 0 | 0 |
| hardest · 2096639 | 3412 / 3412 | 3419 / 3419 | 0 | 0 | 0 |

质量筛选保留 `(QUALITY & mask) == 0` 的行。两星各有六行原始 TIME 为 NaN，长采样编号为 108055–108057、110167–110169。即使设置了 `none`，[KeplerTargetPixelFile](https://lightkurve.github.io/lightkurve/reference/api/lightkurve.KeplerTargetPixelFile.html) 的 `time` 属性也会把这些行的时刻显示成 BKJD 0，而 `lk.read` 读光变时直接跳过它们。星 A 的短采样光变同样从原始 109890 行变为 109710 行，默认掩码下只剩 108780 行。按数组下标拼接两类产品会错位，需先查原始 `CADENCENO` 与 `TIME`。

下例假定五份科学产品已放到 `k2-cache`。先在独立 Python 环境运行下列命令也可自动取回缺少的文件。它不下载工程大表。复查时使用 Python 3.14.0、NumPy 2.5.5、SciPy 1.18.1、Astropy 8.0.3、Lightkurve 2.6.0，未用可选的 PRF 模型拟合模块。Lightkurve 2.6.0 的依赖声明未为 Python 3.14 自动指定 SciPy，安装命令单列此项。

```sh
python -m pip install lightkurve==2.6.0 scipy
python public/repro/k2_drift.py --lightkurve --cache k2-cache
```

```python
import lightkurve as lk
import numpy as np

prefix = "k2-cache/ktwo211414081-c05_"
tpf = lk.KeplerTargetPixelFile(prefix + "lpd-targ.fits.gz", quality_bitmask="none")
lc = lk.read(prefix + "llc.fits", quality_bitmask="none")
rows = tpf.hdu[1].data
ok = np.isfinite(rows["TIME"])
assert rows["CADENCENO"][~ok].tolist() == [108055, 108056, 108057, 110167, 110168, 110169]
assert np.array_equal(rows["CADENCENO"][ok], lc.cadenceno)
assert np.array_equal(tpf.nan_time_mask, ~ok)
assert np.count_nonzero(rows["QUALITY"] & 1048576) == 199
tpf.hdu.close()
```

脚本先核每个原件的 SHA-256、FITS 校验和、产品版本、时间系统与编号，再对四种掩码逐行比对返回的编号、质量字和时间值。默认组直接省略关键字，验证真实默认行为。数值规则可查 [2.6.0 发布包](https://pypi.org/project/lightkurve/2.6.0/#files)内的 `lightkurve/utils.py`、`targetpixelfile.py`、`io/generic.py` 和 `io/kepler.py`。页面只用观测包重算长采样计数，离线检查无需安装 Lightkurve。以上结论针对这个版本与这些 K2 产品，TESS 的数据源和掩码另查 `#/resources?read=resource%2Flightkurve`。

## 三种时间坐标

1. [KSCI-19116-003 表 1](https://archive.stsci.edu/k2/manuals/k2_handbook.pdf#page=10)给出 C05 的长采样编号 107552–111214，短采样编号 3215020–3324909。原数据含这两个连续整数区间的所有行，分别为 3,663 与 109,890 行。每个 LC 对应从 `3215020 + 30 × (LC − 107552)` 开始的 30 个 SC。网页参数 `sc` 取组内一基序号 1–30。长、短表的 TIMEDEL 分别为 1765.462885942 s、58.848762865 s。采样周期包含读出，不等于净曝光时间。
2. TIME 以 BJD<sub>TDB</sub> − 2454833 表示，TIMEPIXR 为 0.5。因为两星方向不同，同组的 TIME 在重放窗口内相差最多 0.10722 s。参照 [MAST 档案手册第 16 页](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/k2/_documents/MAST_Kepler_Archive_Manual_2020.pdf#page=16)，公共采样时间戳取 `TIME − TIMECORR + 54832.5`，单位日，与两星整季记录逐行相符。页面给出 UTC 约值。单目标时片还涉及 `0.25 + 0.62 × (5 − TIMSLICE)` 秒，两星 TIMSLICE 都是 3。只按公共采样编号对齐，不将 1.49 s 的时片量加到工程表。比较有效 SC 的每组均值与 LC 的公共戳，整季最大差为 0.144763 s，四天内为 0.011231 s。
3. 工程表使用 MJD 测量戳，LC、SC 列来自[工程手册式 1 和式 2](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/kepler/_documents/KSCI-19150-001.pdf#page=12)。令 `u = MJD − 56728.01285243`，两式分别取 `48.9390076863 u + 87434 + 0.0011` 与 `1468.17023059 u + 2611480 + 0.0333` 的整数部分。短采样放大图用后一式的连续坐标。编号独立取整，在 MJD 57161.899845567 得到 LC 108667、SC 3248500，后者已进入下一长窗口。该条读数保留在 LC 108667 的整帧均值中，短刻度图不强行挪动它。其余 86,504 条均一致。

## 喷气标志与轮速交叉核验

[JPL 方案说明](https://science.jpl.nasa.gov/projects/k2/)描述双轮控制 Y、Z 轴，并利用轨道面附近的观测方向减小 X 轴所受的太阳光压力矩。文中给出约 12 h 修正漂移、48 h 卸载角动量的安排。[飞行手册第 2.1.2 节](https://archive.stsci.edu/k2/manuals/k2_handbook.pdf#page=13)记录每 12 个 LC 后自主判断是否需要修正，典型喷气只有 20–100 ms。判断周期约 5.884876 h，动作是否发生要看当时的指向。

[表 2-3](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/k2/_documents/MAST_Kepler_Archive_Manual_2020.pdf#page=18)及[早期版本附录 A](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/k2/_documents/KSCI-19116-002.pdf#page=37)的位号从 1 开始。读取长采样 QUALITY 及短采样 SAP_QUALITY，按位与掩码判断。长采样逐行与同星光变文件的 SAP_QUALITY 复核。两星的喷气位与卸载位相同。

| 掩码 | 说明 | A 的整季 LC |
|---|---|---:|
| 1048576 | 确定该窗口有推力器工作 | 199 |
| 524288 | 可能有推力器工作 | 2，仅首尾 |
| 32 | 反作用轮卸载 | 37，均同时带 1048576 和 32768 |
| 32768 | 非精指向 | 43 |
| 65536 | 未采集 | 6 |

[Kepler 与 K2 管线发布说明](https://keplergo.github.io/KeplerScienceWebsite/k2-pipeline-release-notes.html)指出推力器信息每 16 s 报告一次，靠近边界时可能无法判断动作属于哪一格短采样。199 个确定 LC 中，187 个至少有一个确定 SC，另 12 个仅能找到可能 SC。整季 365 个 SC 确定、239 个可能。没有将这些窗口解释成精确点火时刻，也无法据此确认哪只推力器动作。

连续含 1048576 的 LC 合并为一组，比相邻两组的首个 LC 编号。C05 的 185 个组首都满足 `LC mod 12 = 5`。编号 108055–108057、110167–110169 未采集，跨越其中任一行的间隔不计。184 段中保留 182 段。

| 组首间隔（LC） | 12 | 24 | 36 | 48 | 84 | 96 |
|---|---:|---:|---:|---:|---:|---:|
| 名义间隔（h） | 5.885 | 11.770 | 17.655 | 23.540 | 41.194 | 47.079 |
| 段数 | 105 | 56 | 10 | 9 | 1 | 1 |

合并规则便于读出采样规律，无法保证同组窗口仅含一次动作。原始窗口的 196 段有效间隔另外保留。37 个带卸载位的 LC 全部相隔 96 个 LC，剔除 2 个跨空档的间隔后，34 段公共时间戳差的中位数为 47.079025 h。全季的间隔数据支持约两天一次卸载，也显示 12 h 不能准确描述这季的所有喷气窗口。

[轮速记录与失效过程](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/kepler/_documents/KSCI-19150-001.pdf#page=21)中，2 号、4 号轮在进入 K2 前已经失效。本季读取它们的转速全为零，压缩包只保存 1 号、3 号轮。对每个卸载 LC，以前一 LC 最后一条与后一 LC 第一条遥测之差计算转速变化。两轮有符号变化的中位数为 +1707.65 和 −1699.32 rpm。37 处都从较低转速绝对值回到较高转速绝对值。飞轮卸载为后续控制恢复转速余量，不能一律理解成减速。这一统计不含轮轴空间方向及惯量，不能直接给出角动量变化矢量。

[KeplerGO 第 5 季质量公告](https://keplergo.github.io/KeplerScienceWebsite/k2-data-release-notes.html)列出 DR31 的 74 个短采样像元标定异常目标，其中有 B（EPIC 211412252）。本例的星像和孔径提取使用两星的长采样，公告确认该类记录不受这项问题影响。短采样只使用 A（EPIC 211414081）。扩展前应核对产品版本、受影响目标表与重新处理记录。

## 像元、孔径与几何

两星都用 TPF 的 FLUX。单位为 e⁻/s，BACKAPP 为真。画面采用固定反双曲正弦色阶，低于零的像元仅在显示时压至最暗，计算时保留原值。APERTURE 的 1 位代表采集，2 位代表任务孔径。参见 [STScI 的 K2 目标像元说明](https://spacetelescope.github.io/notebooks/notebooks/MAST/K2/K2_TPF/k2_tpf.html)。固定方框以 1CRPX5、2CRPX5 减 1 后取最近整格为中心，只用采集格。F 为所选像元通量之和，质心为列号或行号的通量加权均值。任何所选格无有效值、没有格子或 F 不为正，均不返回质心。CCD 列向右、行向上，读数加上 FITS 的 1CRV5P、2CRV5P 原点。全 196 帧中有 194 帧可测，另两帧带卸载位，图上保留空档。

两星任务孔径分别有 17、14 个像元。与长采样文件 SAP_FLUX 的最大绝对差为 0.014481 与 0.009888 e⁻/s。统计取两星质量同时为零的 188 帧。归一化为 `1000 × (F / median(F) − 1)`，以下比较相对中位数的均方根偏差。图中时间序列可显示有标志的有效观测，相关系数与均方根统计不含它们。

| 孔径 | A（‰） | B（‰） | 两星质心行向相关系数 |
|---|---:|---:|---:|
| 任务孔径 | 6.1875 | 11.6870 | +0.99964 |
| 中心 3 × 3 | 5.8657 | 26.1994 | +0.99964 |
| 中心 7 × 7 | 0.4106 | 22.2644 | −0.86561 |
| 全采集窗 | 0.8651 | 30.7930 | +0.82229 |

B 的 7 × 7 选区穿过一个邻近亮源，通量中位数从约 121,868 增到 219,416 e⁻/s。此时星像自身的位移与光线混入/移出选区的效应难以分开。改用任务管线原有 PDCSAP_FLUX 后，上述均方根量分别约 0.1404 和 0.1793 ‰。PDCSAP 没有按网页改选的孔径重新运行。统计反映四天样本所见，含天体变化、仪器和孔径效应，不能代替正式的 CDPP 测量。

以[表 2 的标称视轴](https://archive.stsci.edu/k2/manuals/k2_handbook.pdf#page=11)赤经 130.1576478°、赤纬 16.8296140° 生成单位矢量 n。用每星 FITS 的 1CRVL5、2CRVL5 生成方向 s，在该星处定义东向 e 与北向 u。令

```text
C = 3600 × diag(1CDLT5, 2CDLT5) × PC
p = inv(C) × [ e · (n × s), u · (n × s) ]ᵀ
```

C 采用本地 TAN 切平面单位角秒每像元。取星像随 ADATTERRX 增大时的实测移动方向为正的转动约定，p 为每角秒误差产生的列、行一阶位移。对每个长窗口内的滚转误差测量取算术均值，以角秒表示。两轴分别与 POS_CORR1、POS_CORR2 比较，去掉各自的时间均值后，乘 p 预测。另以最小二乘拟合斜率，保持几何系数原值。

| 星与方向 | 几何（px/″） | 管线实测斜率（px/″） | 管线相对几何的均方根残差（px） |
|---|---:|---:|---:|
| A 列 | +0.0215091 | +0.0222327 | 0.0063173 |
| A 行 | −0.0123503 | −0.0126270 | 0.0039789 |
| B 列 | +0.0216322 | +0.0223530 | 0.0063318 |
| B 行 | −0.0123823 | −0.0126876 | 0.0040809 |

POS_CORR 描述管线的运动场，不能等同于自选孔径的一阶矩。数值检验独立将星矢量绕标称轴旋转 ±2″，做中心差分并投影至 TAN 平面。几何忽略另两轴误差、随位置变化的畸变、具体曝光权重与光斑变化。残差只说明这里的局部一阶模型和管线或质心的差异，不能给出飞行器的绝对姿态不确定度。

## 复算与验收

从仓库根目录运行。前两行离线检查本站数据包及交互计算，后两行需要 NumPy、Astropy 和公开原件。空缓存约读 34 MB，第二次可离线重复。若直接下载三个文件到同一目录，可改用 `python k2_drift.py --light --out .`。

```sh
python public/repro/k2_drift.py --light
node scripts/test-k2-drift.mjs
python public/repro/k2_drift.py --check --cache test-results/k2-cache
python public/repro/k2_drift.py --write --cache test-results/k2-cache --out test-results/k2-rebuilt
```

- [Python 脚本](../public/repro/k2_drift.py)在读取前按 SHA-256 验证原始科学文件和两个工程片段。工程文件只取得表头及指定范围，未验证整文件的 FITS 校验和。五份完整科学文件逐个 HDU 用 32 位反码和校验全体字节及填充。两份 TPF 只有 CHECKSUM、没有 DATASUM，不能把缺失的数据和当零。
- [c05.json](../public/data/k2/c05.json)给出列名、类型、长度、是否按字节平面转置、原件 URL、子范围和摘要。[c05.bin](../public/data/k2/c05.bin)经 zlib 解压为 2,810,658 字节，按顺序读取各数组。列以小端存放，转置项把同一字节位的值连续存放，非有限像元保留 NaN。脚本用最小依赖的 `--light` 路径解包后再独立核对质量位和任务孔径求和。`--check` 比较解压后的全部字节及数值数据索引，避免 zlib 版本差异影响判定。
- [浏览器算法回归](../scripts/test-k2-drift.mjs)校验长短采样编号、角距、全部工作轮时间戳、两处卸载案例、近边界的短采样归属、掩模、几何投影、异常数据、分享地址和 CSV。导出的 196 行 CSV 保留 BJD 时间、公共采样戳、质量值、当前孔径通量及质心、管线位移与光变。缺测列留空。
