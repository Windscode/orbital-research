# 露西号飞过双小行星 · 数据与核验

[飞掠影像](https://windscode.github.io/orbital-research/#/research?view=lucy) ｜ [交会](https://windscode.github.io/orbital-research/#/research?view=lucy&section=stereo) ｜ [CCD](https://windscode.github.io/orbital-research/#/research?view=lucy&section=ccd) ｜ [不确定度](https://windscode.github.io/orbital-research/#/research?view=lucy&section=error) ｜ [三维追踪](https://windscode.github.io/orbital-research/#/research?view=lucy&section=pointing)

## 先看两个反例

- 2023-11-01 16:54:39.459 UTC 的第 3613 帧，露西号距主星约 430.72 km。第 3682 帧离它约 1,599 km，中心角采样从约 2.12 m/px 降到约 7.89 m/px，却更容易看出卫星 Selam 的两瓣。在前一个视角里它们几乎前后重叠。[NASA 的发现记录](https://science.nasa.gov/solar-system/asteroids/dinkinesh/)和 [Levison 等，2024，图 1](https://elib.dlr.de/210868/1/s41586-024-07378-0.pdf#page=2)提供了对照。
- [飞离三帧](https://windscode.github.io/orbital-research/#/research?view=lucy&section=stereo&ids=3682,3685,3694&pick=3694)能给出非常小的交会残差。给最晚一幅的卫星中心 y 加一像素，估计向量却变了约 251 m。用全部九帧重复相同操作，向量变化约 2.7 m。增加视线方向的差异能补足深度约束。

## 复算

把 [脚本](../public/repro/lucy_dinkinesh.py)和[输入清单](../public/repro/lucy-inputs.json)放在同一目录。清单逐项记录原始站点、长度和 SHA-256。下面的命令在仓库根目录执行，可将资料缓存放到任意本地目录。Python 阶段需要约 455 MB 的网络读取量，常规前端构建与测试使用已提交的数据。

```sh
python -m pip install numpy astropy Pillow spiceypy
python public/repro/lucy_dinkinesh.py --cache test-results/lucy --download --out test-results/lucy-derived
node scripts/test-lucy-flyby.mjs --cache test-results/lucy
```

没有指定 `--download` 时禁止缺失文件。脚本将 33 份 FITS、其标签、定标文件及八个 SPICE 核列入同一核验过程。共 24 个 2 ms 部分处理产品，另取 10 和 100 ms 指令各一份作验证，再取七个原始产品。每对输入都核对 UDPFILE、参考偏置图、平场图及时间修正表。复算输出在同机型可直接和 [网页数据](../public/data/lucy/dinkinesh)比较。跨平台优先比较数值，压缩器版本及最后几位浮点数可能不同。

`node scripts/test-lucy-flyby.mjs` 执行网页的 TypeScript 算法，并与独立的 Astropy、NumPy 和 CSPICE 结果比较。加上 `--cache` 后直接解析 PDS4 XML 中的数组偏移，按大端读取原始 1,052,672 点、三幅产品数组和九帧的窗口。所有品质位按有符号存储加上 32,768 复原。

## 图像和坐标

- [原始影像](https://doi.org/10.26007/pf3e-hw18)、[部分处理影像](https://doi.org/10.26007/kvc4-2t38)来自 Weaver 等的 PDS Small Bodies Node 归档。使用工程文件的 1×1 采样。FITS 存储第一行放在上方，像素中心从 (0,0) 开始。原始第 0 至 3 列为非成像区。页面 (x,y) 对应原始 FITS 一起编号的 (x+5,y+1)。
- 各幅亮度显示以 10 DN 为下限。上限取质量位 0 的第 99.95 百分位，向上补成 50 的整数倍，至少 100 DN。范围外截断，再按平方根映射为 8 位灰度，原始帧显示范围为 120–1580 DN。饱和位 16 以橙色标识，缺测位 32 显示为黑。WebP 无损保存的是显示值，所有测量从坐标模型或归档数值读取。
- 主体和卫星的展示框由人工选择，不能用作中心估计。比例尺根据该幅的距离和相机方向夹角换算，只描述同一物距下的投影。SIP 的二次、三次项作用于相对 CRPIX 的像元坐标，随后用 CD 变换、切平面投影解算视线。前端不用天文库。216 组 Astropy 检查点覆盖四角、中心和非对称位置。
- 几何方向由露西号指向 920152830，J2000，使用 NONE。另列 LT+S 的像面变化。第 3607 帧的几何预测点约 (684.72,562.29)，而 50 DN 等权亮面中心为 (604.70,697.05)。仅换光时和恒星光行差约移动 2.88 px。姿态核与头部吻合，不能据此认定图像已经做了绝对配准。

## 视线交会

在九帧分离、轮廓完整的曝光里取 18 个矩形窗口，共 693,290 个 float32 位置。质量位非零写为 NaN。阈值选 30 至 160 DN，按大于等于阈值纳入，权重为 1 或原 DN。先求两个像元质心，再经 WCS 分别求单位视线 u 与 v。

以主星距离 R 固定主星在 Ru，求卫星相对主星的 J2000 向量 z。在每帧令 P = I − vvᵀ，把 Pz = −P(Ru) 叠放成最小二乘问题。三维残差为 ‖P(Ru+z)‖。总 RMS 的分母是使用的帧数。前端利用 P 的幂等性累加法矩阵，Jacobi 对称特征分解求解，拒绝退化情况。报告的条件数是原系统最大与最小奇异值之比。Python 用矩形系统直接求最小二乘。每组还预测未使用帧的卫星位置。

| 50 DN 等权 | 间距 km | 训练帧 RMS m | 条件数 | 末帧 y + 1 px 引起的三维位移 m |
| --- | ---: | ---: | ---: | ---: |
| 全部九帧 | 3.16156 | 8.178 | 1.87 | 2.71 |
| 接近六帧 | 3.18063 | 6.674 | 3.42 | 1.65 |
| 飞离三帧 | 3.16164 | 0.254 | 60.38 | 251.27 |
| 3604、3607 | 3.15277 | 1.923 | 15.07 | 17.02 |
| 3607、3694 | 3.15691 | 3.108 | 1.48 | 9.20 |

九帧无扰动解为 (−3.078689, 0.692580, 0.193590) km。不同光照、阴影、太阳相位和质心定义会改变解。[论文第 3 页](https://elib.dlr.de/210868/1/s41586-024-07378-0.pdf#page=3)给出的形状中心间距为 3.11 ± 0.05 km。本页没有把亮面中心校正到形状中心，也没有做运动拟合。若按 52.67 h 圆轨道估计，615 s 内卫星移动约 1.17°，以 3.11 km 为半径约为 63 m。间距变化、位置向量变化、视线残差是三个不同量。

## CCD 与不确定度

以 [L’LORRI 接口说明](https://pdssbn.astro.umd.edu/holdings/pds4-lucy.llorri-v3.0/document/llorri_sis.pdf#page=14)和 CDP 2.3 产品作核对。第 3607 帧是网页可以完全逐像元复算的一组。该产品已处理偏置、拖影、平场，头部 DARKCORR、GEOMCORR、AVSCORR 标为 OMIT。单位为 DN。

1. 合并四个非成像列，按中位数 ±3 倍总体标准差迭代剔除。保留数依次为 4096、4092、4079。电平为 477523/4079 + 3.2 = 120.26864427555773 DN。BIASLEVL 已含 BIASOFF。用头部有限位十进制直接代替该值会让少量末位舍入发生变化。
2. 逐像元从原始读数减电平，再减固定偏置图得 P。计算列和时用第 3 行代替前两行，保留原始字节供对照。缺测行不参加统计。固定缺陷位 4 与饱和位 16 也不参加有效点比较。
3. 曝光 T 以 ms 计。整帧清扫与转移均为 11.7762 ms，δ = 11.7762/1024。C = δ ΣP / (T + 1023 δ)，S = (P − C) × [T/(T − δ)] / F。F 为平场因子。转移时间滑块同时改变清扫与转移时间。
4. 在 (637,613)，原始读数 1335，P 约 1215.01524，C 约 822.54821，S 约 397.95470045。产品值 397.9547119140625 是同一信号转成 float32 后的结果。第 637 列若把前两行的遥测数直接放入和式，RMS 约为 2.581 DN。重复叠加 3.2 DN 的偏移使这一列 RMS 为 0.465 DN。
5. [SIS 表 2-3](https://pdssbn.astro.umd.edu/holdings/pds4-lucy.llorri-v3.0/document/llorri_sis.pdf#page=16)描述的误差项按 σ(V) = √[V/21.1 + 0.9² + (0.005 V)²] / F 计算。把文字描述理解为 V = P，在该帧 1,044,601 个质量合格且 P 非负的位置上 RMS 差约为 2.684 DN。实测 V = S 当 S > 0，否则取 1，可以复现归档不确定度。这里 S 使用尚未舍入的双精度值。0 < S < 1 时不替换。
6. 独立复算 3589、3607、3608、3609、3613、3625、3679，含 2、10、99.76875 ms 实际曝光。共 7,203,284 个质量位 0 的位置，信号与经验式不确定度转为 float32 后，数值不符数均为零。3607 有 358,888 个负信号。经验式仅说明存在这种与产品一致的输入选择，不能代替处理软件源码审查、独立噪声测量或全误差预算。饱和所在列的其他点也可能受影响。

## 飞掠重放与模型配准

用 [NAIF 任务核](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/lucy/lucy_spice/document/spiceds_v003.html)与 DE440s，重建 SPK 为 `lcy_230815_240201_240101_dinkinesh_reconstruction_final_v2.bsp`。将位置与速度的点积二分至零，得到 16:54:41.605633 UTC、430.608253 km、4.491480 km/s。论文给出 430.629 ± 0.045 km。图像中心时刻用 MIDET，以毫秒精度的 MIDUTC 字串逆算会引入最多约 2.15 m 的位置差。

用 5913 个机身 CK 记录时刻和 2112 个平台轴记录时刻，加 24 幅曝光中点和最近点，共 8050 个节点。网页用位置速度作三次 Hermite 插值，两级四元数各取最短弧球面插值。8049 个区间中点逐一与 SPICE 比较，最大位置差约 0.2575 mm，光轴差约 0.000129 个中心像元。这个测试只度量重放精度。

将 LUCY_LORRI_1X1 的 −Z 沿 IPP、机身、J2000 的顺序旋转。以 4.9335 μrad 近似中心采样，投影到名义 1024×1024 方形焦面。24 个曝光时刻中，实际记录、冻结相对机身的平台、冻结相对惯性系的机身，分别有 24、4、1 次主星几何方向落在方框内。冻结基准取第 3607 帧，另一段转动和轨道保持不变。

三维视图先撤销陈列平移，再以第 3607 帧为参考旋转机身，围绕示意转轴更新平台及四组仪器。由 GLB 中的两圈镜筒口沿顶点对照这三个状态在 25 个时刻的轴心，共 5,550 点次。光轴和目标标记仅显示方向。相机安装位置、驱动机构、太阳翼固定姿态和灯光均属展示约定。

## 署名

NASA / Goddard / SwRI / Johns Hopkins APL，Lucy L’LORRI 任务团队。PDS Small Bodies Node 和 NAIF 负责归档与服务。影像经过显示拉伸、截取和质量标注，反算、可视化、参数扰动及示意模型由本站制作。研究解释参照 [Levison 等，2024，Nature](https://doi.org/10.1038/s41586-024-07378-0)及 [L’LORRI 仪器论文](https://doi.org/10.1007/s11214-023-01028-z)。
