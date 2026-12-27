# 轨研 ORBITAL 29 · 从一个读数回到原件

2026-12-27。延续[第一轮验收目标](V26_ACCEPTANCE.md)。这一轮用下面的问题检查全站。把链接交给另一位读者，对方能否还原相同的时刻、像元、部件或判定条件，并找到可以推翻这个解释的证据？

## 用两分钟核对首页

1. 打开[日心再现](https://windscode.github.io/orbital-research/#/home?t=6321.2)。日期为 2026 年 9 月 2 日，时钟为 02:15:21.2 UTC。日心可见，地心被遮挡。把焦点移到时间尺，按一次左方向键，两者都被遮挡。按住 Shift 再按右方向键会走 1 秒。
2. 选择[地心再现](https://windscode.github.io/orbital-research/#/home?t=6776.9)。此时两个中心都可见。打开 LRO 构型再关闭，时刻应当不变。两次再现相隔 455.7035 秒，按最近整秒显示为 7 分 36 秒。
3. 在[同一时刻的实验](https://windscode.github.io/orbital-research/#/lab?experiment=lro&t=6776.9)改变参考球半径，观察两段遮挡的长度。金色为日心遮挡，蓝色为地心遮挡。月面轨迹上的虚线则表示被观察视角遮住，不能据虚线判读日照。

### 如何理解精度

以 00:30:00 UTC 对应的星历时为起点，使用 MOON_ME_DE421 和 1,737.4 km 球面。轨道来自重建核，月面由 LROC 反照率和 LOLA 高程绘制，首页光照固定在 01:30 UTC。可见性单独用每个时刻的几何方向计算，不含光行时和像差。

| 事件 | [SPICE 对照](../public/data/lro/control.json)给出的秒偏移 | 按 0.1 秒显示的 UTC |
| --- | ---: | --- |
| 日面第一弧从月缘露出 | 6,312.70429 | 02:15:12.7 |
| 太阳中心露出 | 6,321.17816 | 02:15:21.2 |
| 太阳圆面完全可见 | 6,329.63076 | 02:15:29.6 |
| 地球中心露出 | 6,776.88166 | 02:22:56.9 |

太阳有视直径。“能收到第一束直射光”和“太阳中心可见”相隔约 8.47 秒。地球中心可见时，具体站址还可能在另一面。站址、指向、仰角掩模与链路预算都没有参与这里的判断。

原先按整秒跳转会把 6,321.2 秒变成 6,321 秒，回到遮挡中。现在两个首页定位键取过零之后首个 0.1 秒格点，分享地址保留到毫秒。显示步长、计算误差和轨道产品的真实精度是三个不同的问题。[回放回归](../scripts/test-lunar-cover.mjs)逐个检查 101 种半径偏移下的 404 个过零前后状态，以及 11 组首页渲染。[轨道检验](../scripts/test-lro-pass.mjs)检查 241 组原始状态、240 个插值中点与逐秒抽样的最大误差。共享星历下四个中心事件与 SPICE 的差值小于 0.026 ms。

## 可复现的工程问题

| 从这里开始 | 改哪一个量 | 复核结果和限制 |
| --- | --- | --- |
| [OEM 星历的交接](https://windscode.github.io/orbital-research/#/research?view=oem&case=shared&t=150&method=linear) | 在第 150 秒把线性插值换为三次拉格朗日，再把可用区间改为有缺口 | 同一圆轨道位置误差从约 3.660297 km 降到 2.870452 m。缺口内第 180 秒仍有采样行，核验器拒绝选段。六种合成案例可导出 KVN 并在本地读回，支持范围和独立积分见 [OEM 核验器](OEM_V29.md)。 |
| [轨道数据消息](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Forbit-data-messages) | 一条轨迹配两组协方差，再换成两条轨迹配一组协方差 | 对照 OCM 的两张表。前者只在协方差块要求 TRAJ_ID，后者两处都要求。不能把 OEM 采样行数或分段数当成 OCM 时序块数。 |
| [仿真软件的调度](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Fsimulation-software) | 在 100 ms 比较先采样和先控制，再尝试把发布绑到 30、60、120 帧 | 5、20、50 ms 的三个周期在一秒内触发 200、50、20 次。按仿真时刻交付时，100 ms 的先后次序能使数据年龄从 0 变为 20 ms。把发布交给显示帧时，150 ms 的读数可能已经过时。可下载两路 40 条读取记录。这是独立构造的时序反例。 |
| [卡西尼相机](https://windscode.github.io/orbital-research/#/resources?bench=jpl-vicar&step=operation&row=512&col=511&mode=dn&raw=1) | 读取两份 IMG，再左右移动一列 | 初始位置原片偏移 540254，字节 FF。标定片偏移 2103288，字节 D7 DC 9A 3E。结合内标解得 255 DN 与约 0.3024661243 I/F。这一个像元不足以建立整片映射，见[文件结构与标签分歧](WORKBENCH_V29.md)。 |
| [Gaia DR3 的 M67 区域](https://windscode.github.io/orbital-research/#/resources?bench=gaia-archive&record=1&cut=0.5) | 从第 1 条记录开始调整自行圈选半径 | 样本编号 604895948360165888，0.5 mas/yr 内 459 / 756 条。编号按文本核对。仅凭自行圈选不能确认星团成员。 |

## 一个未解决的问题和一个被低估的偏差

- [嫦娥三号的五颗星](https://windscode.github.io/orbital-research/#/research?view=change3&check=pairs)用同一块平面镜反射，任意两束光之间的夹角应保持。取论文印出的表值反解 04–05，镜前减镜后约 +4.659″。另可换四颗星计算交比，单独修改像差和舍入假设。原有绝对图心相差约 1,134.41″。只改一个共用转镜姿态不足以使所有刊值在本模型下相容。缺少原始观测和完整处理参数，差异尚未归因。见[表值、误差界和独立程序](CHANGE3_V28.md)。
- [月面日食最后 15.7 秒](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&shutter=1200&t=30280&mode=shutter)的快门开了 1,200 秒。若每 37.5 秒取一个点，只有关门时非零。两波段 33 点等距积分相对按接触时刻分段的结果分别高约 124.4% 与 114.4%。分段结果约 0.003513750 与 0.005345300 μJ。另用 Python 在 8 组临界窗口内检查。详见[接触与曝光](LUNAR_ECLIPSE_V28.md)。实际站址配合假设光学参数，读数属于模型预测。
- AerospaceSimUE 沿用[实现审查](../research/project-public-review-v26.json)和[有限日面核对](../research/project-optics-review-v28.json)的只读证据。网页仿真用公开数据或独立合成输入。没有编译、运行或分发私人项目，新试算也没有写入旧的实测或历史运行记录。

## 哪些错误不会留下残差

1. [从两包温度反推热导](https://windscode.github.io/orbital-research/#/project?section=thermal-inference&packets=46&sensor=A)。固定电源开关时刻，让功率在 40 到 120 W 连续变化。把热导从 0.1 到 8 W/K 每隔 0.01 试算一次。A 端只有两次读数时，791 档中保留 491 档，分为 1.44–3.68 和 5.35–8.00 W/K。加 B 端后只剩 1.92–2.12。若只读第 4 包两端，错用 22.1 秒收齐时刻代替 13 秒采样时刻，仍能找到 0.88–1.03 W/K 这一段解。保留第 8 包传输字节数，温度栏留空。[方法和边界](THERMAL_INFERENCE_V29.md)含独立的 RK4 和区间检验。
2. [四个探针怎样还原电场](https://windscode.github.io/orbital-research/#/research?view=rpwi&mode=1&bias=channel)。三个差分回路读数可以只有一到三个独立方向。模式 1 下，单独给第一条通道加 1 mV，拟合残差约 0.57735 mV。给 LP1 加同样偏差则影响两条通道，环路闭合，残差为零。模式 0 的三条独立基线能还原设定值，却查不出单通道偏差。用替代解滑块查看哪些分量可以任意变化。[来源和独立复算](RPWI_V29.md)解释 7.152 与 7.153 m 的取法。网页显示的是仪器几何与合成电压。
3. [换一种估计问题](https://windscode.github.io/orbital-research/#/research?guide=vectors)。把差分基线与带偏差的加权测距并读，再用 MAVEN 的真实磁场记录比较换坐标前后。另有[温度与收件](https://windscode.github.io/orbital-research/#/research?guide=inverse)和[星历交接](https://windscode.github.io/orbital-research/#/research?guide=ephemeris)两条路线。共 69 个研究专题、16 条三步阅读指南，138 条站内延伸阅读构成连通的有向网络，逐起点核查任意两题间可达。

## 在三维馆里找到目标部件

| 定位 | 应当能核对的内容 |
| --- | --- |
| [陆地卫星一号的仪器](https://windscode.github.io/orbital-research/#/vehicles?model=landsat-1&part=instruments) | [三台 RBV、MSS、仪器环及翼展](LANDSAT_1_V29.md)。约 4 m 与 3.4 m 的历史数据并列。结构细节依据设计说明文字重建，未从旧照片量取尺寸。 |
| [JUICE 的四个探针](https://windscode.github.io/orbital-research/#/vehicles?model=juice&part=langmuir) | [两翼十块板、16 m 雷达、磁强计、光学平台](JUICE_V29.md)。四颗探针球中心与表 5 四行位置一致。以同一构型正投影制作可点击的差分图。 |
| [帕克的外侧翼段](https://windscode.github.io/orbital-research/#/vehicles?model=parker-solar-probe&part=solar&spot=secondary&assembly=encounter) | [热盾、六点支撑、水冷散热器和仪器](PARKER_V29.md)。切换近太阳与巡航构型。82° 收折用于展示有限日面下的遮挡。不能从示意反推出飞行时的真实转角。 |
| [先锋十号的磁强计臂](https://windscode.github.io/orbital-research/#/vehicles?model=pioneer-10&part=instruments)与[隼鸟二号的发动机](https://windscode.github.io/orbital-research/#/vehicles?model=hayabusa2&part=propulsion) | 复核标注指向、外部附件和机位。对照接口环与测量杆。巡检同时修正了点击推进组件只会显示贮箱的错误。 |
| [猎户座的翼端相机](https://windscode.github.io/orbital-research/#/vehicles?model=orion&part=cameras&spot=wing-1) | 退到整机，再看转接段镜头。检查剖切、外观和部件直达时的遮挡变化。[部件可见性](MODEL_VISIBILITY_V29.md)独立对比单件投影和最近表面。 |

### 先确认模型有无统一量尺

77 份 [GLB 和配套记录](MODEL_UNITS_V29.md)按四类标注。15 型按米构图，43 型按明确比例构图，8 型只能量列出的局部，11 型未确定统一比例。坐标标定与制造公差分开处理。机构 GLB 和 ESA 原件沿用外部来源的尺度约定。站内的 805 个可选部件、44 型共 301 幕导览以组合后状态计数。全馆巡检覆盖部件与适用构型，不穷举连续转动、每个拆分位置与任意剖面。

到[同尺陈列](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&pair=landsat-1,juice)，对照两段相同的 60 cm 差异。按两图各自的标定值归一化，分别是 15% 与 2.17%。青色虚线代表资料中另一段长度。只有确定端点时才把它们落到对应零件上，见 [MAVEN 与两种参考线](WING_SCALE_V29.md)。

## 文献检索与来源维护

- [知识星图的日面检索](https://windscode.github.io/orbital-research/#/knowledge?view=graph&libraryQuery=日面)可从正文命中五篇笔记。选中有限日面，进入阅读器，切换星图、弦图、目录。再从[检索结果第二页](https://windscode.github.io/orbital-research/#/knowledge?view=graph&libraryQuery=轨道&libraryPage=2)返回。查看全域与清空词条是两个动作。范围与关系线一同收放。检查 19 组渲染、1,715 种取景和 8,760 个位置。
- [核对 CCSDS 的旧文档与勘误](https://windscode.github.io/orbital-research/#/intelligence?view=sources&source=ccsds-publications)。保留批量访问快照，另记本次读到的 [2026 年 9 月勘误](https://ccsds.org/wp-content/uploads/gravity_forms/5-448e85c647331d9cbaf66c096458bdd5/2026/10/502x0b3e2tc11.pdf?gv-iframe=true)。仿真软件条目区分 ECSS 2025 年的 [SMP 一级](https://ecss.nl/standard/ecss-e-st-40-07c-rev-1-simulation-modelling-platform-level-1-5-august-2025/)和[二级](https://ecss.nl/standard/ecss-e-st-40-08c-simulation-modelling-platform-level-2-5-august-2025/)。
- 83 个来源中，单独复读此前需检查的 15 个和另 6 个入口，留下 46 个附证链接。21 个里有 9 个读到目录或正文，剩余 12 个里有 1 个只看到表单、2 个只见标题或脚本、2 个返回验证页、7 个未取得材料。检索技术编号后可查看读到哪一层并导出本次筛选记录。部分材料通过另一条公开地址核对。未读到的页面继续标出限制。详见[来源表](../research/intelligence-sources-v9.json)和[访问快照](../research/source-access-v19.json)。

## 导航和加载失败

前进后退、本次阅读、目录页码、当前试算和打开的阅读器各有独立恢复条件。35 个本地键盘处理程序会让出浏览器或全局修饰键，站内的 Ctrl+K 和浏览器历史不会误改仪器选点。切换目录、图谱和阅读器时，只重试失败的样式或组件。还在加载的共享样式由其他页面继续使用。脚本或组件加载失败时有可见的恢复入口，单一阅读器出错可以单独关闭。

## 离线复核记录

2026 年 12 月 27 日，Windows，Node 22.22.2。用项目锁文件对应的依赖和 Python 3 运行。原始观测维持现有版本，测试不访问实时接口。

| 检查 | 结果 |
| --- | --- |
| `npm test` | 166 条串联命令完成。内容展开 84 项通过。首轮并行检查期间，Parker 构型先于正式下载物更新，5 条检查指出元数据与模型不一致。按序重导、重绘、登记后重跑全套，并单独复跑最终改动涉及的程序。 |
| `node scripts/test-model-visibility.mjs --full` | 2 × (805 + 386) = 2,382 幅。14 幅按设计关闭标记，其余 2,368 幅验证表面落点。另检验 4 次剖面。 |
| `npm run build` 和 `npm run check:bundle` | TypeScript 与生产构建通过。22 种页面入口、335 篇详情、77 份本地档案、11 套参考文献。773 个可检索目标、120 个别名、96 份索引分块、26 份正文分块。检查产物中的文本、路径、个人项目隐私与 GLB 文件。 |
| 首次载入的静态依赖 | JavaScript 389,023 字节，gzip 139,861 字节。CSS 225,143 字节，gzip 45,741 字节。上版 CSS 为 371,378 字节，gzip 73,535 字节。清理旧选择器，并把目录样式留到对应页面请求。 |
| 构建提示 | 按需载入的 Three.js 约 579 kB，gzip 约 149 kB，仍触发 Vite 500 kB 提示。首屏静态依赖不含模型查看器。大小来自本地生产包，不代表真实网络首屏时延。 |
