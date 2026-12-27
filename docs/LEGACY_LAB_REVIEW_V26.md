# 旧实验与观测读数复核 · v26

审查日为 2026-12-26 UTC。以 `src/OrbitLab.tsx` 的实验入口为准，本轮覆盖地面轨迹、双脉冲、J₂、卫星激光测距、深空光行时、数值积分。另核对工具工作台的 InSight SEIS、CTIM 和型号档案的维京影像、旅行者 PWS。没有改动原始观测、图像、台站响应、数据清单或发布构建。

## 优先处理的风险

| 优先级 | 复现条件与影响 | 本轮修正 |
|---|---|---|
| 高 | 从下里标准点文件删除 11 号记录，或截去全速率文件的同历元回波。原解析器仍可返回对象，读数界面随后可能访问不存在的点。互换同格式文件还会把别站读数贴到当前站名下。 | 先核 H4 类型、双程量距、发射历元、气象记录及物理范围。四份文件合并时核站号、日期、改正标志、点数和每个窗口的回波归属，成功后才缓存。校验失败沿用现有重试入口。 |
| 高 | CTIM 位偏移越过本包时会读到下一包，越过整个数组时位运算可能把缺失值当作 0。波形删去首尾完整记录时，内部相邻时间差仍可正常。PWS 缺一条谱或缺默认目录日时，原选择器可能没有有效记录。 | 限制 CTIM 位宽与读取边界，检查可选 APID、次头标志、分段标志、XTCE 容器和 515 个日历日。SEIS 核三通道绝对覆盖、仪器方向和首选解关联的拾取。PWS 核频率网格、非负功率、时标、目录及预选日。 |
| 中 | 星历按钮曾把 10:16:00 当成事件历元。NASA 秒级记录为 10:16:07。 | 改为定位事件所在分钟，给出实际距离差，保留原查询与表格。 |
| 中 | 输入 700 与 700.0000000000001 km，显示相同，加地球半径后也相同，但旧版漂移公式仍给近地点转速。 | 手动输入采用界面显示的五位小数精度，未更改显示数位的精确预设保留原值。J₂ 与双脉冲根据实际计算的偏心率或半径判别退化情形。 |
| 中 | 维京影像获取 Canvas 原值失败时，原组件可能在渲染阶段直接报错。数值轨迹的图注也容易把位置单位读成速度。 | 读图时一次性验证尺寸、灰度、透明度、6 位编码和灰度和。失败时仍提供 PDS 原件入口。轨迹图标明 x、y 的单位为 km，导出补充地球自转率、引力常数、比能和相对误差单位。 |

以上高风险是对副本作缺行、换站、越界等输入试验的结果，当前发布快照未发现相应损坏。数量、日期与事件限制只适用于本工作台列出的固定档案。

## 六个实验的复算

### 轨道与地面轨迹

采用 [NGA WGS 84](https://earth-info.nga.mil/?action=wgs84&dir=wgs84) 的赤道半径 6,378.137 km、地心引力常数 398,600.4418 km³/s² 和名义自转率 7.292115 × 10⁻⁵ rad/s。场景把地球简化为等半径球，地心纬度直接由位置向量求得。初始地球转角取零，不能据此反推某次真实过境的 UTC。

用 [NAIF conics_c](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/conics_c.html) 经 SpiceyPy 8.4.0 独立传播 90 组轨道。每组取 0、0.23、0.5、0.6、1.83、2.12、3 个周期，包括正逆行赤道、极轨、近极轨及 200 × 80,000 km 椭圆。630 个状态的最大位置差为 9.74 × 10⁻⁹ km，最大速度差为 2.21 × 10⁻¹² km/s。把参考位置转到匀速自转球面并径向投影，以前后各 0.05 s 的位置作中心差分，地速最大差为 3.89 × 10⁻⁹ km/s。新脚本固化三组可离线重验的状态。

### 双脉冲与 J₂

- 依照[分配转面角公式](https://orbital-mechanics.space/orbital-maneuvers/plane-change-example/)，独立从能量方程求两端速度，用正交速度分量求脉冲模长。对 220 组升降轨求总开销导数的变号点，在 4,096 个等分区间与两端对数加密点上用 Brent 法求根，再比较端点。与网页搜索的总速度增量最大差 9.77 × 10⁻¹⁵ km/s，角度最大差 5.56 × 10⁻⁷°。仅覆盖已选的共同交线、半椭圆和瞬时脉冲模型。
- 对照 [ESA GODOT 的 J₂ 约定](https://godot.io.esa.int/docs/tutorials2/fundamentals/astro/05-perturbations-and-geometry-utilities.html)，使用 J₂ = 1.08262668 × 10⁻³。独立把径向、沿轨和法向摄动代入高斯行星方程，按真近点角用 128 点 Gauss–Legendre 求积，以 r²/h 加权。与网页解析长期项及 512 点笛卡尔积分对照，90 组的节点漂移最大差小于 1.5 × 10⁻¹⁴ °/天，拱线相关角速度最大差小于 4.75 × 10⁻¹² °/天。赤道椭圆用惯性近地点经度，圆轨道不报独立近地点幅角。

### 数值积分

三个预设、五档步长、三个传播时长共 45 组，三种方法共 135 个结果全部到达共同终点。用 SciPy 1.18.1 的 DOP853 独立积分同一个二体问题，绝对和相对容差均为 10⁻¹³。用它替代开普勒终点作参照，各方法终点位置误差数值的最大变化约 2.87 × 10⁻⁶ km。该量描述参考解之间的差异，不代表三种方法本身达到毫米精度。参见 [NASA 时间收敛说明](https://www.grc.nasa.gov/www/wind/valid/tutorial/tempconv.html)。

### LAGEOS-1

依据 [ILRS CRD 2.01](https://ilrs.gsfc.nasa.gov/docs/2026/crd_v2.01e5.pdf) 的 H4、10、11、20、41、50 号记录及[标准点算法](https://ilrs.gsfc.nasa.gov/data_and_products/data/npt/npt_algorithm.html)，原件的历元事件 2 指地面发射，量距类型 2 指双程。等效单程斜距为 cΔt/2。三站均已在交付值里扣除测站系统延迟，尚含大气传播影响，未移至卫星质心。窗口 RMS 描述去趋势后的入选回波离散程度。

EDC 三站的 11、6、5 个标准点和[下里全速率记录](https://edc.dgfi.tum.de/en/data/frd2/1169452/)均于当天重新取得，按页面 Data 区恢复后与本地四文件逐字节一致。以 UTC 零时对齐，120 s 左闭右开窗口依次包含 2、4、18、29、36 次回波，每个窗口各有一条同发射历元记录。该检查核对归属、历元和距离，未重建测站的原始拟合与筛选流程。

### 旅行者 1 号光行时

[NASA 新闻稿](https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/)给到 10:16 UTC，[任务页](https://science.nasa.gov/mission/voyager/where-are-voyager-1-and-voyager-2-now/)及[每日天文图](https://science.nasa.gov/image-article/apod-2026-november-20-v-g-r/)给到 10:16:07 UTC。重发原 [Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html#obsquan) 查询后，两表在 `$$SOE` 至 `$$EOE` 间的 13 对记录均相同。响应头的生成时间、地球定向参数文件和覆盖时段已变化。

第 5 行地心 UTC 为 2026-11-18 10:16:00。几何距离 25,902,068,193.4659 km，比一光日短约 177.7341 km。同历元距离除以光速得到 86,399.9994071 s。观测表第 21 项折合 86,395.1369772 s，是以该时刻接收的单程下行光时。用同一行的距离变化率线性外推约 7 s 仅供量级检查。

## 四个补充入口

- **InSight SEIS**。从 [EarthScope](https://service.earthscope.org/) 重取波形、StationXML 和 QuakeML。二进制波形和事件文件逐字节一致，StationXML 仅 `Created` 值变化。195 条 miniSEED 记录每轴各 9,600 个样本。三轴首样分别较 02:21:00 晚 31、30、30 ms，保留各自时标。[FDSN StationXML](https://docs.fdsn.org/projects/stationxml/en/latest/reference.html) 方位从北顺时针，倾角向下为正。BHZ 的 P、S 拾取间隔 174.695418 s，目录给出的不确定度分别为 1、2 s。图上读的是 U/V/W 原始计数或减去 101 点居中均值的计数。
- **CTIM**。重取 [LASP 地面测试样本与 XTCE](https://github.com/lasp/space_packet_parser/tree/b14d4e23c70dd678170074c486eb5b9dea0b8cfc/tests/test_data/ctim)及[日产品](https://lasp.colorado.edu/ctim/data/)，三文件与本地逐字节一致。[CCSDS 133.0-B-2 §4.1.3.5](https://ccsds.org/Pubs/133x0b2e2.pdf#page=36)给出数据段长度减一，故整包为长度码加 7 字节。1,499 个包中有 9 类 APID，工作台解释其中 3 类。日表有 225 天两列辐照度均为正，另 290 天均为 0。地面测试流与在轨日表时段不同，不能把某包关联为某日辐照度。
- **旅行者 PWS**。[波形档案](https://pds-ppi.igpp.ucla.edu/data/voyager1-pws-wf/)与[密度档案](https://pds-ppi.igpp.ucla.edu/data/voyager-pws-vlism-density/)共七份来源文件与本地逐字节一致。155 条波形的 81 个显示频点以 18 Hz 为间隔，平均谱最高格为 2,394 Hz。旅行者 1 号目录保留 755 行，其中有 7 行复用此前历元。旅行者 2 号 5 行中 2020-06-26 的 3,110 Hz 是通道标记，[两通道响应分析](https://space.physics.uiowa.edu/~dag/publications/2020_Observations_of_a_radial_density_gradient_in_the_very_local_interstellar_medium_by_Voyager2_ApJL.pdf#page=3)把频率约束到约 2.65 kHz，表列 0.087 cm⁻³。
- **维京 1 号**。重取 [12A001.BB1](https://pds-geosciences.wustl.edu/viking/vl1_vl2-m-lcs-2-edr-v1/vl_0001/A0XX/12A001.BB1) 和 [12A002.SUR](https://pds-geosciences.wustl.edu/viking/vl1_vl2-m-lcs-2-edr-v1/vl_0001/A0XX/12A002.SUR)，两件的 SHA-256 与记录一致。按 [PDS 数据字典](https://planetarydata.jpl.nasa.gov/w10n/viking_lander/vl_0002/browse/dd.htm)核查 6 位码乘 4 的存储约定。两幅无损灰度图的 DN 和为 37,473,172 与 130,309,584。首幅第 1,439 列为缺扫描填零，不能作为地物暗度。标签结束时刻可能为近似值。

## 如何重验

在项目根目录运行下面的命令。前三项只读本地文件，最后一项联网核对 EDC 的四份文本。

```powershell
node scripts/test-legacy-lab.mjs
node node_modules/typescript/bin/tsc --noEmit
python public/repro/voyager_light_day.py public/data/voyager-light-day
python public/repro/lageos_ranging.py --check-upstream
```

新测试固化三个独立轨道参考状态，并对本地副本构造错误输入。大样本 CSPICE、SciPy 比较和实时来源比对为本轮一次性审查，不随离线测试自动运行。对照数据时优先检查版本、作用域和数值段。服务动态写入的生成时间可能使完整响应摘要变化。

另跑了 `scripts/test-*.mjs` 中的 `orbit`、`orbit-mission`、`orbit-cases`、`numerical-lab`、`laser-ranging`、`ctim-telemetry`、`voyager-pws`、`mars-seis`、`flight-records`、`lesson-figures`、`knowledge-analysis`、`vehicle-evidence` 和 `briefing-review`。本轮未操作浏览器。Canvas 不同实现的颜色路径、触控、布局和网络中断提示需在实际页面核验。
