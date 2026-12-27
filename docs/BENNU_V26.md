# 同一秒钟的四类证据

[贝努采样专题](https://windscode.github.io/orbital-research/#/research?view=bennu&frame=69) 把第 69、70 幅 SamCam 照片放回飞行状态和论文的语境。影像、轨道、地形和加速度有各自的时标和适用范围。机体构型与内核清单见 [探测器重建](ASTEROID_MODELS_V26.md)。实拍署名 NASA / Goddard / University of Arizona，[OCAMS 归档](https://doi.org/10.26033/asca-b202)。

## 先对齐时钟

2020-10-20，以下均为 21:49 UTC 起算的秒数。图像产品的文件名不直接当作曝光时间。

| SamCam 曝光序号 | 文件名中的秒数 | PDS 曝光起始 | PDS 几何计算 |
| --- | ---: | ---: | ---: |
| [65](https://pds.nasa.gov/api/search/1/products/urn:nasa:pds:orex.ocams:data_calibrated:20201020t214944s013_sam_iofl2pan5.fits::1.0) | 44.013 | 43.984 | 43.990 |
| [69](https://pds.nasa.gov/api/search/1/products/urn:nasa:pds:orex.ocams:data_calibrated:20201020t214948s882_sam_iofl2pan5.fits::1.0) | 48.882 | 48.852 | 48.858 |
| [70](https://pds.nasa.gov/api/search/1/products/urn:nasa:pds:orex.ocams:data_calibrated:20201020t214950s101_sam_iofl2pan5.fits::1.0) | 50.101 | 50.071 | 50.077 |

后两帧的几何历元相差 1.219 s。OD294 在 49.420996 s 换解，同一瞬间两段解给出的质心位置相差 0.33046435 m，径向相差约 −0.08891 m。[飞行时间窗](https://windscode.github.io/orbital-research/#/research?view=bennu&section=flight&t=6589421&span=close) 故意断开。高度指质心径向高度，不能用作采样头深度。取样期间的臂用固定关节角示意，翼板随两个内轴和两个外轴转动。

## 从像元找到第一个三角面

对 IAU_BENNU 固连系采用几何位置。相机参考点相对质心的偏移和轴向来自 NAIF 结构核与仪器核。显示图列向右、行向下，坐标从 0 起算。显示 (u, v) 对应 FITS 从 0 起的 (u, 1023−v)。FITS 的第一轴是相机 −X，第二轴是 +Y，光轴为 +Z。按 8.5 µm 像元和 24.4 mm 焦距，射线比例 s = 0.0085 / 24.4，方向与 ((511.5−u)s, (511.5−v)s, 1) 平行。另一种近似取 s = tan(10.22°)/512。测量两种交点的差只说明假设敏感性。

[夜莺局部 DSK v021](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/dsk/bennu_l_00050mm_alt_dtm_5595n04217_v021.xml) 的 1,001 × 1,001 个顶点中选列 315 至 715、行 320 至 720。拟合顶点基平面和公共位移方向，按 0.2 mm 步长存小端有符号 16 位数。保留原三角面编号与对角线，逐格检查两个面，取视线前方最近交点。网页示意照明下显示 320,000 个面。相机视角关闭机体，忽略遮挡、镜头畸变、采样扰动与扬尘。论文影像工作使用的 v20 和这里的 v021 需区分。

- 压缩顶点的最大位置差 0.10023 mm，均方根 0.05791 mm。与原 DSK 的 252 条 dskx02 射线比较，首个面一致，最大交点差约 0.1114 mm。数值不代表绝对地形精度。
- 14 帧各两种相机近似。2,800 次选点经三维相机反投影回到原像元，另核对 2,688 个视场边界点与 56 次全网格求交。对导出 GLB 的全部 2,443 个节点核对相机参考点，动态部件归到 5 组绘制。
- [第 69 帧的一个例子](https://windscode.github.io/orbital-research/#/research?view=bennu&frame=69&u=344&v=88&sight=sensor) 中，显示 (344,88) 指向 1006944 号面，最长边投到约 61 像素。照片与形状网格表达的细节尺度相差很大。

## 照片能否独立支持预测

[像对核查](https://windscode.github.io/orbital-research/#/research?view=bennu&section=pairs) 不沿用网页预览的灰度值。每组首图固定 u = 116 + 114i、v = 88 + 70j，i 为 0 至 7，j 为 0 至 3。比较 65 → 69 与 69 → 70，各自从首帧向地形求交，再投回次帧。两组使用相同图面格网，会落到不同地面位置。跨接触的 8 个预测点超出画幅，保留坐标，排除于统计。

每个中心以 ±16 px 的对称差分形成局部 2 × 2 雅可比矩阵。把首帧 49 × 49 窗口按逆矩阵双线性取样成 33 × 33 模板，目标窗口大小 97 × 97，中心取最接近预测点的整数像素。对偏移 (dx,dy) 的两个 33 × 33 数组分别减去自身均值，以去均值向量的内积除以两者模长的乘积。幅度对比不受两图独立的正比例缩放和常量偏置影响。模板不做亚像素峰拟合。

| ±32 像素方窗 | 有效点 | 相关峰中位数 | 峰 ≥ 0.90 | 峰在边缘 | 峰距中位数 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 65 → 69 | 32 | 0.966920 | 31 | 0 | 3.465 px |
| 69 → 70 | 24 | 0.463521 | 0 | 4 | 29.316 px |

峰距从未取整的几何预测量起。0.90 是便于查阅的固定阈值。改变搜索半宽时，峰值不能下降。几何误差、遮挡、尘埃与物体运动均会改变相关性。此试验不证明特定偏移确由其中任一因素引起。没有利用残差反过来修正轨道。

[复算程序](../public/repro/osiris_pairs.py) 从原始 FITS 主数组裁窗，计算频域相关和积分图，生成 56 组原始数值与 8 个越界标志。浏览器对当前窗口直接求和验证，静态回归逐一检查 236,600 个候选的范围、各尺度的峰值与坐标，逐值比对站内第 69 帧的 358,712 个样本。页面地形的 64 次中心预测与原核的最大位置差为 0.00757 px。

## 为什么积分结果要标出时刻

[K. J. Walsh 等人，Science Advances 8，eabm6229，图 2 与 Data S1](https://pmc.ncbi.nlm.nih.gov/articles/PMC9262326/) 给出了 300 个 200 Hz 采样点和 49.795–49.895 s 的起算窗口。选择初速度向下为正，每对相邻采样间采用线性加速度。设端点加速度为 a₀、a₁，步长 h，起点速度 v，则位移增量为 vh + (2a₀ + a₁)h²/6，速度增量为 (a₀ + a₁)h/2。端点落在采样间也按此式截段。脚本以两点高斯求积积分 a(t) 和 (T−t)a(t)，作为独立对照。

[复现论文标时](https://windscode.github.io/orbital-research/#/research?view=bennu&section=imu&from=49795) 可以依次试 49.795、49.845、49.895 s，初速取 0.10 m/s，积分至 50.101 s，分别得 30.270、25.416、20.602 mm。若用 49.845 s 起算，改到同帧曝光起始与几何历元则约 22.447、23.036 mm。保留原文的 SAM50 标记用于论文对照，图像投影使用 PDS 历元。

浅橙带按 1 ms 控件步长遍历所有适用起点。只连最早和最晚两条曲线会漏掉中间极值，例如初速 0.09 m/s 时，在记录尾段最多漏掉约 0.691 mm。验证覆盖全部 6,363 种网页起算、速度和终点组合，并对三种速度逐毫秒核对整条带。没有滤除重力、姿态耦合或偏置，也没有求解接触力与弹簧变形。计算给出假定初速度下的轴向位移。

## 复算

从仓库根目录运行。Python 3.10 以上，依赖 NumPy 与 SpiceyPy。首次运行下载约 330 MB，三个脚本共用缓存。所有内核、FITS 与标签在解读前对照固定校验值。

```sh
python public/repro/osiris_tag.py --cache osiris-cache --check public/data/osiris/tag.json
python public/repro/osiris_site.py --cache osiris-cache --check public/data/osiris
python public/repro/osiris_pairs.py --cache osiris-cache --offline --check public/data/osiris
node scripts/test-bennu.mjs
```

[原始 IMU 数据](../public/data/osiris/imu.txt) 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用，字节保留。三维重建、复算图、积分与影像配准为本站处理。更多署名见 [第三方材料](../THIRD_PARTY_NOTICES.md)。
