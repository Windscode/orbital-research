# 卡西尼号穿环射线与天线指向的独立复算

核查日期 2026-12-26。站内入口为 `#/research?view=rings&radius=107000&band=X&geometry=1`。原剖面页默认折叠几何实验，展开后才请求约 376 KiB 的样本表和约 6 KiB 的清单。页面与图形在本地求角度、做投影和读取原始时标。星历求解在发布数据前离线完成。

## 哪些量是观测产品提供的

Marouf, E. (2018), [CASSINI ORBITER SATURN RSS RING RADIO OCCULTATIONS 2.0, CO-SR-RSS-4/5-OCC-V2.0](https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=CO-SR-RSS-4%2F5-OCC-V2.0), NASA Planetary Data System。使用 2005-05-03 的第 7 圈出掩剖面，堪培拉 DSS-43。X、S 波段产品和标签与站内原剖面共用同一份文件。

| PDS 栏位 | 原始定义 | 用法 |
| --- | --- | --- |
| 1 | 穿环时刻自土星中心量起的原始半径 | 对齐 X 和 S 的样点，也是图中横坐标 |
| 2 | 采用改进北极方向后应加上的半径修正 | 与第二种极轴解对照 |
| 3 | 根据环内参考特征推定的沿轨计时修正引起的半径变化 | 显示数值，求交时不加入 |
| 6 | 归一化的接收功率 | 斜投影图以 X 波段衰减区分环带 |
| 10、11、12 | 地面收到、穿过环面、飞船发射的 UTC 秒数 | 只用第 12 列启动独立求交，第 10、11 列用于核查 |

两份 [X 标签](../public/data/saturn-rings-v25/RSS_2005_123_X43_E_TAU_10KM.LBL)和 [S 标签](../public/data/saturn-rings-v25/RSS_2005_123_S43_E_TAU_10KM.LBL)均给出当日零点、时间顺序、极轴常数和修正约定。原表的采样间距为 2.5 km，产品的径向分辨率约为 10 km。取两个波段共有的 73,700 至 144,980 km，每隔 10 km 抽取一行，共 7,129 行。没有插值或补齐缺失姿态。页面时钟保留原表六位小数，不暗示微秒级计时准确度。

## 从发射点求交

[重算程序](../public/repro/cassini_rss_geometry.py)读取 NASA/JPL NAIF 的 10 个 SPICE 内核。完整路径、字节长度、SHA-256 和六组仪器轴向见 [profile.json](../public/data/cassini-rss-geometry/profile.json)。飞船轨道来自 [050606R 的 SPK 标签](https://naif.jpl.nasa.gov/pub/naif/CASSINI/kernels/spk/050606R_SCPSE_05114_05132.bsp.lbl)，机体姿态来自[重建 CK 的覆盖区间](https://naif.jpl.nasa.gov/pub/naif/CASSINI/kernels/ck/05122_05127ra.bc.lbl)。本段发射时刻均在 2005-05-03 01:10:20.932 至 16:46:48.572 UTC 的连续插值区间内。地面站位置采用 ITRF93 站址及地球二进制 PCK。下载时逐个核对原始字节，站内没有转发内核文件。

1. 把三个 UTC 时刻分别转为星历时，避免把数千秒 UTC 间隔直接加到 TDB。用飞船 −82 为观测者、DSS-43 为目标，以发射星历时调用 [SPKPOS](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkpos_c.html)。XCN 收敛求解发射时刻已知、接收时刻未知的单程传播时间，地面站在接收时的位置决定 J2000 传播单位向量 **k**。
2. 取飞船在发射时刻的太阳系质心位置 **c₀**，令 **s(t)** 为土星质心位置，**n(t)** 为指向土星北极的单位向量。每次迭代构造 **p** = [**c₀** − **s**(t₀ + Δt)] + c Δt **k**。用 **n** · **p** = 0 求 Δt。先减掉两个很大的位置量，再加约 29 万千米的传播段。牛顿迭代每次更新极轴和土星运动，导数近似为 **n** · (c **k** − **v**土星)。收敛后取 ‖**p**‖ 为半径，法向残差小于 1 mm 是停止条件，与物理定位误差无关。
3. 把赤道面内 **k** 的投影归一化为 +x，以 **n** 叉乘 +x 得 +y。由此求交点方位和电波仰角。图中视线从 −y 一侧抬高 28°，显示土星在穿环时刻的参考椭球，赤道、极半径分别为 60,268 和 54,364 km。飞船符号放大，标在这个坐标系里对应的发射点。图外的地球只有方向箭头。环带用 12 个网页样本一组平均 X 功率 P，以 √max(0, 1 − P) 控制不透明度，再沿圆周展开。它只能显示测线经过的径向结构，不提供其他经度的观测。
4. 另算[含发射像差的瞄准方向](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/abcorr.html)。XCN+S 在发射时刻的 CASSINI_SC_COORD 中给出对远端接收者的瞄准单位向量 **a**。含像差的机体瞄准方向不能代入第二步的质心系射线。图中的两个分角分别用 atan2(aₓ,−a_z) 和 atan2(aᵧ,−a_z)，空间夹角以 atan2(‖**a** × **b**‖, **a** · **b**) 算得。

时间差、射线与极轴均为独立复核结果。模型采用直线光传播和运动的赤道面，不解引力弯曲、折射、衍射反演、天线相位中心位移或机械柔性。轨道和站址内核的版本也可能不同于当年归档处理链。图上偏差不能直接归因于单一误差项。

## 两个容易混用的约定

**天线**　[RSS IK 第 0.3 版](https://naif.jpl.nasa.gov/pub/naif/CASSINI/kernels/ik/cas_rss_v03.ti)说明，为满足上行软件的使用方式，默认 X 波段的轴线和视场取 Ka 定义。[固定参考系 FK](https://naif.jpl.nasa.gov/pub/naif/CASSINI/kernels/fk/cas_v43.tf)和 [GETFOV](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/getfov_c.html)分别给出坐标变换和仪器视场。本页使用 XBAND_TRUE 对应的独立 X 轴向。视场半角只作角尺度对照，不把它当作增益曲线或硬功率阈值。

| 波段 | 仪器号 | 参考系号 | 视场半角 | 107,000 km 处的瞄准夹角 |
| --- | --- | --- | --- | --- |
| X，XBAND_TRUE | −82186 | −82108 | 0.279889885° | 0.010619° |
| S | −82182 | −82107 | 1.074295900° | 0.035759° |
| Ka | −82180 | −82105 | 0.095110995° | 0.005423° |
| 兼容 X | −82183 | −82104 | 0.095110995° | 0.005423° |

同一时刻 [ISS 仪器文件](https://naif.jpl.nasa.gov/pub/naif/CASSINI/kernels/ik/cas_iss_v10.ti)所用的窄角、宽角相机轴线与瞄准方向各相差约 90.01069°、90.03504°。两台相机不承担此次无线电测量。网页对照照片另有拍摄日期。

**土星北极**　默认取 [pck00011.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) 里的 IAU_SATURN。第二次求交只改北极方向，使用标签第 2 列引用的 [French 等人 2017 年论文](https://www.sciencedirect.com/science/article/abs/pii/S0019103516307060) Fit 7。依据 [PCK 时间约定](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/pck.html)，令 T 为距 JD 2454467.00075440 的儒略世纪数，赤经、赤纬分别为 40.579425° − 0.03062° T、83.537202° − 0.00461° T。程序还把这三项系数临时送入 SPICE，抽取首、中、末三点核对独立算出的极向量。在基准解全部生成后才替换，避免交叉污染。

## 样点与全段复核

107,000 km 点的发射、穿环、接收时刻依次为 07:56:21.336333、07:56:22.308791、09:14:25.665643 UTC。重算到站光行时 4,684.329310 s。机体瞄准单位向量约为 (+0.000511380, +0.000357789, −0.999999805)。

| 比较量 | 107,000 km 点 | 全段范围 |
| --- | --- | --- |
| 基准解减第 1 列 | +236.788 m | +118.494 至 +328.737 m |
| 改北极后减基准解 | −83.779 m | −160.402 至 +19.567 m |
| 改北极后减第 1、2 列之和 | +3.874 m | +3.838 至 +3.909 m |
| 重算穿环时刻减第 11 列 | −3.07 µs | −5.99 至 −0.30 µs |
| 重算接收时刻减第 10 列 | +0.95 µs | −0.27 至 +1.73 µs |

在这个例子里，第 2 列为 +149.136 m，第 3 列为 +1,035.952 m。Fit 7 的重算半径约为 107,000.153010 km。表中比较的是几何约定的符合程度，不能据此称仪器分辨了米级环带。两种解都没有引入依赖参考环特征的第 3 列。

## 重放与文件格式

在仓库根目录可按以下顺序重放，独立下载时另用 `--profiles 目录` 指定放置两份原始 TAB 表的位置。首次取内核约 22 MiB，缓存完整后可以不联网。以下命令不会覆盖已发布样本。

```sh
python -m pip install spiceypy==8.4.0 numpy==2.5.5
python public/repro/cassini_rss_geometry.py --cache kernels --download --check public/data/cassini-rss-geometry
python public/repro/cassini_rss_geometry.py --cache kernels --out regenerated
node scripts/test-cassini-geometry.mjs
node scripts/test-saturn-rings-v25.mjs
```

发布环境使用 CSPICE N0067。两个空缓存独立下载后的重算可逐字节比较。其他平台或库版本若有浮点末位差异，先核对输入哈希和时标，再检查单列差异，不应无条件刷新参考值。离线测试按标签给出的固定位宽读取两份原表，与 Python 的分隔符读取路径相互独立。

二进制表采用小端序，按半径递增，一行 54 B，从 73,700 km 起每行加 10 km。每个字段按整数存放，清单给出 Python struct 布局。XY 分量存储到 10⁻⁹，Z 取负根恢复。下表偏移从零开始。

| 字节偏移 | 类型 | 定义 |
| --- | --- | --- |
| 0 | u64 | 当日发射 UTC 微秒 |
| 8、12 | u32 | 过环与发射间隔、接收与发射间隔减 4,600 s，单位微秒 |
| 16、20 | i32 | 机体瞄准方向 X、Y 各乘 10⁹ |
| 24 | i32 | 基准半径减第 1 列，mm |
| 28、32 | u32 | 重算光行时减 4,600 s 后的微秒数、发射到穿环的纳秒数 |
| 36、40 | i32 | 传播仰角和交点方位角，微度 |
| 44、48 | i32 | 原表第 2、3 列，mm |
| 52 | i16 | Fit 7 半径减第 1、2 列之和，mm |

原始数据归 Cassini Radio Science Team、NASA PDS 及各档案贡献方署名，SPICE 内核由 NASA/JPL NAIF 提供。本站生成的数值表、投影与交互说明独立编写，未引入第三方模型或示意图片。
