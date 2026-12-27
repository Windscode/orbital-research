# 帕克太阳探测器的遮阳、供电与探测

核对日期为 2026 年 12 月 27 日。馆内模型编号为 `parker-solar-probe`。默认打开近太阳构型。两种姿态只改变太阳翼根部的转角，便于在同一视角下比较遮挡。

## 怎样对照

在站点根地址后加上表中片段。桌面可点构型按钮，窄屏用“切换飞行构型”下拉菜单。正常外观下，只有两种构型共有且两边取景都合适的双翼与翼尖会连续跟随。手动分解、隔离或隐藏后切换构型，回到整船观察。

| 想核对的部位 | 链接片段 |
| --- | --- |
| 近太阳翼尖 | `#/vehicles?model=parker-solar-probe&part=solar&spot=secondary` |
| 巡航时的同一块板 | `#/vehicles?model=parker-solar-probe&part=solar&spot=secondary&assembly=cruise` |
| V1 的钼杆与隔热罩 | `#/vehicles?model=parker-solar-probe&part=instruments&spot=v1-root` |
| 太阳风杯入口 | `#/vehicles?model=parker-solar-probe&part=spc&spot=cup-mouth` |
| 栅网、限束孔、收集板 | `#/vehicles?model=parker-solar-probe&part=spc-grids` |
| 尾杆端三轴搜索线圈 | `#/vehicles?model=parker-solar-probe&part=boom&spot=scm` |

## 以哪一面、哪两个点量尺

模型中 1 单位为 1 米。显示坐标 (X, Y, Z) 对应飞行器 (+Y, +Z, +X)，构成右手系。热盾朝显示 +Y，双翼沿 ±X 展开，近日点迎飞侧为 +Z。方向定义来自 [SWEAP 用户手册 §1.6.2](https://sweap.cfa.harvard.edu/sweap_data_user_guide.pdf#page=7)。以下局部坐标已扣除全模型居中平移，不能直接把 GLB 场景原点当作质心。

[NASA 的热防护说明](https://www.nasa.gov/missions/parker-solar-probe/traveling-to-the-sun-why-wont-parker-solar-probe-melt/)给出约 2.4 m、4.5 英寸，后者约合 115 mm。模型取日面 Y = 1.470 m，背面 Y = 1.355 m。白色涂层、侧壁和背面共用这一厚度，不额外叠加未经测量的材料层。盾背与结构之间的六处接触点来自 [NASA 安装记录](https://www.nasa.gov/centers-and-facilities/goddard/cutting-edge-heat-shield-installed-on-nasas-parker-solar-probe/)。桁架包覆与隔热件形状只作示意。

轮廓依据馆内的 [NASA 三维原件](https://github.com/nasa/NASA-3D-Resources/tree/11ebb4ee043715aefbba6aeec8a61746fad67fa7/3D%20Models/Parker%20Solar%20Probe) 独立测量。文件在 `public/data/nasa-models/parker-solar-probe.glb`。原件坐标映射为 (x, −z, y)。测试通过本地 Three.js 的 Draco 解码器读出 `Instruments` 网格，取最靠近日面一层的 16 个三角形，共得 4.47803 m²。原件只提供轮廓与站位参考，网页上的交互模型独立构建。

[太阳辐射压导航模型，Jones 等图 4 和表 1](https://drewryanjones.com/assets/conf_paper_2016_no2.pdf#page=5) 采用 4.474 m² 光学板面积。两值相差约 0.09%。把原件轮廓镜像、取整后等比调整到论文面积，得到平边间距约 2.251 m，另一方向长约 2.327 m。等面积圆直径为 2√(4.474/π) ≈ 2.387 m。约 2.4 m 仅是公称量级，不能拿它代替每个方位的投影边界。

## 为什么收翼后翼尖还能受光

[SPASE 观测台参数](https://spase-metadata.org/SMWG/Observatory/ParkerSolarProbe.html)给出每翼约 1.12 × 0.69 m。导航论文每侧分为 0.601 m² 主翼与 0.175 m² 小翼，模型统一宽 0.69 m，对应长度约 0.8710 与 0.2536 m。两板相对前折 7.4°。在大于 0.7 AU 的巡航对照中根部取 0°，同时固定绕翼长轴的自由度。近太阳根部取 82°，小翼因此取 74.6°。82° 是由遮挡条件选出的代表角，未从飞行遥测反演。

按[论文第 6 页式 6](https://drewryanjones.com/assets/conf_paper_2016_no2.pdf#page=6)的距离项，根部到同侧平边横向差为 0.534 m，沿背日轴相距 1.48783 m。Y 轴是太阳方向，因此根铰链在 X = ±(1.125324 − 0.534) m，Y = −0.01783 m。Z = −0.062 m、从铰链到主翼内缘 0.535 m 均据原件近似。滤去电池片的显示厚度后，取钛板前表面宽度中线端点。下式独立从射线和平面交点写出，避免把翼板转角当作太阳视半径。

设日心距离为 9.86 个太阳半径，太阳视半径约 5.821°，其正切 t = 1 / √(9.86² − 1)。从板上点 (x,y,z) 看，日面投到白色热盾所在平面上的半径为 r = (1.47 − y)t。若视盘跨越的是平直侧边，令 u = (1.125324 − |x|) / r。

- u ≥ 1 时完全遮挡。u ≤ −1 时整个太阳可见。
- 其余情形下，可见投影面积分数为 [arccos(u) − u√(1 − u²)] / π。
- 对接近削角的其他测点，须用实际多边形重新求交。不能把平边公式延用到全翼。

| 截面中线测点 | 距遮尽边界的余量 | 可见投影日面 |
| --- | --- | --- |
| 主翼外端 | +44.70 mm | 遮尽 |
| 小翼外端 | −47.58 mm | 平边解析解 3.386%，三角网格射线检查 3.330% |

余量为 1.125324 − |x| − r。小翼外端 |x| ≈ 0.854355 m，y ≈ −1.654678 m。独立检查在斜率圆盘中枚举 i²+j² ≤ 64² 的整数点，得到 12,853 条方向为 (it/64, 1, jt/64) 的射线，向组成热盾的全部几何面求交。两值相差约 0.056 个百分点，主要受离散采样和边缘轮廓影响。

这是单点、投影圆盘、固定姿态下的几何比例。相对板面的入射余弦、全翼不同位置、日面亮度分布、温度与串并联关系都会影响电流。直接把此数乘以整翼功率没有物理依据。[APL 工程师对水冷翼的说明](https://spectrum.ieee.org/how-the-parker-solar-probe-survives-close-encounters-with-the-sun)解释了翼端前折和部分受光的取舍。

## 仪器与工程取舍

- **电场与磁场。** [Bale 等图 6、7、10、11](https://pmc.ncbi.nlm.nih.gov/articles/PMC5942226/)给出 2 m 长、1/8 英寸直径的电鞭、0.30 m 钼杆，以及从尾板量起 1.90、2.72、3.08、3.50 m 的四个仪器位置。每支电鞭的折形罩覆盖根部 8 cm 和钼杆，V5 的两根短管电气相连。三轴搜索线圈各长 104 mm。按 [Pusack 等图 1](https://doi.org/10.3847/PSJ/ac0bb9) 和 [He 等第 2 页](https://verscharen.com/papers/he_etal22.pdf#page=2)，从飞行器 +X 朝 +Y 计角，V1、V2、V3、V4 对应 55°、235°、140°、−40°。对置尖端间距取 [Mozer 等的 6.95 m](https://doi.org/10.1029/2020JA027980)。电学有效长度另需标定。实际外径 3.175 mm 使全景中的细鞭接近亚像素，特写保留原始比例。
- **太阳风。** [Case 等图 3 和表 2](https://arxiv.org/pdf/1912.02581#page=4)以收集板为轴向零点，孔与栅的尺寸列给的是半径。入口、限束孔分别取 39.90 和 10.86 mm，四象限收集板半径 23.94 mm。八层栅按表内高度放置，栅丝按稀疏线条示意。SPC 位于飞行器 −X，杯口在盾外，电子盒在盾内。SPAN-A、B 分设 ±X，孔径朝向没有做视因子标定。
- **日冕成像。** [NRL 系统说明](https://wispr.nrl.navy.mil/overview/system)给出两路入口面积 42、51 mm²。模型换算成等面积圆，不把面积当作口径。[用户指南 v5 §1.1](https://wispr.nrl.navy.mil/sites/wispr.nrl.navy.mil/files/wispr_data_user_guide_v5.pdf#page=3)给出的径向视场为 40°、58°，重叠 3°。据此取中心离日角 33.5°、79.5°。仅检查中心和边缘六条射线，不能凭示意遮光片预测杂散光，也不能把视场中线当作星历相机核。
- **高能粒子。** 按 [McComas 等第 2 节](https://ntrs.nasa.gov/api/citations/20150010244/downloads/20150010244.pdf#page=18)把 EPI-Lo 与 EPI-Hi 放到迎飞侧尾端的一副支架。前者八个扇区各十孔，后者两支双端、一支单端望远镜。窗口布置用于认读结构，不代表逐孔响应。
- **平台。** [Ercol 和 Holtzman 的热设计报告](https://tfaws.nasa.gov/wp-content/uploads/TFAWS19-AT-07.pdf)区分四组主动辐射器与机身被动百叶窗。36 道辐射器分片来自 NASA 展示原件，不代表真实水路数量。[APL 安装演练资料](https://secwww.jhuapl.edu/techdigest/Content/techdigest/pdf/V35-N03/35-03-Hahne.pdf)给出高增益反射器直径 0.60 m 和单轴机构。两态均保持收存外形。肼箱、十二台 4.4 N 推进器和四只反作用轮展示数量与功能。喷口、舱内设备、管路、天线的具体方向缺少飞行安装矩阵，不能据此计算力矩或通信可见性。

## 本地复核

```sh
node scripts/test-parker-model.mjs --source-only
node scripts/test-parker-model.mjs
node scripts/test-vehicle-keyboard.mjs
node scripts/test-focus.mjs
node scripts/test-model-units.mjs
node scripts/test-fleet-portraits.mjs
```

首条跳过正式 GLB 对照。第二条还会逐节点核对正式下载模型的变换、顶点、索引、部件 ID 与模型档案。脚本在离线环境读取当前目录已安装的 Three.js 解码器和原件，先校验原件 SHA-256。近太阳、巡航、再回到近太阳各走一遍，检查两块主板和两块小板的带厚度局部包围盒与其他分组的三角面，验证四个特写的视线。两个离散姿态的无碰撞检查不覆盖铰链整段运动，也不验证软管弯折半径。

桌面按钮与移动端下拉菜单通过真实 JSX 回调、替代的渲染层和地址生成函数复核。此检查不代替实机触控、画面清晰度和实际下载体验的验收。
