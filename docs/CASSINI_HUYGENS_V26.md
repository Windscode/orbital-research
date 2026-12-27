# 卡西尼号与惠更斯号装配复核

复核日期为 2026 年 12 月 26 日。型号页默认显示两器分离前、磁强计伸杆与电场天线伸出的组合。惠更斯号于 [2004 年 12 月 25 日脱离](https://www.esa.int/articles/about-us/directorates/science/cassini-huygens/huygens-begins-its-final-journey-into-the-unknown)，后续论文中的土卫六下降与土星环出掩观测均需分开看。模型采用每米 0.55 个显示单位，单独的下降器每米 1.4 个显示单位。两份 GLB 含部件标识和复核说明，直接量取文件中的坐标差需先换算比例。

## 轨道器

[设计布局](https://science.nasa.gov/wp-content/uploads/2023/09/eisss3.pdf#page=43)和[机体坐标定义](https://naif.jpl.nasa.gov/pub/naif/CASSINI/kernels/fk/cas_v43.tf)给出两组相对方向。模型把机体向量 (x,y,z) 映为 (−x,−z,−y)，保持右手性。高增益天线朝机体 −Z，磁强计指向 +Y，遥感平台在 +X，ISS 名义光轴沿 −Y。惠更斯号在 −X 侧，背罩靠母船，前盾向外。上设备舱围成十二个分舱，中段贮箱串列，下部安装冗余发动机与三台电源。

| 核对项目 | 依据与可重复的检查 |
|---|---|
| 大反射面与低增益天线 | [JPL 通信系统图](https://descanso.jpl.nasa.gov/DPSummary/Descanso3--Cassini.pdf#page=20)给出 4 m 主反射面，LGA1 安装在副反射器上方，LGA2 在下设备舱的短杆。五个小馈源属于 [Ku 波段雷达](https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/radio-detection-and-ranging/radar-technical-write-up/)。[环掩星复算](CASSINI_RSS_V26.md)另取飞行时的姿态、轨道及各波段中心线。 |
| 磁测头 | 从收纳筒口至磁通门传感器安装环约 5.5 m，至氦磁强计中心约 11 m。测头沿同一直线，杆的三角截面与缆线用于辨认展开方式。[NASA 的传感器说明](https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/magnetometer/mag-technical-write-up/)区分两种测量原理。 |
| 电场天线 | [NASA 的 RPWS 说明](https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/radio-and-plasma-wave-science/rpws-tech/)及坐标核给出三支 10 m 杆。另有 1 m 杆和直径 5 cm 的朗缪尔探针球。机械杆方向与极化分析中的等效电轴有差异，见下表。 |
| 推进 | [任务手册](https://ntrs.nasa.gov/api/citations/20040052869/downloads/20040052869.pdf#page=101)给出串列 MMH、四氧化二氮贮箱和外置气瓶。[主发动机总成](https://ntrs.nasa.gov/api/citations/19960025609/downloads/19960025609.pdf#page=2)有两套万向支承，445 N 级主、备发动机不叠加推力。[姿控照片](https://science.nasa.gov/wp-content/uploads/2023/09/20060328_CHARM_Webster.pdf#page=8)显示四组各四个小喷口。 |

载入 cas_v43.tf，调用 `pxform("CASSINI_RPWS_" + name, "CASSINI_SC_COORD", 0)[:,2]` 可得到各电轴的单位向量。这几个相对机体的定轴坐标系不随历元变化。机械方向取两根等长杆组成 120° 开角，所在平面相对 XY 倾斜 37°，第三根取平面法线。下表的向量均在机体系，夹角用归一化点积取反余弦。

| 轴名 | 机械方向 | 电轴 | 两者夹角 |
|---|---|---|---:|
| EXPLUS | (+0.866025, +0.399318, −0.300908) | (+0.907940, +0.277585, −0.313992) | 7.420° |
| EXMINUS | (−0.866025, +0.399318, −0.300908) | (−0.914324, +0.265636, −0.305695) | 8.155° |
| EZPLUS | (0, +0.601815, +0.798636) | (−0.005125, +0.489356, +0.872069) | 7.707° |

[窄角相机](https://planetarydata.jpl.nasa.gov/img/data/cassini/pds4/bundles/cassini_iss_cruise/document/iss-na-camera-description.pdf)包络长 0.95 m，[广角相机](https://planetarydata.jpl.nasa.gov/img/data/cassini/pds4/bundles/cassini_iss_cruise/document/iss-wa-camera-description.pdf)长 0.55 m。两段长度包含后部机箱。窄角相机采用反射光路，透明滤片组合下焦距 2,002.70 mm，不能用焦距直接画镜筒。每机两只滤光轮，窄角每轮 12 位，广角每轮 9 位。复核测试要求每轮恰有一个位置与光路同轴，未指定观测选片及色序。读取 [VICAR 数据说明](https://pds-rings.seti.org/cassini/iss/COISS_0011_DOCUMENT/report/iss/navcontent/appd/699-414.htm)时两项分别为 FILTER1_NAME 和 FILTER2_NAME，[PDS 归档说明](https://pds-rings.seti.org/cassini/iss/COISS_0011_DOCUMENT/archsis.pdf#page=31)则把两项放在 FILTER_NAME 的双值数组里。

## 进入组件与下降舱

[NASA 图 B-1](https://ntrs.nasa.gov/api/citations/20090022173/downloads/20090022173.pdf#page=37)列出前盾外径 2.7 m，高度 0.62 m，总高 0.985 m。以尖端为原点，r 为径向距离，轴向向后为正。取头部半径 R = 1.25 m、半锥角 α = 59.8°、肩部半径 ρ = 0.05 m。球面与锥面相切于 r = R cos α，轴高 R(1 − sin α)。直线的斜率为 cot α。肩部圆心半径为 1.35 − ρ，圆心轴高为

```
R (1 − sin α) + ((1.35 − ρ) + ρ cos α − R cos α) cot α + ρ sin α
```

计算得 0.618171 m。独立模型和侧挂模型采用同一组采样点，通过旋转与缩放改变安装位置。背罩、支架和折皱按照片作示意。母船拆解可检查三处弹簧与导向站。[ESA 结构文献](https://archives.esac.esa.int/psa/ftp/CASSINI-HUYGENS/HUYGENS_HK/HP-SSA-HK-2-3-V1.0/DOCUMENT/PUBLICATIONS/JONES1997.PDF#page=8)第 8 至 9 页说明分离机构、0.17 m² 热控片、73 mm 实验平台、25 mm 上平台和 36 片导流叶片。[平台照片](https://www.esa.int/ESA_Multimedia/Images/1998/01/Huygens_main_experiment_platform)可辨认五组电池。导览先移开背罩再移开前盾，未模拟气动力、热流、姿态摆动和伞绳张力。

[坐标核](https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/fk/HUYGENS_V02.TF)中的舱轴 +X 朝上，模型把 (x,y,z) 映为 (−y,x,z)。由此俯角 δ 对应模型光轴 (0,−sin δ,cos δ)。SLI、MRI、HRI 三路分别取 [仪器核](https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/ik/HUYGENS_DISR_V02.TI)的 19.5°、59°、76°。[两次曝光的飞行数表](HUYGENS_DISR_V26.md)另列飞行件中心像素标定及地平线假设。窗口间距、直径与罩壳不用于像素定位。

## 回归

运行 `node scripts/test-cassini-huygens.mjs`，核实两份 GLB、21 个分组、导览可见性、尺度和几何。轴向射线只排查其他部件对中心线的遮挡，未覆盖完整视锥、真实喷流或电磁散射。环掩星和下降成像分别运行 `node scripts/test-cassini-geometry.mjs`、`node scripts/test-huygens-disr.mjs`。
