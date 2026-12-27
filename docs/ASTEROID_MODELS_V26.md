# 黎明号与 OSIRIS-REx 的几何核查

2026-12-26 核查。模型采用公开尺寸、安装示意、结构点和分期标定。两型各保留七个可选部件组。测量取每个顶点完整变换后的投影，避免旋转件的包围盒放大结果。GLB 保留网站展示单位和 `physicalScaleKnown: false`，不宜直接拿到 CAD 里量制造尺寸。

## 复查入口

两个 Python 程序均可脱离网站运行，依赖 Python 3.10 以上、NumPy、SpiceyPy。首次联网从 JPL NAIF 和 PSI 读取任务核、14 个原图压缩包，约 330 MB。只缓存需要的文件。核、FITS 与 XML 分别按 SHA-256 核对。若有文件替换，程序会报错，无须忽略摘要继续运行。

```sh
python public/repro/asteroid_frames.py --cache test-results/v26/asteroids --output test-results/v26/asteroids/frames.json
python public/repro/osiris_tag.py --cache test-results/v26/asteroids --check public/data/osiris/tag.json
node scripts/test-asteroid-models.mjs
node scripts/test-science-fleet.mjs
```

比较首条命令的结果与 [坐标基准](../research/asteroid-frames-v26.json)。缓存齐备后两条 Python 命令均支持 `--offline`。重建网页数据可将第二条的 `--check` 换成 `--output`，建议先写到临时文件。常规回归只需 Node.js，直接核验归档值、GLB 层级和相对几何。[网页时间轴](../public/data/osiris/tag.json)记录来源、插值样本和误差，不随默认平展模型加载。

## 坐标通则

两型的星体 +X 沿主天线标称轴，+Y 沿一侧翼展，+Z 沿科学甲板法线。显示坐标采用 `(Ysc, Xsc, −Zsc)`，行列式为 +1。正投影从显示 +Y 看，翼展沿显示 X。Dawn 用 0.4 展示单位/米，OSIRIS-REx 用 0.7。转换后整机根节点另作居中平移，不能把根节点中心当作质心。

## Dawn，谷神星时期

- [结构核说明](https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/spk/dawn_struct_v1.bsp.lbl)给出安装点和翼板角点。原点在发射器接口，两个驱动轴参考点为 (0, ±0.6350, 1.0833) m。每侧翼板从轴外 0.9296 m 延至 9.2329 m，横向半宽 1.1836 m。由此得到整机跨度 19.7358 m、单翼 8.3033 × 2.3672 m。网站以 [NASA 的 19.7 m 整机值](https://science.nasa.gov/mission/dawn/technology/spacecraft/)对齐同尺图，各侧支架缩短 0.0179 m，保留五块板的总长与角点宽度。JPL 电信报告图 1-4 标注的宽度另为 2.1 m，此处采用可直接读取的角点定义。光伏网纹为示意。
- [电信报告图 1-11](https://descanso.jpl.nasa.gov/DPSummary/090924dawn-FinalCorrex--update5G.pdf#page=33)给出中央筒、前部肼箱和后部氙箱的分布。肼箱直径 48 cm，氙箱外形与支撑环依图估计。中央筒留有展示开口，供读者观察剖面。机身各面与仪器外伸量参照[飞行系统布局](https://science.nasa.gov/wp-content/uploads/2023/09/Dawn_overview.pdf#page=5)，没有从翼尖间距反推主机长度。
- [JPL 图 2-3](https://descanso.jpl.nasa.gov/DPSummary/090924dawn-FinalCorrex--update5G.pdf#page=42)给出主反射面口径 1.524 m、焦距 0.4699 m。剖面取旋转抛物线，轴向深度为 r²/(4f)。结构核把天线最外端估在 (1.2497, 0, 1.5545) m，并明示约厘米级的估计。模型把馈源端近似落在该点，未把该结构点当成反射面顶点。
- [坐标核 v16](https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/fk/dawn_v16.tf)给出 FT1、FT2、FT3 的 +Z 轴，分别是 (−sin48°, 0, −cos48°)、(+sin48°, 0, −cos48°)、(0, 0, −1)。[地面试验图 1–4](https://ntrs.nasa.gov/api/citations/20090038672/downloads/20090038672.pdf#page=5)显示六杆支架。图中 30 cm 栅极可同时观察，任务中一次使用一台。未还原飞行时支架偏转，栅极纹理不表示真实孔列。
- 相机 FC1 按坐标核，FC2 按[分期校准 CK v3](https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/ck/dawn_fc_v3.bc)。选 2017-10-10 UTC 落入谷神星标定区间，与 2012 年灶神星时期交叉比较。两台同时开盖仅供观察。[FC1 校准影像集](https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=DAWN-A-FC1-3-RDR-CERES-IMAGES-V1.0)说明备用机也参与了扩展任务科学成像。相机各有八位滤镜轮，CCD 有效宽按 1024 × 14 μm 表示。
- [JPL 图 1-13 至 1-16](https://descanso.jpl.nasa.gov/DPSummary/090924dawn-FinalCorrex--update5G.pdf#page=36)指明双相机的遮光筒和散热板、VIR 的共用孔径以及 GRaND 的封闭探测结构。GRaND 采用 18.0 × 25.7 cm 底面、7.6 × 7.6 × 5.08 cm 锗酸铋闪烁体与 4 × 4 碲锌镉阵列，内部间距仅供识别。

## OSIRIS-REx，贝努采样

[任务坐标核 v14](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/fk/orx_v14.tf)定义了太阳翼、机械臂与相机的各自参考系。[结构 SPK v04](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/spk/orx_struct_v04.bsp)中，−64000 是仪器甲板中心的结构参考点 SMRF，星体质心编号为 −64。结构原点相对质心为 (−0.011905, −0.001935, 1.002930) m，不能混用这两个编号。

| 结构点 | 相对 SMRF 坐标，m | 用途 |
| --- | --- | --- |
| PolyCam | −0.584，0.838，0.130 | 窄视场相机 |
| MapCam | −0.476，1.092，0.185 | 测色相机 |
| SamCam | 0，0.520，0.097 | 视轴偏向 −Y，记录取样头 |
| HGA | 1.431，0，−0.343 | 2 m 主天线 |

任务核没有逐一指定仪器结构点对应的光学节点。模型以这些点放置组件，使用 CK 或 FK 旋转对应的 +Z 视轴。相机的精确像元落点需另外查阅定标文件。机身、主天线和内部系统参考[任务论文图 9](https://science.gsfc.nasa.gov/sed/content/uploadFiles/publication_files/Lauretta_2017_SSR_OSIRIS-REx-Mission.pdf#page=12)与[甲板标注图](https://www.nasa.gov/wp-content/uploads/2016/06/osiris-rex_press_kit_0.pdf#page=12)，未补造完整推力器管路。

### 四根太阳翼转轴

先取基座相对星体的旋转 B，再绕局部 Y 旋转内轴角 α、绕局部 X 旋转外轴角 β。+Y 翼再绕局部 Y 旋转 180°，−Y 翼无需这一步。由翼板到星体的变换为 B · Ry(α) · Rx(β) · F，最后用 +Z 判定电池面法向。角点装在翼板内缘下端，距离和支架依图估计。将角轴安在翼板中点会错误地改变避碰形态。

[返回资料包第 13 页](https://science.nasa.gov/wp-content/uploads/2023/09/osirisrexpresskit-2023.pdf#page=13)给出平展跨度 6.2 m、两翼合计面积 8.5 m²。默认平展取 (90°, 0°)。2020-10-20 21:49:48.852 UTC 的两翼分别约为 (0.171°, 134.742°) 和 (0.218°, 134.690°)。这些是两根局部轴的角度，不能把 134.7° 当作翼面相对甲板的夹角。四小时中约在 21:14–21:25 转入 Y 形，21:53–22:05 转出。14 幅影像都位于 Y 形保持段。

### 取样头和返回舱

- [TAGSAM 机构论文](https://link.springer.com/article/10.1007/s11214-018-0521-6)与坐标核给出关节定义。收拢、直伸、采样三幅标称图的肩/肘/腕角依次为 (0,0,0)、(90,180,90)、(225,225,90) 度。取上臂 −Xsh、前臂 +Yel、工具 +Zt，采样时上臂沿 (+√½, 0, +√½)，前臂沿 +Z。两段按总长 3.35 m 等分。肩部位置、腕颈安装长度和内部软管为推定。使用的 PDS 元核没有提供肩、肘、腕逐时轨迹，模型不插值虚构部署过程，也不模拟真实腕部被动偏转、压缩或入土。
- [工程图和剖面](https://ntrs.nasa.gov/api/citations/20220006342/downloads/Dworkin.assessing.STI.pdf#page=7)给出底板 32 cm、开口 21 cm、收集器约高 7 cm、24 个接触垫和前臂三瓶氮气。[任务概览](https://www.osiris-rex.lpl.arizona.edu/objectives/spacecraft/)另列采样头宽 30.5 cm。模型明确使用底板轮廓。白色防热面朝甲板外侧，棕色背罩在内侧，舱径 0.81 m、高 0.50 m。采样时返回舱在位，样品座留空。
- [第 69 幅原图与标签](https://sbib.psi.edu/data/PDS-Bennu/TAG/Sample_Acquisition-SamCam/frame/fits-iof/20201020T214948S882_sam_iofL2pan5.tar.gz)的 `DATE_OBS` 和 XML 起始时间均为 21:49:48.852 UTC，几何参考时刻为 21:49:48.858 UTC。不能依据文件名中的 .882 代替实际起始时刻。14 幅均核对标识、标签、FITS、名义曝光 12.285275 ms 以及几何参考时刻。标签的 `Quaternion_Plus_To_From` 在此按被动变换解释，传入 SPICE q2m 后取转置，分别与 J2000 到星体和 SamCam 的 CK 变换核对。

### 轨迹、地形和不连续性

1. 按 [PDS 2020 元核第六版](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/mk/orx_noola_2020_v06.tm)的优先级，选用 OD294 下降段和接触后重建段、Bennu v17 PCK 及重建星体与翼轴 CK。读取 `spkezr("-64", et, "IAU_BENNU", "NONE", "2101955")`。位置为质心相对贝努中心，速度在贝努旋转系内，径向速度取位置与速度的点积再除以中心距。负号表示向心。
2. 接触后的[轨迹文件说明](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/spk/orx_201020_201109_201020_od294_v1.bsp)要求它优先于 OD297，指出各团队固连系定义可能引起 10–20 cm 东西偏差。OD294 当初拟合用 Bennu v16 PCK，本次读取遵循 v06 元核的 v17。在 21:49:49.421 UTC，用同一惯性状态分别转换，两个 PCK 的固连位置相差约 9 mm。该差异和 OD294 前后解的拼接偏差来源不同。
3. 后段覆盖从 21:49:49.420996 UTC 起。该时刻两段解的位置向量相差 0.33046 m，中心距相差约 −0.08891 m。保留切换前后相邻的两个整毫秒，中间不插值。这一差异不能解释为真实位移，切勿跨过接缝差分计算速度或冲量。
4. 沿质心到贝努中心的射线求三角网格交点。优先使用[夜莺区 0.05 m 局部 DSK](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/dsk/bennu_l_00050mm_alt_dtm_5595n04217_v021.xml)，无覆盖时回到[全球 0.88 m DSK](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/orex/orex_spice/spice_kernels/dsk/bennu_g_00880mm_alt_obj_0000n00000_v021a.xml)。两个网格分开查询。中心距减交点半径是质心径向高度，不能代替最短距离、采样头净空或入土深度。网格间距也不能当作垂直精度。第 69 幅曝光起始的中心距约 224.41 m、局部径向高度约 4.62 m、固连速度约 0.1005 m/s。
5. 时间轴覆盖 20:00 至次日 00:00 UTC。全段每秒核算，21:49–21:51 每 0.25 s 核算，另加入影像和接缝时刻。将 14,790 个参考点压缩为 2,443 点，保留全段每 20 s 边界、原图时刻、局部有无覆盖的边界与接缝。位置、速度、半径和角度用线性插值，星体四元数用最短弧球面插值。稠密参考网格点上的最大插值偏差分别约为 0.0183 m、0.00023 m/s、全球半径 0.060 m、局部半径 0.015 m、翼轴角 0.090° 和星体转角 0.020°。这些值只衡量压缩相对稠密采样的损失。没有评估真实导航误差上限，采样点之间也无法保证同一界限。

### 代码调用

```ts
import { applyOsirisPose, osirisAnchors, osirisPoseAt, type OsirisTimeline } from './osirisPose'

const response = await fetch('/data/osiris/tag.json')
if (!response.ok) throw new Error('采样记录加载失败')
const timeline: OsirisTimeline = await response.json()
const pose = osirisPoseAt(timeline, timeline.frames[5].utcMs)
applyOsirisPose(model.root, pose)
const shoulderWorld = model.root.localToWorld(osirisAnchors().shoulder)
```

[姿态接口](../src/osirisPose.ts)在越界时返回空值。传入空值可还原平展。默认只移动四个翼轴，`osirisToBennu(pose)` 额外提供显示系到贝努固连系的旋转。下载版 GLB 的关节名与网页一致。若需要将位置和旋转一起施加到场景，需先统一米制比例，并以 `osirisAnchors().com` 为质心参考点扣除居中偏移。

## 已验证与局限

2026-12-26 使用新缓存从公开源重建静态坐标和四小时记录。静态坐标逐字节一致。脚本核验 14 幅 FITS、14 份 XML 与两组四元数，并逐个比较压缩节点。几何回归核验 747 个网格、两翼跨度、三台离子发动机轴、四根翼轴与图像时间。对所有保留时刻，翼板、背板、线束的顶点与非翼部件在展示 X 方向留有约 30 mm 以上分离量，排除设计上需要接触的铰接件。这项检查只排查模型明显穿插，未验证实物机械净空。
