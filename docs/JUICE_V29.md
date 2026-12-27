# JUICE 的十字翼、长臂与四只电极

[查看整器](https://windscode.github.io/orbital-research/#/vehicles?model=juice) · [直接看四只探针](https://windscode.github.io/orbital-research/#/vehicles?model=juice&part=langmuir) · [从三组电压差求电场](https://windscode.github.io/orbital-research/#/research?view=rpwi) · [下载参考形态 GLB](../public/models/juice.glb)

从天线下方看，JUICE 上至少有三种用途不同的细长结构。沿着甲板横伸的是冰下探测雷达。向后斜伸的长臂把测磁仪器送离平台。另有四个末端带球的探杆，彼此分开才能测出沿不同方向的电压差。先在导览中逐个定位，再用下文的坐标核对一次距离。

## 选取哪一种构型

模型取**完成展开、太阳翼驱动机构处于零位**的参考形态。高增益天线和电池面的法线同向。展开臂角度和翼轴是名义值，双轴中增益天线与扫描仪器取便于观察的姿态。它没有绑定某张照片的拍摄时刻。

| 事件 | 可核对的事实 | 读图限制 |
| --- | --- | --- |
| 2023-04-14 发射 | [ESA 任务年表](https://www.esa.int/Science_Exploration/Space_Science/Juice)与[JAXA 平台概览](https://juice.stp.isas.jaxa.jp/spacecraft_en/)列出发射及收拢包络 4.09 × 2.86 × 4.35 m。 | 两组太阳翼各有五块板。隐藏翼组只为看清机体，不能得到真实折叠体。 |
| 2023-04-21 磁强计臂展开 | [ESA 两路磁场记录](https://www.esa.int/ESA_Multimedia/Images/2023/04/Juice_s_first_taste_of_science_from_space)显示，靠近机体时两只探头读数不同，展开后逐渐靠近。 | 这组初步标定的曲线说明局部干扰随部署变化。不能从场强倒推精确展开角。 |
| 2023-05-12 雷达天线完成展开 | [ESA 恢复记录](https://www.esa.int/Science_Exploration/Space_Science/Juice/Solving_the_RIME_deployment_mystery)与[研制团队的故障分析](https://www.esmats.eu/esmatspapers/pastpapers/pdfs/2023/leletty.pdf)记载了卡滞、转向受热与后续释放。 | 模型只保留展开终态和每侧三个挠性连接位置。 |
| 2023-05-22 至 26 日 | [ESA 机架核](https://naif.jpl.nasa.gov/pub/naif/JUICE/kernels/fk/juice_v46.tf)列出四根探杆与三对电波天线的分批展开时间。 | 仪器展开不等于可在任一时刻同时取得所有科学量。 |
| 2026-09-28 飞越地球 | [ESA 飞掠记录](https://www.esa.int/articles/about-us/directorates/science/juice/successful-earth-flyby-improves-juice-s-course-to-jupiter)给出约 20° 航向变化和 3.5 km/s 的增速。 | 引力辅助带来的速度变化不能当作发动机的速度增量。木星系统观测和木卫三环绕仍是后续阶段。 |

## 两翼有多宽

以 [Sarri 等，Space Science Reviews 222，35（2026）](https://link.springer.com/article/10.1007/s11214-026-01289-4)§3.4 的两翼尖距 **27.7 m** 定标。§3.11 给出零位定义及部署顺序。先展开一列三板，再展开中间板两侧的翼板。主发动机工作时电池面会转向机体负 Z，不能把零位投影直接叠到推进段实拍。

| 尺度 | 数值 | 依据 |
| --- | ---: | --- |
| 整器展开包络 | 16.8 × 27.1 × 13.7 m | [JAXA](https://juice.stp.isas.jaxa.jp/spacecraft_en/)与[ESA 概览](https://www.esa.int/articles/about-us/directorates/science/juice/juice-spacecraft-specs)均列此值。27.1 m 与论文的翼尖距相差 0.6 m，两者的口径差异尚无确定解释。 |
| 两个翼尖 | ±13.85 m | 显示 X 轴相对机体中线的左右板外边。每端的极值来自板材，不含任意图像留白。 |
| 单板与单翼 | 3.447 × 2.48 m，厚 22 mm。单翼横宽 7.7 m | 五片长边平行展向。中列三片沿横向共占 7.44 m 的板宽，余下 0.26 m 均分给两道间隙。 |
| 展向铺排 | 3 × 3.447 m，共 10.341 m 板长 | 另设两道 0.084 m 的示意铰缝，因此内板近边距机体中线 3.341 m。此数含机体半宽，不能当成叉架长度。 |
| 翼板面积 | 85.4856 m² | 十块矩形板按边长直接相乘。论文按有效面积约 85 m² 叙述。概览中的约 2.5 × 3.5 m 是圆整值，不能据其乘积 87.5 m² 取代细化尺寸。 |
| 电池外形总面积 | 75.392 m² | 共 23,560 片，各 80 × 40 mm。按标称外接矩形计算，未扣角部、电极、片内遮挡等因素。 |
| 输出功率 | 概览约 850 W，论文列寿命末期至少 750 W | 后一项有木星光照与寿命末期条件。两项均未给出本图姿态下的遥测值。 |

论文给出每串 19 片、反平行布置及背面回流线。由总数可算出 1,240 串。[翼板生成器](../src/juice/solar.ts)均分为每板 124 串，再分成 41、42、41 串的三列。每片电池的矩形尺寸和计数可复查，**单板分配、三列走向、母线及焊点位置是示意**。十块板共用一份电池面几何，导出不需要为十个相同表面各写一套顶点。

### 判断哪条边沿翼展

若横向三板中有一片把长边横置，光是板材就至少有 2 × 2.48 + 3.447 = 8.407 m，已经超过 7.7 m。三个横向相邻板的短边因此应当沿横向。还可用 [ESA Science Fleet](https://scifleet.esa.int/model/juice/) 的[站内预览](../public/images/esa-fleet-v25/juice.webp)独立核对另外两片的相对方向。

取左翼横向三板外轮廓的四角。图像为 520 × 158 像素，以图像左上角为原点，手选 (121,66)、(202,48)、(266,115)、(154,155)。把它们用平面单应变换依次映到 (0,0)、(1,0)、(1,3)、(0,3)。取原图不透明度大于 132/255 的上下边界，在 x = 106 的外板上得到校正横坐标区间约 1.007 至 2.015，在 x = 291 的内板上得到约 1.058 至 2.053。两处宽度都接近一块中板。此处只比较同一平面的相对比例。手选点、透视和图像采样不足以裁决 27.7 m 与 27.1 m 的真实差异。

## 坐标和磁强计

[几何约定](../src/juice/geometry.ts)与 [JUICE 机架核 v46](https://naif.jpl.nasa.gov/pub/naif/JUICE/kernels/fk/juice_v46.tf)一致。机体原点为运载器分离面中心，负 X 指向高增益天线，正 Z 指向科学观测面，太阳翼沿正负 Y 延伸。将机体坐标 (X, Y, Z) 转成模型 (Y, −X, Z)，并由毫米换算为米。下载物根节点还含取景居中平移。复核机体坐标时，先扣去这个平移。

[J-MAG 仪器核 v02](https://spiftp.esac.esa.int/data/SPICE/JUICE/kernels/ik/juice_jmag_v02.ti)的结构位置表给出基铰在机体坐标中的位置为 (1380.1, −857.4, 168.2) mm。下表的三个位置却是**在长臂坐标系中**，不可将这两套坐标直接相加。

| 传感器 | 沿臂 X，m | 横向 Y，m | 横向 Z，m | 距基铰，m |
| --- | ---: | ---: | ---: | ---: |
| MAGIBS 内侧磁通门 | 7.1984 | 0.0737 | 0.1219 | 7.200 |
| MAGOBS 外侧磁通门 | 10.0863 | −0.1167 | 0.0019 | 10.087 |
| MAGSCA 标量磁强计 | 10.4224 | 0.0036 | 0.1503 | 10.423 |

在机体坐标系中，取沿臂单位向量 **u** = (sin 141°, 0, cos 141°)，横向 **v** = (0, −1, 0)，**w** = **u** × **v**。任一臂上点为基铰位置加 x**u** + y**v** + z**w**。三项独立检查可以发现轴号、符号、角度或单位误读。

1. 从表中直接作差，外内磁通门沿臂相差 2.8879 m，三维间距 2.89666 m，符合 ESA 的约 3 m。[SENER 机构论文](https://esmats.eu/esmatspapers/pastpapers/pdfs/2019/arce.pdf)给出三段展开总长 10.6 m、碳纤维管直径 80 mm。全长与任一传感器的位置都不同。
2. [JAXA 的标定说明](https://cosmos.isas.jaxa.jp/onboard-juice-jmag/)解释了利用两条 JACS 线圈核查方向的方法。仪器核表中每条线圈各有八个拐点。用表列中心复算 MAGSCA 到 JACS-X、JACS-Y 的距离为 13.17556、12.56497 m，核内示例为 13.175、12.565 m，差值均小于 1 mm。这里只校验几何，未根据示意线径推算磁场。
3. 另一篇仪器论文表 7 给出的搜索线圈中心到这条轴线约 0.40 mm。这个差距与坐标取整同量级，不能解释为飞行件的安装误差。沿轴线回推到 X = 0 平面，得交点 Z ≈ 1.87248 m。因系统论文指出长臂轴线与翼轴相交，模型据此布置翼轴，未把这个推导值当成实测安装高度。

机架核的长臂章节有一处概述写成负 X 象限，仪器核的早期示意图也标过 45°。本模型采用机架核中 **MAG Boom frame** 对 141° 的明文定义、系统论文的正 X 侧安装说明，以及仪器核的数值位置表。上面的跨表比较是选取这组约定的依据。

## 雷达、电波天线和探针

- **RIME** 的双臂各 8 m，工作于 9 MHz。管轴沿机体 X，名义天底方向沿正 Z。机架核给出管径 4 cm。两侧各有一段固定管与三段活动管，模型的各段长度分配和挠性铰外形为示意。沿管看过去不能代表雷达主探测方向。
- **RPWI** 的机械数据取自 [Wahlund 等，Space Science Reviews 221，1（2025），§2.6 表 5–8](https://eprints.whiterose.ac.uk/id/eprint/221235/1/s11214-024-01110-0.pdf#page=29)，也可查阅[乌普萨拉大学存档](https://uu.diva-portal.org/smash/get/diva2%3A1926948/FULLTEXT01.pdf#page=28)。[原始参考点](../src/juice/reference.ts)以整毫米存放。每个探针球直径 100 mm，按四个球心坐标反推约 3 m 支杆的安装处。表 5 的位置差给出 LP2 到 LP3 的基线为 7.152 m，表 6 对应矩阵项为 7.153 m。详见[四探针复算说明](RPWI_V29.md)。
- **SCM** 表 7 的坐标是搜索线圈单元中心。**RWI** 表 8 的坐标是参考孔。三对 2.5 m 电偶极子的方向取自矩阵的列向量，各杆外径 10 mm。为给长臂留出空隙，示意机构的三轴交点相对参考孔沿 **v** 偏移 50 mm、沿 **w** 偏移 11 mm。这个偏移没有相位中心含义。三个偶极子轴线与主臂轴线的最短距离分别约 86、80、161 mm。原文数据据[开放许可版本](https://eprints.whiterose.ac.uk/id/eprint/221235/)转录，进行了单位转换、换轴和方向归一化，未嵌入原论文图版。

## 射频、光学与机身

[系统论文](https://link.springer.com/article/10.1007/s11214-026-01289-4)§3.8 的固定高增益天线直径为 2.5 m。[供应商交付稿](https://www.thalesaleniaspace.com/en/news/thales-alenia-space-delivers-antenna-jupiter-exploration-mission)列 2.54 m，暂缺证据将两数分配给反射口径与外框。图中采用 2.5 m。X 波段可承担通信上行，X 和 Ka 可下行。无线电科学另有 Ka 上行载波。小口径中增益天线为 0.5 m，装在双轴机构上。两面天线的曲率、馈源和副反射面处理都不能拿来计算增益或热流。

冷侧光学平台集中了 JANUS、MAJIS、UVS、SWI 和 GALA，还可找到导航相机与星敏感器。模型只约束若干入口与视线。[INAF 规格](https://www.iaps.inaf.it/en/progetti-di-ricerca/janus)列 JANUS 口径 116 mm、焦距 467 mm。[地月飞掠论文 §2](https://angeo.copernicus.org/articles/44/1243/2026/angeo-44-1243-2026.html)另列 103.6 mm。[仪器核](https://spiftp.esac.esa.int/data/SPICE/JUICE/kernels/ik/juice_janus_v08.ti)将无遮挡与计入遮挡的光度焦比分列为 4.02 和 4.5，按焦距相除可得约 116.2 与 103.8 mm。这里以 116 mm 为几何开口，未反推真实遮挡比例。[GALA 仪器核](https://naif.jpl.nasa.gov/pub/naif/JUICE/kernels/ik/juice_gala_v05.ti)列接收口径 250 mm，[SWI 飞掠运行论文](https://angeo.copernicus.org/articles/44/461/2026/)列主天线直径 290 mm。视线测试只检查居中时的入口，不验证全扫描范围、点扩散函数或观测分辨率。

承力筒与设备舱以开窗骨架表示。两个球形贮箱按单箱 1,630 L 换算为等体积球，下面装四氧化二氮，上面装一甲基肼。主发动机 425 N，底板另有 8 台 22 N 推力器。12 台 10 N 推力器两两分布在底部四角与上部两个对角。实际贮箱形面、推力矢量、管线和喷流净空不在核验范围内。

## 复核

```sh
node scripts/test-juice-model.mjs --silhouette --describe
node scripts/test-rpwi-plate.mjs
node scripts/test-model-units.mjs
```

[专项回归](../scripts/test-juice-model.mjs)默认核对模型与 GLB 的顶点、装配接触、板宽与电池总数、磁强计三点、标定距离、探针基线、主要开口、雷达管径和喷口计数。它还在 320 × 338 与 930 × 532 两个视窗中检查 13 个导览步骤的几何可见性。加 `--silhouette` 可重放独立预览图的方向检验，`--describe` 输出投影像素数。顶点容差和像素计数衡量的是实现的一致性，不能充当在轨定位精度。

本次导出为 14 个可拆组、119 个网格、127,960 个三角形。源码入口为[生成器](../src/juice/juiceModel.ts)，可查阅[部件说明](../public/models/juice.json)及[实物尺寸依据](../research/model-units-v29.json)。
