# 洞察号 · 一次火震与机械臂的两条记录

[火震波形](https://windscode.github.io/orbital-research/#/research?view=insight)　·　[着陆区](https://windscode.github.io/orbital-research/#/research?view=insight&panel=site)　·　[原计数](https://windscode.github.io/orbital-research/#/resources?task=mars-seis)　·　[地震仪与罩体](https://windscode.github.io/orbital-research/#/vehicles?model=insight&part=seis)

## 同一份记录中的三个方向

地震仪并不沿上、北、东三个方向直接采样。本站取 [InSight Mars SEIS Data Service](https://doi.org/10.18715/SEIS.INSIGHT.XB_2016) 的 XB.ELYSE.02.BHU、BHV、BHW，把各轴计数换成带限地表速度，求三个方向余弦组成矩阵的逆。原计数、带限速度和事件目录关联的 BHZ 手工拾取三者分开。使用 [InSight Marsquake Service](https://doi.org/10.12686/a21) 的归档 QuakeML，首选震源解的 P 拾取为 2019-05-23 02:22:59.069095 UTC，S 拾取为 02:25:53.764513，拾取不确定度分别为 ±1 s 和 ±2 s。保留目录的微秒字段以避免不同实现选到不同的窗口端点。

- 2019 年 5 月 23 日 02:21 至 02:29 UTC 的 [原件及下载条件](../public/data/mars-seis/) 包含 195 条 512 字节的 miniSEED 2 记录。三通道各有 9,600 个 20 Hz 样本。按每条记录的时间戳线性插值，共同时间网格为起点后 0.05 至 479.95 s，共 9,599 点。
- 用整段去线性趋势。两端各乘 24 s 余弦渐变，后补零做 16,384 点 FFT。按 [StationXML](https://docs.fdsn.org/projects/stationxml/en/latest/reference.html) 读取 5 极、4 零的模拟级、标量数字级及 500 → 100 → 20 Hz 的两级对称 241 点滤波器。采用中心对齐的复数响应，校正后得到 nm/s。简化模式只除以元数据 0.1 Hz 的灵敏度。直流、Nyquist 及过渡带外置零。设备历元、单位、级数、抽取、对称性或数据连续性不符时停止。
- 低频四拐点为 0.11、0.167、0.50、0.62 Hz，高频为 0.20、0.30、1.00、1.20 Hz。中间两点参考 [Clinton 等图 8](https://jupiter.ethz.ch/~akhan/amir/Publications_files/Clinton_etal20.pdf#page=12) 和 [Zenhäusern 等图 S4](https://arxiv.org/pdf/2204.12959#page=32)。两文对 P 波后瞬变的时间表述约为 25 s 和 20 s。本文保留该瞬变。前者图 8 使用 V3 到时，后者采用时频极化分析。本站另选窗函数、拾取和主成分方法，目的在于比较处理条件的影响。
- 对左闭右开窗口的 N、E 分量分别去均值。较大特征值的方向从北顺时针量起，方位取模 180°。方差占比为该特征值除以协方差矩阵的迹。圆对称或零方差时无可辨主轴。水平投影会丢失竖直相位，主轴有 180° 歧义，不能独立确定震源反方位。带通与去响应可能在到时前引入早到振荡。

| 起点和时长 | 0.30–1.00 Hz | 0.167–0.50 Hz |
| --- | ---: | ---: |
| P 前 60 s，15 s | 171.356° | 63.661° |
| P 起，15 s | 88.534° | 105.942° |
| P 起，30 s | 93.227° | 132.793° |
| P 后 20 s，15 s | 62.902° | 129.573° |
| S 起，15 s | 166.737° | 170.964° |

表中为四级响应结果，角度小数仅供程序对读。改成简化灵敏度后，P 起 15 s 的两角为 88.524° 和 105.149°。切换校正前后保持通带和时窗不变，能与带宽、窗口本身的影响分开。波形 CSV 逐点写入 UTC、相对于拾取的秒数、六个速度分量和处理条件。

## 可独立复算的部分

在仓库根目录运行。单独使用公开下载的压缩包时，解压至同一文件夹，把 `--data` 指向含 reference.json 的目录。最后一个命令需检出源码并安装 Node 依赖。

```sh
python -m pip install obspy==1.5.2 numpy
python public/repro/insight_motion.py --data public/data/mars-seis --output response.json --all velocities.bin
node scripts/test-insight-motion.mjs --all velocities.bin
```

[浏览器计算](../src/insight/signal.ts)和 [ObsPy / NumPy 计算](../public/repro/insight_motion.py)分别解码每条记录、计算频域响应、坐标变换和协方差。实测 4 组处理 × 6 个速度分量 × 9,599 样本，230,376 个值的最大绝对差为 5.03 × 10⁻¹³ nm/s 以内。本结果约束相同假设下的程序差异，不能量化仪器计量误差。常规离线测试验证源文件摘要、24 组时窗、6 个频点的复响应以及 240 个分量样本，见[核对表](../public/data/insight/response-reference.json)。

## 同一时刻的机械臂

1. 原始位置取自 [Golombek 等表 2](https://doi.org/10.1029/2020EA001248)，21 个位置分别写在着陆器 SM、机械臂 IDA 和当地 Site 三组坐标中。SM 减去肩部原点 (−0.775084, −0.283362, 0.956056) m 后反转前两轴得到 IDA。按 Z、Y、X 角 180.495°、−2.684°、−2.934° 的主动旋转矩阵连乘，输出北、东、下。最大分量回算差 0.1031 mm 以内，远小于约 1 cm 的测量精度，仅用于查错。地震仪与防风罩地面参考点的水平间距约 6.5 cm，HP³ 的原始部署点与地震仪相隔约 1.21 m。
2. [NASA/JPL NAIF](https://naif.jpl.nasa.gov/pub/naif/INSIGHT/kernels/) 的六个产品及校验摘要见 [arm.json](../public/data/insight/arm.json)。编码器姿态核中，P 波拾取夹在五月十九日 12:42:10 和五月二十六日 18:13:38 UTC 两条记录之间，间隔约 624,688 s。五对四元数按航天器钟计数取短弧插值。机械臂的平移从结构 SPK 逐段读取。部署相机参考点的位置经腕端工具系传递，姿态却相对肘系定义。吊索只定位固定端。
3. 网页从四元数和结构偏置重算八个姿态。七组时刻按 SCLK 比例 0、0.1、0.25、0.5、0.75、0.9、1 确定，另加 P 波到时。前七组共 70 个原点与 SPICE 的几何位置最大差小于 10⁻¹¹ m。腕部两端点差约 0.09843 mm，不能说明火震期间没有运动。着陆器模型取 P 时刻插值，甲板轮廓、太阳翼、支架及罩体是示意重建。
4. 热辐射计 IK v04 的两组视场各有 18 条边界。近场标称轴相对甲板和当地水平面的俯角分别是 55.01°、51.44°，远场为 24.99°、21.45°。图中按单位向量的北东分量正投影，缺少光心和角响应实测，不能当作地面覆盖图。

```sh
python -m pip install numpy spiceypy
python public/repro/insight_arm.py --cache kernels --event public/data/mars-seis/s0173a.quakeml.xml --output insight
node scripts/test-insight-geometry.mjs
node scripts/test-ultraflex.mjs
```

[重建脚本](../public/repro/insight_arm.py)会核对本地核文件或下载公开产品。复验时先与仓库的 arm.json 比对。节点测试另行检查内插、端点、21 个测点、导出列、装配关系和视场。同一对 CK 记录同时约束两份实现，数值一致不能补上缺失的观测。
