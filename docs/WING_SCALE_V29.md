# 同一把尺上的 15 对太阳翼

在[同尺陈列](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&pair=landsat-1,juice)选择“同差 60 cm，比例呢？”。两张图中主尺量出 4 m 和 27.7 m。在青色虚线下方分别选用历史汇表、任务概览的长度，游标会固定到该读数的两端。

| 对象 | 用来标定本图的值 | 第二份数据 | 差值占图示跨度 | 应怎样解释 |
| --- | ---: | ---: | ---: | --- |
| [陆地卫星一号](LANDSAT_1_V29.md) | [USGS 任务说明](https://www.usgs.gov/landsat-missions/landsat-1)与 [NASA 1977 年资料](https://ntrs.nasa.gov/api/citations/19770079550/downloads/19770079550.pdf#page=74)约 4 m | [NASA 历史表](https://www.nasa.gov/wp-content/uploads/static/history/SP-4012/vol3/table4.162.htm) 3.4 m | 15% | 两处均指展开宽度。缺少统一的测量基准，不能由这 60 cm 反推太阳翼夹角 |
| [JUICE](JUICE_V29.md) | [系统论文 §3.4](https://link.springer.com/article/10.1007/s11214-026-01289-4)主轴翼尖距 27.7 m | [JAXA 任务简介](https://juice.stp.isas.jaxa.jp/spacecraft_en/)展开包络 16.8 × 27.1 × 13.7 m 中的长边 | 2.17% | 包络没有标明等同的端点。两数字的差不能当成安装公差或任务偏差 |
| [MAVEN](MAVEN_V27.md) | [LASP](https://lasp.colorado.edu/maven/about/spacecraft/)给出的整体展开尺寸 11.43 m | [NAIF 结构说明 v12](https://naif.jpl.nasa.gov/pub/naif/MAVEN/kernels/spk/maven_struct_v12.cmt)的两个磁强计参考点相距 11.202 m | 1.99% | 一组是整器宽度，另一组是探头位置。模型以外罩两端约束标称跨度，单侧相差 114 mm 是此处采用的建模关系 |

前两条青色虚线只是左对齐的独立参考尺，不能从其端点向上找到对应的部件。图中整器并不随第二份数据变形。[查看 MAVEN 与 MRO](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&pair=maven,mro)，只有带两枚圆点的实线对应真实结构参考位置。MAVEN 的两点机体坐标为 (0, ±5.601, 2.871) m。点击青线读数后对照“量 A”，看左右各多出多少。

## 构型、相机和读数

- 屏幕水平方向固定为本地模型的 +X。[陆地卫星一号](https://windscode.github.io/orbital-research/#/vehicles?model=landsat-1&part=solar)和 [JUICE](https://windscode.github.io/orbital-research/#/vehicles?model=juice&part=solar)从本地 +Y 看。[MAVEN](https://windscode.github.io/orbital-research/#/vehicles?model=maven&part=mag)从本地 +Z 看。MAVEN 的 LPW 两根长杆超过翼端，图版单独隐藏它们。完整三维图与下载物仍带有长杆。
- [其余机位和可量部件](../scripts/render-fleet.py)由同一渲染脚本指定。火星快车从 −Y 观察并隐去三根雷达天线。切到“结构角点”时，只有提供相应角点数据的型号更换长度基准。左端对齐与中心对齐改变轴上位置，读数差保持不变。
- 每张正投影的水平视窗宽度为模型两参考端点间距的 1.04 倍。网页等比还原并在两侧各留 2% 的余量。交互时，指针靠近端点 5 个屏幕像素内可吸附，键盘以 10 cm 或 1 cm 移动。数字按钮直接取同一组坐标。坐标计算保留小数，先求差再显示，毫米位不代表公开参数的精度。

资料见[前四型](../research/fleet-scale-v24.json)、[第二批八型](../research/fleet-scale-v26.json)、[三组复核](../research/fleet-scale-v29.json)和[模型单位表](MODEL_UNITS_V29.md)。重新渲染某一型后，运行 [test-fleet-scale.mjs](../scripts/test-fleet-scale.mjs)。它将 15 个下载 GLB 与网页组装器逐顶点对齐，检查投影边界、透明余量和资料地址，并对 620 种有序布局执行 4,960 次指针测量和链接复读。每次遇到新的参考线还额外取一次两端。
