# 赫歇尔与普朗克的亚毫米天空

从 `#/research?view=submm` 进入。两台望远镜看到相近的波段，云丝中的亮结却有不同的峰值。把赫歇尔图展宽，能解释多少差别？先选一个固定的天球位置，再改变半高全宽，最后只改变背景。三项操作分别控制取样位置、空间响应和亮度零点。

## 两次可以重放的读图

- 天鹰座 `#/research?view=submm&field=aquila&fwhm=278.4&offset=1&hp=18282064`。普朗克最亮格中心为 FK5 J2000 赤经 277.806245°、赤纬 −2.113282°，HFI 读数 989.32 MJy/sr。赫歇尔原文件在同一位置约 1667.06，网页还原值约 1666.99。加回背景后，网页三图依次显示 1761.39、948.22 和 989.32。取消背景后展宽图降到 853.82，普朗克读数不变。原文件中 6153.22 的尖峰位于本地第 (175, 92) 格，点击“赫歇尔峰值附近”会跳到包含该格的普朗克像元中心，两点通常不重合。
- 北极星 `#/research?view=submm&field=polaris&fwhm=278.3&hp=4964514`。先看“等立体角”，再切到“高斯拟合”。空间相关系数约从 0.99854 提高到 0.99941，去均值差的均方根也从约 0.425 增到 0.494 MJy/sr。若两幅图仅相差一个正比例因子，相关系数仍可为 1，亮度残差却可能很大。这个反例说明不能用最大相关确定真实波束。

横切图取最近的赫歇尔栅格行，背景和原图采用同一零点。散点图每个点对应一个普朗克像元中心。两图和三幅星图可联动点击，用方向键选相邻点，Home / End 选最亮、最暗的普朗克格，回车回到图心附近。切换时旧图会标明仍显示的宽度，计算完成后才可导出 CSV。

## 产品、署名与限制

- 署名 ESA, Philippe André。两幅图属于 [Herschel Gould Belt Survey](https://irsa.ipac.caltech.edu/data/Herschel/HGBS/overview.html) 的 KPGT_pandre_1，引用 [André 等（2010）](https://irsa.ipac.caltech.edu/data/Herschel/HGBS/docs/aa14666-10.pdf)、[Könyves 等（2015）](https://arxiv.org/abs/1507.05926) 和[数据集 DOI 10.26131/IRSA72](https://doi.org/10.26131/IRSA72)。SPIRE 350 μm 对应名义频率 856.55 GHz。
- 署名 ESA, Planck Collaboration。采用 [Planck PR3](https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/) 的 [HFI_SkyMap_857_2048_R3.01_full.fits](https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/HFI_SkyMap_857_2048_R3.01_full.fits)，银道坐标、NESTED、NSIDE 2048。I_STOKES 以 MJy/sr 表示，按 νFν 恒定的约定给出。√II_COV 只引用文件中的强度方差，HITS 是命中数。一次命中不对应一个独立波束。
- 归档服务 [NASA/IPAC Infrared Science Archive](https://irsa.ipac.caltech.edu/ack.html) 由 NASA 资助、加州理工学院运营。ESA 科学资料按[档案条款](https://www.cosmos.esa.int/web/esdc/terms-and-conditions)与 [CC BY-NC 3.0 IGO](https://creativecommons.org/licenses/by-nc/3.0/igo/) 用于非商业教学。HGBS 另按团队要求引用论文与数据。裁窗、转坐标、量化、重绘、统计和光学模型均由本站完成。商业使用请事先向 ESA 申请许可。[署名清单](../THIRD_PARTY_NOTICES.md)

| SPIRE FITS | OBSID | 左上角原图零基 (x₀,y₀) | HFI 着色格 / 中心样本 | 本站数据 |
|---|---|---|---|---|
| [aquilaM2-350](https://irsa.ipac.caltech.edu/data/Herschel/HGBS/images/aquila/aquilaM2-350.fits) | 1342186277、1342186278 | (600,1283) | 1301 / 1219 | [索引](../public/data/submm/aquila.json) · [558371 字节](../public/data/submm/aquila.bin) |
| [polaris-350](https://irsa.ipac.caltech.edu/data/Herschel/HGBS/images/polaris/polaris-350.fits) | 1342186233、1342186234、1342198246、1342198247 | (800,817) | 1288 / 1219 | [索引](../public/data/submm/polaris.json) · [550100 字节](../public/data/submm/polaris.bin) |

天鹰座文件的 POFFSET 为 94.4 MJy/sr，头注说明尚未加回。零点估计用到 Planck 和 IRAS，详见 [Könyves 等第 5 页](https://orca.cardiff.ac.uk/id/eprint/85180/1/MG5Konyves_et_al_2015.pdf#page=5)，两幅图的背景并非独立。北极星文件没有 POFFSET，保留原零点。FITS 的 BZERO 属于存储值转换，不能用作额外背景。

## 天球上的配对

1. [处理脚本](../public/repro/submm_beams.py) 读入 RA---TAN / DEC--TAN、FK5 J2000，两个轴每格 −10″、+10″。取 360 × 360 格窗口，显示 x 向右、y 向下。FITS 的一基坐标为 (x₀ + x + 1, y₀ − y + 1)。靠近北天极时图上行列方向与当地赤经赤纬方向会有显著夹角。
2. 用 Astropy WCS 将显示格中心变为天球坐标，再由 astropy-healpix 计算对应天球像元的 NESTED 号。块状普朗克图对每格使用所属像元的原强度。反向变换将各 HEALPix 中心投到赫歇尔图，在展宽前后分别作双线性插值。仅保留 x 和 y 同时位于 [−0.5, 359.5) 的中心，每个中心权重相同。边缘显示的部分格子不进统计。独立圆锥搜索复核样本是否齐全。
3. 以北极星 FITS 的 HISTORY 所记 24.9″ 近似两幅 SPIRE 图原始波束。PR3 [HFI_RIMO_R3.00](https://irsa.ipac.caltech.edu/data/Planck/release_3/ancillary-data/HFI_RIMO_R3.00.fits) 的 MAP_PARAMS 表给出 857 GHz 的 OMEGA_F = 24.37 平方角分。令同峰圆高斯立体角相等，θ = √(4 ln 2 × Ω / π) ≈ 4.638′，对应 FWHM 列。FWHMGAUS 列为直接拟合的 4.216′。滑块步长 0.1″，两按钮分别取 278.3″ 和 253.0″。默认比较采用常用约数 4.64′，即 278.4″。
4. 以角秒输入目标宽度 θ，圆高斯卷积核的标准差为 `sqrt((θ² − 24.9²) / (8 ln 2)) / 10` 格。横、纵各取到 ceil(4σ)，核系数归一。目标为原宽时直接读原数组。最大 360″ 时半径 62 格，实测天区向外各延伸 64 格，足够对边缘像元插值。接近原宽的窄卷积受 10″ 采样限制。圆高斯和切平面上的恒定比例都属近似。
5. 定义 Δ = 展宽后的 SPIRE + 可选背景 − HFI。输出 Pearson 相关系数、平均差和 √mean[(Δ − mean(Δ))²]。相关的相邻像元不能视为同等数量的独立实验。未拟合增益、做色修正、模拟完整通带或局部波束、旁瓣。选区参考 [Bertincourt 等（2016）](https://arxiv.org/abs/1509.01784)，此处地图版本、窗口和算法不同，不能解释为论文的交叉定标或单源总通量测量。

原始 FITS 浮点数经 SciPy 计算，未加背景。亮度均以 MJy/sr 为单位。

| 天区 | 目标宽度 | Pearson r | 平均差 | 去均值差的均方根 |
|---|---:|---:|---:|---:|
| 天鹰座 | 24.9″ | 0.92027431 | −80.20087 | 62.29596 |
| 天鹰座 | 278.4″ | 0.99802050 | −78.87066 | 8.49552 |
| 北极星 | 24.9″ | 0.89039879 | −8.17167 | 3.16387 |
| 北极星 | 278.4″ | 0.99853793 | −8.22479 | 0.42496 |

加回天鹰座背景后第二行平均差约 +15.52934，r 和去均值差不变。[浏览器算法](../src/submm/beams.ts) 对量化还原的星图重新计算，原图与展宽图使用同一还原样本。CSV 的 original 列保留未加背景的原始分辨率插值，added 列单独记录常数，blurred_plus_offset 和 difference 列采用当前背景。

## 两套反射镜的几何检查

[解析光线](../src/submm/optics.ts) 内部长度为米。以镜顶为原点，q 是局部位置向量，w 是圆锥曲面轴的单位向量，R 是带符号的顶点曲率半径，K 是圆锥常数。求直线与 `q·q + K(q·w)² − 2R(q·w) = 0` 的交点，用梯度单位向量 n 计算反射方向 `v − 2(v·n)n`。只保留正确曲面分支和实际开口内的交点。程序也对生成的三角形进行独立射线检测，检验实际遮挡。测试只用几何光学，不计算衍射、偏振、波前误差或真实点扩散函数。

### 普朗克的离轴双椭球

[普朗克模型](../src/planckModel.ts) 对应 `#/vehicles?model=planck&part=focal-plane`。模型轴 (+X,+Y,+Z) 对应望远镜坐标 (−Y_TEL, X_TEL, Z_TEL)，自旋轴 +Y，参考视线从 +Z 向 +Y 倾 5°。每米对应 0.88 个展示单位。平台连接、挡光罩和三级 V 形辐射屏为近似装配。

- [ESA SCI-PT-IIDA-04624 第 3/0 版图 4.4.1-1、表 4.4.1-1](https://research.uleth.ca/spire/documents/pdf/iida_v3.pdf#page=33) 给出设计量。主镜 R = 1440 mm、K = −0.869417，局部垂轴平面上取半径 750 mm、中心偏移 +1038.85 mm 的圆。次镜 R = −643.972 mm、K = −0.215424，裁切椭圆半轴 509.3 和 390.3 mm，中心偏移 −328.15 mm。镜体背板与光学开口分别建模。
- [Tauber 等（2010）附图 A.1](https://backend.orbit.dtu.dk/ws/portalfiles/portal/5242545/aa12911-09.pdf#page=21) 与相邻表中 Zbot、Ztop 的标签次序冲突。按附图和 ESA 接口资料，沿主镜轴从顶点到两轴交点为 706.027 mm，沿次镜轴再走 481.737 mm，两轴交角 10.1°。参考焦面中心在次镜坐标内的横向、轴向分量为 −108.42、−1026.83 mm，法线倾 −21.27°。LFI24 的光线能与母椭球同一半面相交两次，靠前的交点落在次镜开口之外，必须逐根裁切。
- [RIMO 抽取](../public/repro/planck_rimo.py) 保留[74 条探测器记录](../src/submm/rimo.json)。[PR3](https://irsa.ipac.caltech.edu/data/Planck/release_3/ancillary-data/) 的 LFI_RIMO_R3.31 用 CHANNEL_PARAMETERS 取 22 条方向。HFI_RIMO_R3.00 只有地图级波束等参数，逐探测器方向取自 [PR2](https://irsa.ipac.caltech.edu/data/Planck/release_2/ancillary-data/) 的 HFI_RIMO_R2.00 DET_PARAMS，共 52 条。PR2 只取开头 43200 字节，摘要亦仅覆盖该片段。143-8 与 545-3 的宽度记零，[任务质量记录](https://www.aanda.org/articles/aa/pdf/2016/10/aa25844-15.pdf#page=9)说明其异常，模型保留硬件。
- 每个 LFI 偏振对取 S，每个 HFI 偏振对取 a，单通道保留。LFI 30、44、70 GHz 分别有 2、3、6 个喇叭，HFI 100、143、217、353、545、857 GHz 分别为 4、8、8、8、4、4 个。参考 [LFI 尺寸表](https://irsa.ipac.caltech.edu/data/Planck/release_1/docs/DR1_Explanatory_Supplement.pdf#page=79)和 [HFI 光学设计](https://inspirehep.net/files/00af055b141f20b9895de1f6e525c0a2#page=6)。PHI_UV、THETA_UV 是天区波束角度。取经过主镜开口中心的光线估计喇叭位置和轴向，不能据此读取实测相位中心。
- [几何测试](../scripts/test-planck-optics.mjs) 使 47 条参考光线到达相应喉管组。轴上 123 条抽样光线在参考平面相对设计中心的最大距离为 3.816 mm。此数只描述本模型的取样和固定截面。

### 赫歇尔的口径与次镜光阑

[赫歇尔模型](../src/herschelModel.ts) 对应 `#/vehicles?model=herschel&part=secondary`。模型轴 (+X,+Y,+Z) 对应 (Y_sat, X_sat, −Z_sat)，光轴 +Y，太阳一侧为 −Z。每米对应 0.575 个展示单位。采用 [2009 年 6 月 14 日低温舱盖开启](https://www.esa.int/Science_Exploration/Space_Science/Herschel/Herschel_cryocover_is_open)后的观测构型。

- [观测手册表 1.2](https://www.oan.es/hifi/documents/ao/herschel_om.pdf#page=8) 的 70 K 预计参数为主镜 R = 3499.02 mm、K = −1，顶点间隔 1587.555 mm，次镜 R = 345.2 mm、K = −1.279、直径 308.11 mm，后焦 1050 mm。[早期接口表](https://research.uleth.ca/spire/documents/pdf/iida_v3.pdf#page=26) 中主镜 R、间隔、次镜直径和后焦分别为 3500、1588、308.12、1050.16 mm。两组分别追迹。较晚的手册未列主镜中心孔，沿用接口直径 560 mm。
- 分别二分求次镜边缘限定的轴上通光直径 3.28319 和 3.28348 m，与 [Pilbratt 等（2010）](https://arxiv.org/pdf/1005.5331#page=2)的约 3.28 m 有效口径一致。实体主镜仍为 3.5 m。取 1′ 视场角、离轴 0.30 m 的入射点，按像高求得焦距均约 28.5 m。保留更多位是为了复算模型。
- 主镜为 12 块碳化硅扇瓣钎焊后加工成连续光学面，三对次镜支腿。低温舱剖面含三道蒸气冷却屏，按分段旋转体积分约 2367.21 L，对齐 2367 L 名义罐容。罐壁和屏间隙为示意，无法据此推断实际液氦余量。探测器、光路折转和线束位置仅表达仪器分工。
- [SPIRE](https://arxiv.org/pdf/1005.5123#page=3) 光度阵列按 250、350、500 μm 分为 139、88、43 个喇叭，光谱阵列 37 和 19 个。[PACS](https://arxiv.org/abs/1005.1487) 的光度阵列分别有 8 和 2 块子阵列。[HIFI](https://publications.lib.chalmers.se/records/fulltext/local_131353.pdf#page=2) 示意七个本振单元及相应窗口。
- [几何测试](../scripts/test-herschel-optics.mjs) 核对 270 个光度入口、支承关系和 6 圈共 216 条入射光线。其中 192 条畅通，12 条在主镜前受遮挡，12 条在第一次反射后被支腿挡住。抽样不按面积赋权，比例不能当作遮挡面积或效率。

## 文件与复算

在仓库根目录运行。第一条仅需 Python 3.10 以上标准库，离线核对已发布文件的 SHA-256、游程覆盖和每天区五个位置的原图与展宽值。其余三条检查网页数值、坐标、光路与网格。

```sh
python public/repro/submm_beams.py --light
node scripts/test-submm-beams.mjs
node scripts/test-planck-optics.mjs
node scripts/test-herschel-optics.mjs
```

完整复算依赖 NumPy、SciPy、Astropy、astropy-healpix、requests。以下命令会从 IRSA 获取约 22 MB 的原始文件和片段，再次执行会复用缓存。这里采用的版本为 Python 3.14、NumPy 2.5.5、SciPy 1.18.1、Astropy 8.0.3、astropy-healpix 2.0.1 和 requests 2.34.2。

```sh
python -m pip install numpy "scipy>=1.10" astropy astropy-healpix requests
python public/repro/submm_beams.py --check --cache submm-cache
python public/repro/planck_rimo.py --check --cache submm-cache
```

如需比较不同版本的输出，将第一项复算中的 `--check` 换为 `--out submm-rebuilt`，第二项换为 `--out rebuilt-rimo.json`。严检会逐字节比较二进制并检查全部元数据，数值库版本差异可能影响末位。

- 全天 FITS 长 603990720 字节。首 8640 字节为头，其后每条大端 12 字节，依次为强度 float32、命中数 int32 和方差 float32。编号 i 对应文件偏移 8640 + 12i。仅请求相关字节段，服务器须接受 HTTP Range。两份 JSON 的 spans 以左闭右开的字节区间和 SHA-256 记录分段，另有头摘要、完整 SPIRE 文件摘要和派生数据摘要。
- 本站二进制全为小端。先存 488² 个 int16，编码 q = round(asinh(I / scale) × divisor)，解码 I = scale × sinh(q / divisor)。天鹰座参数 (50, 5600)，北极星 (3, 7800)。包括边缘的量化均方根误差分别为 0.00872145 和 0.00031164 MJy/sr，最大绝对误差 0.381141 和 0.004677 MJy/sr。负亮度保留。
- 随后是 count 条 24 字节记录，按 Python struct `<IfffIf` 存 NESTED 号、x、y、强度、命中数和方差。末尾逐行用 `<BH` 存游程长度和该表零基下标，每行恰好展开 360 格。
- [独立坐标检验](../scripts/test-submm-beams.mjs) 拆解 NESTED 面号与交错位，计算银道方向并和 FK5 逆投影对照。2589 个格中心的最大差在两场分别为 0.00842″、0.00655″，包含坐标框架近似和 float32 舍入。这项测试只核对坐标实现，不表征仪器指向精度。
