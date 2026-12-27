# 三路电压，能测出几个方向？

[操作 JUICE 四个探针](https://windscode.github.io/orbital-research/#/research?view=rpwi) · [观察探杆和传感器](https://windscode.github.io/orbital-research/#/vehicles?model=juice&part=langmuir) · [连读测距偏差和火星磁场](https://windscode.github.io/orbital-research/#/research?guide=vectors)

## 一个差分回路能发现什么

把机体坐标系中的电场设为 (2, −1, 1.5) mV/m。四个朗缪尔探针的机械位置来自 [Wahlund 等（2025），RPWI 仪器论文，表 5、6](https://eprints.whiterose.ac.uk/id/eprint/221235/1/s11214-024-01110-0.pdf#page=29)。原始数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。本站转录位置、变换坐标、重算基线与投影。电场、偏差和三路读数全为本站合成。

选择[模式 1](https://windscode.github.io/orbital-research/#/research?view=rpwi&mode=1&lp=2)。LP2 不接入。剩余三条基线围成一个三角形。沿 LP4 到 LP3 再到 LP1，对应第二路加第三路。若直接从 LP4 到 LP1，就得到第一路。理想电压满足 5.2640 + 4.9485 = 10.2125 mV。

| 试验 | 三条电压，mV | 拟合残差的模，mV | 相对无偏解的位移，mV/m |
| --- | --- | ---: | ---: |
| 原值 | 10.2125，5.2640，4.9485 | 0 | 0 |
| [LP1 差分前加 1 mV](https://windscode.github.io/orbital-research/#/research?view=rpwi&mode=1&bias=lp1&mv=1) | 11.2125，6.2640，4.9485 | 0 | 0.20977 |
| [CH 1 差分后加 1 mV](https://windscode.github.io/orbital-research/#/research?view=rpwi&mode=1&bias=channel&mv=1) | 11.2125，5.2640，4.9485 | 0.57735 | 0.12850 |

向 LP1 注入偏差时，两条含这个端点的通道一起改变。沿环路相加，新增项抵消。单独修改第一路则留下 1 mV 的闭合差。同权拟合把闭合差分摊为 (+1/3, −1/3, −1/3) mV，残差模为 1/√3 mV。检测到闭合差，并不能仅由这个数决定哪一路接错。

[切到模式 0](https://windscode.github.io/orbital-research/#/research?view=rpwi&mode=0&bias=channel&mv=1)。现在 LP2 接入，基线互相独立，三个方程恰能解三个未知数。CH 1 仍多了 1 mV，电场偏到 (2.18515, −0.86801, 1.50000) mV/m，三路残差却全部为零。要定位偏差还需要冗余信息。

## 哪些分量不受约束

以表 6 的通道极性定义等效电压。把两点的机体位置（米）按正端减负端得到一行，叠成 M，合成 ΔU = M E。等价的单端信号为 rᵢ · E 加一个共用常数。不要把它直接当作空间静电势 φ，后者在均匀静电场里满足 E = −∇φ。模拟中不含时间差，也不为真实探针偏置电流、航天器充电、光电子、尾流和有效电长度做标定。真实仪器适用条件见[仪器论文 §2.6–2.7 及探针工作模式](https://link.springer.com/article/10.1007/s11214-024-01110-0)。

| 模式 | 三条差分的端点编号 | 独立方向数 | 保持预测电压不变的改动 |
| --- | --- | ---: | --- |
| 0 | 12、23、34 | 3 | 只有零向量。按表 5 坐标差，行列式约 228.8315 m³ |
| 1 | 14、13、34 | 2 | 沿 LP1、LP3、LP4 所定平面的法线 |
| 2 | 12、24、14 | 2 | 沿 LP1、LP2、LP4 所定平面的法线 |
| 3 | 14、14、14 | 1 | 位于垂直于 LP1、LP4 连线的平面内 |

[网页解算](../src/rpwi/field.ts)先取 M 的行空间正交基 B，再对 M B 做薄 QR 分解，给出三路同权最小二乘解中长度最短的一个。自由量滑块沿零空间的正交单位基向量移动。无偏差的模式 1 中，最短解距设定值约 1.83389 mV/m。即使测量无限精确，垂直于该三角形的分量依旧没有约束。在[模式 3 零场](https://windscode.github.io/orbital-research/#/research?view=rpwi&mode=3&field=0,0,0&free=3,4)里，自由量取 3、4，场矢量移动 5 mV/m，三个电压仍为零。四个模式固定且秩已知，这种实现没有用于任意近退化矩阵。

## 为什么没有照抄表中所有行

原文表 5 的四个[整毫米位置](../src/juice/reference.ts)可独立组成六条基线。取 LP2 和 LP3 的 Z 差，5303 − (−1849) 得 7152 mm，表 5 的间距栏为 7152.0 mm。同表差分栏与表 6 的矩阵项则写为 7153 mm 和 7.153 m。其他行也有毫米级差异。全部从同一组点重算，可保持差分回路严格闭合。没有根据这些印刷数字推定飞行件安装误差。

模式 0 下，用默认电场重算，第二路相差 1.50 μV。另用表 6 矩阵生成三路读数，再乘表中保留四位小数的逆矩阵，电场偏差约 0.76060 μV/m。把同三路读数交给机械点差的矩阵求解，偏差约 0.35704 μV/m。两次对照分别检验刊出的逆矩阵和不同几何输入，均不代表仪器精度。

## 文件复算与构型核对

下载网页的 CSV 和 [Python 程序](../public/repro/rpwi_geometry.py)。程序用标准库，模式 0 由三个叉积构成对偶基。模式 1、2 先投影至闭合条件，再解二维 Gram 方程。模式 3 取三路读数的平均。它还单独构造四个等效单端信号，检查表内基线、极性、回代、最短解、替代解和两解距离。

```sh
python rpwi_geometry.py --mode 1 --bias channel --mv 1
python rpwi_geometry.py --csv rpwi-synthetic.csv
```

- [数值回归](../scripts/test-rpwi.mjs)覆盖 216 组独立参考数、960 组带链接的不同试验、12 次 CSV 读回、一次人工破坏和 10 个静态渲染状态。
- 展示坐标按 (Y, −X, Z) 放置。四个直径 100 mm 的球心各对应一个机械参考点。[图版生成](../scripts/render-fleet.py)按 [13.6 m 正投影视窗](../research/rpwi-view-v29.json)在整器模型中取景，超出视窗的翼端和长杆有意裁去。每个网格代表垂直于视向的一米。基线长度由三维点求得。
- [图版核验](../scripts/test-rpwi-plate.mjs)比较浏览器网格、下载物和标注位置，再逐像元比较独立投影与渲染图的透明通道。在 1520 × 1080 图中，覆盖的交集为 489,750 像素，并集为 490,218 像素，交并比 99.90%。四个球各有 95、98、99 和 97 个可见像素。网格相符只能说明展示一致，不能提供制造精度证明。
