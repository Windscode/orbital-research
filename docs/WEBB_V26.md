# 韦布望远镜的星像与光路

[网页实验](https://windscode.github.io/orbital-research/#/lab?experiment=webb) · [逐片测量](https://windscode.github.io/orbital-research/#/lab?experiment=webb&view=pupil) · [四次反射](https://windscode.github.io/orbital-research/#/lab?experiment=webb&view=rays) · [整机与镜组](https://windscode.github.io/orbital-research/#/vehicles?model=jwst&part=aft-optics)

## 调镜前后，有多少光留在同一个测光孔里？

从 [MAST 调镜前产品](https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:JWST/product/R2022080601-NRCA3_FP1-0.fits)和[调镜后产品](https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:JWST/product/R2022080601-NRCA3_FP1-1.fits)出发。两者均为 2022 年 8 月 5 日 NRCA3_FP1 的 FINE_PHASING 记录，校正组 R2022080601。取主头观测时刻 12:55:58.953 与 13:38:34.342 UTC，相隔 2,555.389 s。文件名中的日期与观测日期相隔一天。离焦影像反演出的光程差带有 NIRCam 的贡献。[NASA 对镜面监测的介绍](https://science.nasa.gov/blogs/webb/2024/11/08/monitoring-webbs-mirrors-for-optimal-optics/)说明了在轨测量和调镜的关系。

设波长 2.000 μm，圆孔以光轴为中心，半径 0.080″。在相同的孔径掩膜、角采样和能量定义下比较。

| 输入波前 | 光程差 RMS / nm | 峰值比 | 孔内能量占比 |
| --- | ---: | ---: | ---: |
| 调镜前 | 102.57724 | 0.905136 | 63.5983% |
| 只替换 B5-15 | 85.72741 | 0.932233 | 64.8328% |
| 只给 B5-15 加拟合平面 | 85.75042 | 0.932197 | 64.8306% |
| 调镜后 | 66.14224 | 0.960105 | 66.1180% |
| 同口径零像差 | 0 | 1 | 68.6614% |

这组计算得到 2.5197 个百分点的差别。只换一片和只加平面是数值试验，在轨没有这两个中间观测。衍射项相干相加，单片试验的增量也不能逐片累加成总改进。

## 先检查口径

- [读取脚本](../public/repro/webb_wavefront.py)固定两个 6,419,520 字节的 FITS 摘要和单元名称，逐点比较两个 PUPIL_MASK。0 为空白，1 至 18 为分镜标签。38,822 个有效点中保留原始 RESULT_PHASE 单精度浮点数，单位 μm。计算时转双精度再乘 1000，格点上的 0 仍有物理意义。
- [wss.bin](../public/data/jwst/wss.bin) 共 589,824 字节，顺序为 65,536 个无符号单字节标签、两组各 65,536 个小端 float32。列优先变化，格点索引从 0 起，屏幕底行对应数组第一行。[清单](../public/data/jwst/wss.json)保留 FITS 来源、摘要、数据偏移、观测编号、文件头 RMS_WFE 和 HEX 系数。
- 原始光程差按文件零点取均方根，与文件头的 102.578 和 66.1428 nm 各差不到 0.001 nm。[STPSF 在轨波前示例](https://stpsf.readthedocs.io/en/stable/jwst_measured_opds.html)展示了同一对产品，在其处理约定下有 100.437 和 65.700 nm 的结果。要对齐口径、边缘外延、采样网格以及仪器项的处理后才能比较。此处未扩张边缘，未重采样，未扣除相机。
- 采用 STPSF 2.3.1 读入约定，以 6.603464 m 覆盖 256 个格子。有效格点数乘格面积得到 25.8310 m²，适用于本实验离散口径。连续投影多边形扣除支架为 25.7791 m²。[STScI 望远镜参数](https://jwst-docs.stsci.edu/jwst-observatory-hardware/jwst-telescope)给出 25.4 m² 的无遮挡收集面积。按口径采样算出的面积不能用于绝对通量标定。

## 定位变化

令每个有效样本的差值为第二次光程差减去第一次。直接计算差值的均方根得 74.1081 nm。逐片累加差值平方，并与全口径平方和相除，B5-15 占 54.4745%，其样本只占 2,244 / 38,822。该比例描述光程变化的分布，不表示反射能量的贡献。

在每一片的采样重心处取局部原点，用最小二乘求差值的平面近似。B5-15 两个斜率约为 −10.96 和 +12.93 nm/格。拟合前后差值 RMS 从 227.50 nm 降至 15.11 nm。网页解中心化的二阶正规方程，脚本用 NumPy 三列最小二乘独立核对。这些量没有转成执行器角度、位移或指令。C3-12 在第二次观测中仍有约 184.6 nm 的局部 RMS，两幅图不能唯一确定成因。

## 从光程到星像

有效口径上设单位振幅，复场取 exp(2πi × 光程差 / 波长)，外部填零。将网格补零至 1024 × 1024，按负号约定做二维离散傅里叶变换。将强度除以有效点数的平方，零像差时中央样本为 1，整幅强度之和为 1024² / 38,822。对每一幅结果执行 Parseval 检查。相对峰值取离散网格最大值，未作亚采样峰值拟合。

角间距等于波长除以 1024 倍的口径采样宽度，再由弧度转为角秒。2 μm 时约为 0.01561792″。圆孔取格点中心在半径内的强度之和除以全网格总量，故曲线有台阶。CSV 提供沿两条轴的正负偏移，以及非负半径上的包围能量。可见的裁剪、颜色、动态范围均不参与积分。

[增加一个波长](https://windscode.github.io/orbital-research/#/lab?experiment=webb&mode=piston&wave=1000&piston=1000&span=core)后，单色复场复原，波前的实数均方根却发生改变。把波长调为 700 nm，再观察这个现象是否仍然成立。宽带积分、波长相关像差、指向抖动和探测器响应均未加入。画面用颜色编码强度，实际恒星图像可在 [TESS 孔径测光](https://windscode.github.io/orbital-research/#/research?view=tess)中检查。

## 单独追踪几何光线

[曲面方程、坐标与视场资料](../src/optics/webb/README.md)给出完整推导。采用 [McElwain 等表 2](https://ntrs.nasa.gov/citations/20230010809)和 [NIRCam 表 1](https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-operations/nircam-apertures)。公开模型的展示缩放在光路视图内还原，三维仅显示相关镜片和支承。参考光线每片两条，位置沿 V2 左右各偏 0.22 m，等权计数不代表通光率。

- A5、B5 方向相距 175.34256″。在 V1 = −1.96 m 的平面上，两束各 36 条光线的质心相距 112.37634 mm，比例为 0.640896 mm/角秒。相对按 131.4 m 名义焦距计算的比例高 0.6045%。该面是人为选取的检查面。
- 将场角换为 ALL，两模块之间的方向仍可通过四面镜。不能用这一条件代替探测器覆盖检查。沿 V1 轴向追迹，采用当前三镜示意矩形时仅有 24 条通过。选择点 (−0.22, 1.3235) m 会错过三镜。
- 本项与实测波前衍射没有串联。末级平镜置零倾角，三镜采用偏心矩形限界，未解算仪器内光路。坐标与角度附有效位便于复算。

## 复算与回归

在仓库根目录、已安装 NumPy 与 Astropy 的环境中运行。两次测量已缓存后可去掉下载开关。脚本仅在输入符合预期时写出派生文件。

```sh
python -B public/repro/webb_wavefront.py --cache test-results/webb --download --out test-results/webb-out
python -B public/repro/webb_pupil.py
node scripts/test-webb-wave.mjs --cache test-results/webb
node scripts/test-webb-optics.mjs
node scripts/test-webb-trace.mjs
```

本轮以两个原始文件核对了两组 65,536 个相位样本与两份同尺寸标签。浏览器计算模块和 NumPy 比较了五种波前、四个波长的 20 组结果，所选强度样本最大绝对差 4.45 × 10⁻¹⁶ 以内。测试另覆盖 38,822 个有效位置的拾取、3,810 个测光半径、972 组参数回读、11,063 行 CSV 与整波长等价性。这些误差仅描述数值一致性。

波前来自 NASA / ESA / CSA，STScI，MAST。投影数据来自 STScI / AURA 的 [STPSF 2.3.1](https://pypi.org/project/stpsf/2.3.1/)，附 [BSD 3-Clause 许可原文](../public/data/jwst/LICENSE-STPSF.txt)。
