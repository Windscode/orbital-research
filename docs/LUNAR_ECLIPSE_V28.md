# 登月点的日食与仪器曝光

[打开实验](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse) · [站址与采样表](../public/data/eclipse/skies.json) · [独立积分与交点](../public/data/eclipse/checks.json) · [短时见光检查](../public/data/eclipse/contact-exposure.json) · [Horizons 对读](../public/data/eclipse/horizons.json) · [复算程序](../public/repro/lunar_eclipse.py)

2025 年 3 月 14 日，地面可见月全食。站在危海，地球从太阳前方经过。下面逐步改动观察者、地球轮廓、接收方向和采样频率，判断每个量会给结论带来多大差别。所有时刻均为当日 UTC。

## 1　观察者在哪里

[蓝色幽灵号着陆区](https://lroc.im-ldi.com/images/1407)北纬 18.5623°、东经 61.8103°，相对 1,737.4 km 月球球面高程 −3,650 m，所用月心距 1,733.75 km。月面经纬度按球心定义。材料可从两个方向检查。

- 读 LROC NAC M1495619099LR 的[区域图](https://www.lroc.im-ldi.com/ckeditor_assets/pictures/1491/content_M1495619099LR_mos.str01.320cm.1300p.png)和[着陆点局部](https://www.lroc.im-ldi.com/ckeditor_assets/pictures/1492/content_M1495619099LR_mos.str01.1300p_full_80cm.png)，图注给出宽度 4.16 km、1.04 km，北向上。网页采用发布的图版，显示缩放改变像素间距。不能把文件名里的分辨率直接乘上浏览器显示像素。NASA/GSFC/Intuitive Machines，原图标注 NASA/GSFC/Arizona State University。[引用规定](https://www.lroc.im-ldi.com/about/terms)。
- 读 [Firefly 任务记录](https://fireflyspace.com/news/blue-ghost-mission-1-live-updates/)及 [NASA 同日说明](https://www.nasa.gov/blogs/missions/2025/03/14/nasa-science-data-received-blue-ghost-captures-eclipse-from-moon/)。Firefly 的钻石环约在 03:30 CDT，即 [08:30 UTC](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&t=30600&zoom=pair)。本次无大气计算还需约 264 秒才看见光球。照片时标为约数，亮环还可能涉及大气、日冕和成像响应，用这个差值反推大气高度缺少依据。

### 在轨道影像上核对照明

[对读两张图版](https://windscode.github.io/orbital-research/#/images?image=lro-ghost-region) → [查看图心 64 × 64 窗口](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&look=shadow&column=543&line=549) → [下载计算表](../public/data/eclipse/landing.json)。

拍摄发生在 **3 月 3 日**。图版发布在 3 月 7 日，日食在 3 月 14 日。第 70,597 圈的 [NAC-L](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-3-CDR-V1.0/LROLRC_1062C/DATA/ESM5/2025062/NAC/M1495619099LC.xml) 和 [NAC-R](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-3-CDR-V1.0/LROLRC_1062C/DATA/ESM5/2025062/NAC/M1495619099RC.xml) 两份 PDS4 标签给出同一起止时刻 05:30:32.316–05:30:59.427。标签对应 LROLRC_1062C，两幅原条带各 52,224 行、5,064 列。以整段中点代表图版的照明，按着陆点复算，太阳高度为 13.508°，方位角从北向东 95.081°。扫描始末的太阳高度约为 13.506° 和 13.510°。此处未解算所选着陆点像素的曝光行时。

[ODE 右相机归档记录](https://oderest.rsl.wustl.edu/live2/?query=product&target=moon&ihid=LRO&iid=LROC&pt=CDRNAC4&productid=nac.m1495619099rc&results=mf&limit=2&output=json)给出的入射角和分辨率属于成像产品。网页逐点显示的量取自北向上的 1,100 列发布图。两幅图各有整幅宽度说明，不能套用原条带的分辨率。用以下方法将选中的图像特征与预测值分开复查。

1. 用 4 × 4 均值将局部图缩到 275 列。按从 0 开始的列、行、边长，分别截取 (0, 155, 110)、(175, 175, 100)、(155, 55, 100)、(62, 50, 157)。与全景内尺寸相同的各窗口减均值后求归一化相关系数，峰值分别为 0.95878、0.97490、0.73677、0.77623。四次均得到平移 (+128, −3)，因此上缘超出总图。个别窗口有重叠，配准以图版自身为基准，不能外推大地坐标精度。
2. 图心附近 (550, 550) 灰度 253，(543, 549) 灰度 0。两读数位于发布图不同位置。每列和行从左上角的 0 起算，8 位灰度已经过处理，不能代替校准后的辐亮度因子。灰度为零也不意味着入射功率为零。
3. 假设第一个亮点处有一根两米竖杆，水平面上的影长约为 8.325 m，方位 275.081°。显示用 1,100/1,040 像素每米近似缩放，从亮点向左略偏上画线。点位与影端都可受形体、坡度、照明和图版处理影响。没有用暗带反解着陆器身高。
4. [独立检查](../scripts/test-lroc-landing.mjs)用前端之外的解码器从原 PNG 逐个读取 4,096 个灰度，与发布数值核对。再直接按窗口内的整数求和，验证四个相关峰和周围八个偏移。两份 PDS 标签和两幅发布图均有固定散列，完整取数与搜索见下方 Python 程序。

## 2　检验四个接触时刻

先保持星历和地球形状不变，将观察者移至[月心](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&station=center)。着陆点比月心晚生光 1,385.760 秒，约 23 分 06 秒。再回到着陆点，分别改为[赤道半径的球](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&shape=sphere)和[几何星历](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&correction=NONE)。只比较同一列。毫秒位用于程序对读，无法说明拍摄时刻有同等精度。

| 观察者及模型 | 初亏 | 食既 | 生光 | 复圆 |
| --- | --- | --- | --- | --- |
| 着陆点，CN+S，WGS 84 | 05:00:55.749 | 06:17:46.918 | 08:34:24.286 | 09:51:09.094 |
| 月心，CN+S，WGS 84 | 04:31:56.151 | 05:46:30.421 | 08:11:18.525 | 09:25:47.957 |
| 着陆点，CN+S，赤道球 | 05:00:42.197 | 06:17:23.350 | 08:34:24.595 | 09:51:09.982 |
| 着陆点，NONE，WGS 84 | 05:01:38.529 | 06:18:28.039 | 08:35:11.747 | 09:51:54.925 |

[NAIF 通用核](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/)中的 naif0012.tls、de440s.bsp、[moon_de440_250416.tf](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/satellites/moon_de440_250416.tf)、moon_pa_de440_200625.bpc 确定时标、位置和月球姿态。复算程序锁定四份文件的 SHA-256。以 MOON_ME_DE440_ME421 固定站点，在接收时刻用 [SPKCPO](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkcpo_c.html) 求 J2000 向量，结果转入同一东、北、天坐标系。比较月心时保留这套基底。CN+S 表示迭代光行时和恒星光行差，只改正两个天体的中心。NONE 采用同一时刻位置。

太阳取 [IAU 标称半径](https://doi.org/10.3847/0004-6256/152/2/41) 695,700 km。[WGS 84](https://earth-info.nga.mil/?action=wgs84&dir=wgs84) 赤道半径 a = 6,378.137 km，扁率倒数 298.257223563，极半径 b = a(1 − f)。椭球轴 n 取 ERFA c2i06a 给出的天球中间极，按地心发射时刻的 TT 计算。省略瞬时极移、天体盘内不同光程、光偏折、地球大气、月面起伏、相机架高和光球边缘的不确定性。

浏览器用日心切平面，α 是太阳视半径，k = tan α。令 e 为测站指向地心的单位向量，d 为地心距离，射线 v = (kx, ky, 1)，Q = I + [(a/b)² − 1] nnᵀ。地球在前方时，满足以下条件的方向被挡住。

```text
(vᵀQv) [eᵀQe − (a/d)²] − (vᵀQe)² ≤ 0
```

这给出[投影椭圆和与日面圆环相交的弧](../src/eclipse/geometry.ts)。每个触点都在该轮廓与日面边界内切或外切处。Python 走另一条路，把三轴按半径缩为单位球，在其切圆上搜寻与日心角距最近的切线，再对时间求根。

## 3　亮度、光阑和曝光

[08:55:00 的红光通道](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&band=red)能看到 **22.2321%** 的日面投影，直射光比例为 **20.3036%**，445.5 nm 通道则为 **19.1946%**。此时可见部分靠近日面边缘，较暗。图中用颜色区分通道，明度做了显示拉伸，读数取自积分。

- 令 ρ 为单条光线与日心的夹角，μ² = 1 − (sin ρ / sin α)²，取相对亮度 μᵖ。p = 0 给出均匀日面。按 [Hestroffer 与 Magnan（1998）表 2](https://www.physics.hmc.edu/faculty/esin/a101/labs/limbdark.pdf#page=3) 的 PS 一栏，取 445.125 nm 的 0.648 和 669.400 nm 的 0.396 近似相邻波段。最外缘拟合、谱线与活动区都会引入偏差。
- 用 [TSIS-1 HSRS V2](https://lasp.colorado.edu/lisird/data/tsis1_hsrs_binned_fs/) 的 [1 nm 分箱](https://lasp.colorado.edu/lisird/resources/lasp/hsrs/v2/binned_fs_hybrid_reference_spectrum_c2022-11-30_with_unc.nc)，索引自零起为 330、554，中心分别为 445.5、669.5 nm。1 au 处参考谱辐照度分别是 1.9048830、1.5431601 W m⁻² nm⁻¹。按日距平方反比缩放，[参考谱](https://doi.org/10.1029/2022EA002637)无法反映当天太阳活动的变化。
- 日面切平面归一半径为 r 时，正投影面积元为 r(1+k²)/(1+k²r²)² dr dφ，全盘加权面积为 π/(1+p/2)。[光阑](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&mode=stop&t=31620&x=-15&y=4&length=275)设两孔半径 1.2 与 2.2 mm，相距 L。对光轴夹角 θ，孔心错开 L tan θ。求两圆交叠面积相对入孔的比例，乘 cos θ / cos ρ 将正投影权重改为仪器入射权重。全开、日心对准时上述比例和角因子均为一。功率用 1 nm 平顶通带、入孔面积与各通道独立归一化的通光比例计算，省去滤镜、探测器量子效率、增益和饱和。
- [浏览器](../src/eclipse/optics.ts)在日面圆环上按地球边缘和双孔相切位置分段，用 32 点 Gauss–Legendre 求积。Python 在正投影盘上分条带，用 144 阶空间求积核对瞬时功率。时间检验另用 96 阶空间求积，每次曝光按几何接触时刻切开，各段用 24 点高斯求积。

以 08:55:00 的着陆点为例，日距因子为 1.0062367835。孔径面积为 π × 1.2² mm²，1 nm 平顶通带内，无遮挡且正对太阳的两路参考功率分别为 8.671233、7.024631 μW。两孔相距 200 mm 且光轴对准日心时，这一弯日面在全通范围内，计算得到的功率为 1.664406、1.426253 μW。这里的参考量随时刻更新，包含日距因子。

### 3.1　曝光中点接近生光

[曝光中心 08:34:24、时长 1,200 s](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&mode=shutter&t=30864&shutter=1200)，两孔相距 200 mm，光轴在曝光中点对准日心，整个曝光期间相对月面固定。开门与中点的光球均被完全遮住，尾段亮度快速上升。仅用起、中、终三次功率时，结果对末端那一次读数十分敏感。

| 计算方法 | 445.5 nm 能量 / μJ | 669.5 nm 能量 / μJ |
| --- | ---: | ---: |
| 三点辛普森 | 94.416185 | 87.417310 |
| 17 点复合辛普森 | 103.055820 | 99.744815 |
| 33 点复合辛普森 | 103.050881 | 99.735515 |
| 浏览器按接触分段 | 103.050044 | 99.733771 |
| 按接触分段的 Python 积分 | 103.050046 | 99.733778 |

还可只改成[跟随太阳](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&mode=shutter&t=30864&shutter=1200&mount=follow)，33 点结果分别成为 104.187318 与 100.892321 μJ。

### 3.2　只有末段 15.714 秒见光

选择「曝光」中的[只见末段 15.7 秒](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&shutter=1200&t=30280&mode=shutter)。曝光中点为 08:24:40，快门从 08:14:40 开到 08:34:40。沿用着陆点、WGS 84 椭球、CN+S 和 200 mm 孔距，光轴在中点对准日心，全程相对月面固定。生光发生在关门前约 15.714 秒，远短于 33 点的 37.5 秒间隔。三种等距取样都只有关门时读到非零功率。

| 计算方法 | 445.5 nm 能量 / μJ | 669.5 nm 能量 / μJ |
| --- | ---: | ---: |
| 3 点辛普森 | 0.126183715 | 0.183395860 |
| 17 点复合辛普森 | 0.015772964 | 0.022924483 |
| 33 点复合辛普森 | 0.007886482 | 0.011462241 |
| 浏览器按接触分段 | 0.003513750 | 0.005345300 |
| 按接触分段的 Python 积分 | 0.003513750 | 0.005345301 |

关门时的功率依次取得 200、25、12.5 秒的等效权重。虽然 33 点比 3 点接近分段值，仍分别高出约 124.4% 和 114.4%。前一例 3 点低估，这一例却高估。采样相位和光照持续时间都会改变偏差的方向和大小。

再把曝光中点从[08:24:24](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&shutter=1200&t=30264&mode=shutter)推后[一秒](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&shutter=1200&t=30265&mode=shutter)。前者关门时仍是全食，后者有约 0.714 秒见光，分段红光能量约为 1.276 × 10⁻⁶ μJ。也可改读[生光附近的一秒曝光](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&shutter=1&t=30864&mode=shutter)，仅末段约 0.214 秒露出光球。极小值用于检查取样和积分。日面最外缘的模型、未建模的地球大气和真实成像响应都会影响实际记录。

### 3.3　按接触分段并复算两个 CSV

浏览器在开门和关门之间插入当前站址、星历改正和地球形状对应的接触时刻，保留未经取整的秒数。固定指向始终由原曝光中点决定，跟踪指向随节点时刻更新。全食段光球直射严格为零。其余每段把 20 点 Gauss–Legendre 节点 x ∈ [−1,1] 用 `u = sin²(π(x+1)/4)` 映到段内，靠近两端采样更密。若段长为 Δt，节点权重再乘 `Δt × π/4 × sin(π(x+1)/2)`。两路能量分别求和，页面用 `100 × (E33 − E分段) / E分段` 比较。分母为零显示破折号。

见光时长统计光球至少有一部分可见的时段，偏轴光阑仍可能挡住所有可见光。上方时间轴标出曝光区间，功率小图叠加两组时间节点，空心圈表示三点法在图内的采样位置。见光段不足四个等距步长时，小图自动放大这一段并标明两端 UTC。最高读数只统计采样点。

| 导出入口 | 采样行 | 如何复算 |
| --- | --- | --- |
| 顶部「曝光 CSV」 | 等间距 33 行 | `input_445_uW` 或 `input_669_uW` 分别乘 `weight_three_s`、`weight_17_s` 或 `weight_s` 后求和，依次复算 3、17、33 点。 |
| 曝光面板「分段积分 CSV」 | 各明段 20 行，整段全食用一行中点记录 | 逐行用同表中的 `weight_s` 乘相应通道功率后求和。两路能量分别与 `energy_445_uJ`、`energy_669_uJ` 对读。 |

每套权重的单位都是秒，权重和等于曝光时长。分段表的 `segment` 从 1 起算，`begin_utc_s`、`end_utc_s` 和 `t_utc_s` 均为 UTC 日内秒。表中 `utc` 取到微秒。重算接触附近的精细数值时应直接用秒数字段。两张表分别积分，不能按行号拼接。

## 4　复算记录

Python 3.10 以上环境可运行以下程序。复算目录与发布目录分开。首次下载四份核、参考谱，并向 [JPL Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html) 请求两张向量表，后续可复用缓存。省略 `--horizons` 时不读取这两张表。使用 `--landing` 时另下载两份 PDS4 观测标签和两张 LROC 发布图。仓库安装前端依赖后，最后两行可独立核验随站文件。

```sh
python -m pip install numpy scipy spiceypy pyerfa h5py pillow
python public/repro/lunar_eclipse.py --cache inputs --out rebuilt --horizons --landing
node scripts/test-lunar-eclipse.mjs
node scripts/test-lroc-landing.mjs
```

若已经缓存四份核和光谱，另运行下列命令，仅离线生成 [contact-exposure.json](../public/data/eclipse/contact-exposure.json)。它不覆盖上面四份结果。

```sh
python public/repro/lunar_eclipse.py --cache inputs --out rebuilt --contact-checks
```

附加八个算例包括在食既前仅见光 6.918 秒、全暗、固定与跟踪指向、以及生光附近的短曝光。Python 在接触时刻分段，按正投影条带做 128 阶空间求积，时间上用每段 32 点高斯求积。与浏览器相比，这八例非零光能最大相对差约 0.00365%。这只是两种数值方法在同一物理模型下的对读。它无法约束星历、地形、仪器响应或真实太阳亮度带来的偏差。

2026-12-27 在另一输出目录用同一套缓存重建，天空、独立检查、Horizons 及着陆区四份 JSON 均与仓库逐字节相同。动态服务更新后可能出现变化，先查星历、改正、时标及站址，再查计算。

- `skies.json` 从 03:30 到 11:00，每 300 s 一组，共四套各 91 组。网页在 04:15 到 10:15 选曝光中点，局部六点插值。与 152 个未参与插值的时刻相比，日、地向量最大差分别约 0.111 m 和 0.00362 m。
- `horizons.json` 取 DE441、LT+S、ICRF、coord@301、圆柱坐标，04:30 至 10:00 每 15 分钟一行。七列依次为 UTC 日内秒、Horizons 日地中心角距（度）、日地两向量差的模（km）、日地各自方向差（角秒）、两算法中心角距之差（Horizons 减本站，角秒）。23 个时刻角距差绝对值最大约 0.001069″。DE440 和 DE441 属于同一星历系列。
- [前端交叉检查](../scripts/test-lunar-eclipse.mjs)覆盖 48 个接触解、6,000 个圆环、14 组瞬时测光、原 5 组和新增 8 组曝光，以及多组地址往返。最大接触时间差约 3.6 μs，光阑前后归一化读数最大差约 2.0×10⁻⁸ 和 2.3×10⁻⁷。原 5 组曝光中，33 点结果与 Python 分段积分的最大差约 0.00174 μJ。全部 13 组曝光中，浏览器分段积分与 Python 的最大差约 0.000145 μJ。这些是选定算例中算法之间的差异，无法替代测量或给出通用误差界。

## 与个人工程的关系

只读核对了 AerospaceSimUE 的有限日面、遮挡、双孔通光、功率到曝光的采样方法以及上层调用和输入检查。网页重新实现公开算例，假设的仪器参数与真实着陆器分开。未编译、运行或导出私有工程，未使用其场景和试验结果。公开的[审查摘要](../research/project-optics-review-v28.json)仅描述方法和验证边界。
