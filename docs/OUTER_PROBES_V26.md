# 旅行者 1 号与伽利略号的结构、指向和任务时段

复核日期 2026-12-26。两型独立绘制，共 27 组装配。以米表示组件内尺寸，整体按每米 0.55 展示单位统一缩放，GLB 仍保留归一化声明。展示坐标 +Y 指向主通信天线的轴向。两个模型的扫描台都选定了便于看清仪器的静态方向。它们不复现某个时刻的惯性姿态、温度分布、伸杆挠曲或机构动力学。

## 旅行者 1 号

### 从接口出发量测磁强计的位置

[Ness 等的仪器论文第 5.1 节](https://pds.nasa.gov/data/vg1-j-pos-6-summ-s3coords-v1.1/vg_1501/document/mag/maginst.htm)明确把伸杆与航天器的连接处作为距离零点。设外测头的距离为 L，低场测头各在约 0.57 L 和 L 处。取 L = 13 m，得到内侧约 7.4 m，两处相隔约 5.6 m。另有一对高场测头装在近机体的支承架上，间距约 1 m。

| 资料 | 参照点与读数 | 采用方式 |
| --- | --- | --- |
| [NASA 入门教材](https://science.nasa.gov/learn/basics-of-space-flight/chapter11-1/) | 距机体约 6 m、13 m | 保留为公开概述，不锁定 6∶13 |
| [JPL 的伸杆结构报告，第 51 页及图 1–7](https://ntrs.nasa.gov/api/citations/19790013181/downloads/19790013181.pdf#page=62) | 距伸杆基部约 7 m、13 m | 交叉检查长度和三角形格架、收纳筒、电缆 |
| [仪器论文原版，第 14 页](https://pds-ppi.igpp.ucla.edu/data/VG1-J-MAG-4-SUMM-S3COORDS-48.0SEC-V1.1/DOCUMENT/INSTRUMENT_PAPER/MAGINST.PDF#page=14) | 从连接处到外测头为 13 m，内测头约在 57% 处 | 模型基准。两项本来都是近似量，乘积多出的小数位仅供测试复算 |

本版直接量 `mag-interface` 中心到两个测头的欧氏距离。用测头的 Z 坐标直接相除会混入接口离模型原点的偏移。低场仪用了两个测点，有助于估计航天器对磁场的干扰，仍需考虑零点、测头轴系和长杆扭转。

### 先分清通信、电场与粒子探测

- [JPL 通信设计报告第 3.4 节](https://descanso.jpl.nasa.gov/DPSummary/Descanso4--Voyager_new.pdf#page=30)给主反射面口径 3.66 m。[NASA 概览](https://science.nasa.gov/mission/voyager/frequently-asked-questions/)取约 3.7 m。沿轴由内向外为 X 波段馈源、选频副反射面、S 波段馈源、低增益天线。选频面反射 X 波段，透过 S 波段。模型不拟合馈源的场分布、焦比或增益。
- [PWS 仪器说明](https://pds.nasa.gov/data/vg1-j-spice-6-spk-v2.0/vg_1501/document/pws/pwsinst.htm)给两根导体各长约 10 m，直径约半英寸。展开后夹角 90°。[PRA 接收器](https://pds.nasa.gov/data/vg1-j-spice-6-spk-v2.0/vg_1501/catalog/prainst.cat)将它们作为一对单极天线接收。[PWS 目录](https://pds.nasa.gov/data/vg1-j-spice-6-spk-v2.0/vg_1501/catalog/pwsinst.cat)用约 7.07 m 的平衡偶极有效长度将电压差换算成电场。模型在全景中加粗长杆，V 形平面绕机体的具体定位仅示意。
- [PDS 任务说明](https://pds.nasa.gov/data/vg1-j-pos-6-summ-s3coords-v1.1/vg_1501/document/mission/mission.htm)与[通信报告图 1-2](https://descanso.jpl.nasa.gov/DPSummary/Descanso4--Voyager_new.pdf#page=18)将 LECP、CRS、PLS 固定在科学臂靠内处。端部双轴扫描台装窄角及广角相机、PPS、UVS 和 IRIS。[PLS 四个法拉第杯](https://pds.nasa.gov/data/vg1-j-spice-6-spk-v2.0/vg_1501/catalog/plsinst.cat)中三个大致朝向地球，另一个朝侧面。载荷的在轨工作状态应按观测日期查询。
- [VG1_V02.TF](https://naif.jpl.nasa.gov/pub/naif/VOYAGER/kernels/fk/vg1_v02.tf)以窄角相机代表扫描台方向。仪器指向沿各自 +Z 轴。将 `TKFRAME` 所给 3、1、2 轴角度按坐标变换的负号约定换为主动旋转，得 `Rz(−a) Rx(−b) Ry(−c) × (0,0,1)`。例如广角相机角度为 (0.275, −0.0247, 0.0315)°，相对窄角光轴约偏 0.040°。把所有仪器同时旋转不改变两两夹角，因而可以直接拿导出模型的轴向点积做检验。

### 十边形平台和伸臂

[PDS 平台档案](https://pds.nasa.gov/data/vg1-j-spice-6-spk-v2.0/vg_1501/catalog/insthost.cat)给十边形机身直径约 2 m、高约 0.60 m，+Y 和 −Y 分别穿过第 3、8 设备舱。模型展示坐标为机体 (+Y, −Z, −X)，用 NASA 概览的约 1.8 m 横向尺寸、约 3 m 科学臂、约 3.7 m 电源臂作外形约束。电源臂长度按包括三台串列电源的展开组件估算。臂根、托架、温控面和内部舱位边界作了简化。

[1977 年安装照片](https://science.nasa.gov/photojournal/voyager-installing-the-golden-record/)用于核对外侧盖板与设备舱的关系。模型只画支承面、[盘片](https://science.nasa.gov/mission/voyager/voyager-golden-record-overview/)和保护盖，未使用唱片音频、刻线或图案。导览只沿安装面法向移开保护盖，飞行中没有揭盖动作。

## 伽利略号

### 1993 年初至 1995 年 7 月的组合状态

采用[抵达新闻包印刷页 23](https://www.jpl.nasa.gov/news/press_kits/gllarpk.pdf#page=25)中反复启停驱动电机后的诊断结果。设计口径 4.8 m，18 根伞肋。工程师根据电机电流、太阳传感器遮挡和备件试验推断 9、10、11 号肋没有离开收拢状态，2 号肋的开度估计从 35.3° 变为约 43°。[异常分析印刷页 368–369](https://ntrs.nasa.gov/api/citations/19940028813/downloads/19940028813.pdf#page=10)给出推断过程和备件的不对称展开照片。地面试验影像只用作形态参照。

模型将开度作为根铰到肋尖的弦与收拢轴的夹角，固定上述四个约束。其余 14 根肋按圆周两个方向分别从卡住的肋平滑过渡到 2 号肋。参数 u 从 0 增至 1 时取 `43° × (1 − cos(πu)) / 2`。肋条本身微弯，先扣除弦相对局部曲线基准的夹角再旋转。模型的网线疏密、肋条曲率和绝对方位均示意，无法据此推算天线实际增益、根部应力或未记录的中间开度。

[JPL 通信报告第 2.4 节](https://descanso.jpl.nasa.gov/DPSummary/Descanso5--Galileo_new.pdf#page=22)给主天线、LGA-1 名义指向为机体 −Z。LGA-2 在伸臂工作位置朝另一侧。[PDS 轨道器档案](https://pds.nasa.gov/data/go-j-epd-2-redr-rts-scan-avg-v1.0/gomw_5001/catalog/insthost.cat)记载该臂后来收起。模型保留收回的机械示意，顶部 LGA-1 是木星阶段的主要对地通信通路。

### 沿科学臂与磁强计杆检查

本模型沿用 (+Y, −Z, −X) 的展示顺序，参考系固定在自旋段。[MAG 论文图 2、表 II](https://pds.nasa.gov/data/go-j-pos-6-moon-traj-jup-coords-v1.0/gomw_5001/document/mag/mag.pdf#page=7)中的机体 +Y 顺着长杆。以下距离均从自旋轴起算，位置沿半径递增。

| 距离 | 硬件与定义 |
| ---: | --- |
| 约 3 m | 科学臂与磁强计格架的连接区。靠内一段安装 EPD、DDS、HIC 和 PLS |
| 6.87 m | 内测头，传感器组件约长 16 cm、直径 8.1 cm |
| 约 10.6 m | PWS 电偶极安装处，尖端间距 6.6 m，折叠铰链各距尖端 1.8 m |
| 11.03 m | 外测头。两测头间距 4.16 m |

[PWS 仪器论文图 1–3](https://pds.nasa.gov/data/go-j-mag-3-rdr-magspheric-survey-v1.0/gomw_5001/document/pws/ssr/pws.pdf#page=4)将直偶极布置在垂直长杆、也垂直自旋轴的方向。两根搜索线圈却在高增益天线的馈源结构上，低频线圈平行电偶极，高频线圈垂直电偶极，两者均垂直自旋轴。模型放大了细杆直径并简化安装支架。

### 探测器挡住了什么

- [轨道器档案](https://pds.nasa.gov/data/go-j-epd-2-redr-rts-scan-avg-v1.0/gomw_5001/catalog/insthost.cat)确认自旋段装推进模块、两台电源、天线和场与粒子仪器。消旋段通过轴承连接，装大气探测器、[1.1 m 双馈源中继接收天线](https://pds-atmospheres.nmsu.edu/PDS/data/gp_0001/catalog/GPHOST.CAT)和遥感扫描台。[JPL 总图](https://www.jpl.nasa.gov/news/press_kits/gllarpk.pdf#page=35)示出 SSI、UVS、NIMS 和 PPR 共用扫描台。中继天线采用展开位置示意，未还原某日的跟踪角。
- [抵达新闻包第 5 页](https://www.jpl.nasa.gov/news/press_kits/gllarpk.pdf#page=7)采用地球接收时间，探测器释放一栏为 1995-07-12 23:07 PDT，即 7 月 13 日 06:07 UTC。换时区不会扣除光行时，不能用这个读数给器上分离动作定秒。此前探测器挡在 400 N 主喷口前方。[JPL 首次点火说明](https://www.jpl.nasa.gov/news/critical-galileo-engine-firing-scheduled/)明确说释放之前无法试点火。导览移开 `payload`，从下方沿轴看向喷口，旁边的接收天线仍在。其余部件的姿态没有推进到木星抵达时刻。
- [2003 年任务总结第 8、16 页](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/g/galileo-end_presskit.pdf#page=8)列进入探测器直径 1.27 m、高 0.91 m，顶部低增益天线至探测器底部为 5.3 m。[1995 年公报](https://www.jpl.nasa.gov/news/press_kits/gllarpk.pdf#page=8)另列探测器高 86 cm，轨道器高 6.15 m。本模型选前者给出的明确端点，未将两张表相加或平均。
- PDS 列出四只推进剂箱、两只氦瓶、两根悬臂各六台 10 N 推力器和一台 400 N 发动机。小推力器中四台可作主发动机功能备份。燃料和氧化剂的确切位置、喷口方向、内部阀路等没有完整安装图，不能把模型当成推进分配矩阵。

## 两种同位素电源

[NASA 的历史资料图 8](https://ntrs.nasa.gov/api/citations/20120000731/downloads/20120000731.pdf#page=10)和[技术综述第 38、42 页](https://ntrs.nasa.gov/api/citations/20160001769/downloads/20160001769.pdf#page=38)给出外径与散热翅数量。[旅行者的三台电源](https://science.nasa.gov/mission/voyager/spacecraft/)沿一根支臂首尾排列，电气上并联。伽利略两台分置两侧的支臂可作微调，图中取对称位置。模型只区分外部结构。

| 型号 | 台数 | 单台长度 | 散热翅外径 | 每台径向翅片 |
| --- | ---: | ---: | ---: | ---: |
| 旅行者 1 号 MHW | 3 | 0.5831 m | 0.3973 m | 6 |
| 伽利略号 GPHS | 2 | 1.14 m | 0.422 m | 8 |

## 回归

```sh
node scripts/test-outer-probes.mjs
node scripts/test-voyager-pws.mjs
node scripts/test-galileo-study.mjs
node scripts/test-model-view.mjs
```

第一项核对 27 组部件、10 个导览步骤、两套元数据和 GLB 的变换、顶点与索引。几何检查包括口面尺寸、电源翅片、仪器间夹角、四个伞肋约束和移开探测器前后的视线交点。后两型数据研究沿用独立的频谱和大气产品校核。无需网络或原始 PDF 即可执行这些检查。
