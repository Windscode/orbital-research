# 朱诺号的展开结构与仪器轴

审查日 2026-12-27。模型从一号翼内外两处磁强计、六路微波天线和机腹电场天线出发，用可测的安装关系约束外形。三翼全展开。为观察主发动机，人为打开防护盖。模型不对应某次真实指令、姿态或轨道时刻。

## 从核文件恢复参考点

[NAIF JUNO SPICE 档案](https://doi.org/10.17189/1520117)由 Semenov、Acton、Costa Sitja、Bailey 等整理。脚本使用[公开任务目录](https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/)里的 12 份输入，版本及 SHA-256 逐项保存在 `scripts/juno-geometry.py`。仓库只发布计算出的四个位置、49 条单位方向向量、相机横纵轴和三个铰链参考轴。

从 [结构核标签](https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/spk/juno_struct_v01.bsp.lbl) 取 `−61000` 为原点，即分离环外平面中心。它与航天器质心 `−61` 有别。选结构核有效期 2011-08-01 至 2017-11-01 内的历书时刻 ET = 527000000 TDB s（自 J2000 起）。在 `JUNO_SPACECRAFT` 坐标系用 `spkgps` 求几何位置，km 乘 1000 转米。下表均为结构核的估计坐标。

|物点|ID|x、y、z（m）|在模型中的用途|
|---|---:|---|---|
|内侧 FGM|−61114|10, 0, 2|内端探头中心|
|外侧 FGM|−61124|12, 0, 2|外端探头中心|
|一号太阳翼|−61011|6, 0, 2|仅使用 z 确定阵面高度，不能当翼尖|
|高增益天线|−61040|0, 0, 3.5|口缘面中心参考|

两探头在机体水平面内的径向距离分别是 10 m 和 12 m，间距为 2 m。从分离环中心到两点的三维距离会更长。场景坐标在整体取景平移前为 **0.33 × (x, z, −y)**，GLB 保留此展示比例。

[FK v12](https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/fk/juno_v12.tf) 的三组 `JUNO_SA*_HINGE` 固定变换均为零角。[名义太阳翼 CK 标签](https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/ck/juno_sa_nom_110801_171101_v01.bc.lbl)也明确限制用途。三个同向的 +X 轴无法推回阵列方位，所以按 FK 结构图将一、二、三号翼分别置于 0°、−120°、+120°。按 [JPL 数表](https://www.jpl.nasa.gov/news/press_kits/juno/facts/) 和[实物照片 KSC-2011-3989](https://images.nasa.gov/details/KSC-2011-3989)布置三段加两组四段。一号翼电池板区截至约 x = 8 m，另外两翼从距轴约 1.8 m 延伸至 10.8 m，宽约 2.65 m。这些起止位置用作建模假设。面板线迹表示成组的电池串，不能据此反推单元数量或功率。

## 三组能独立检查的结构

- [Connerney 等磁强计论文](https://ntrs.nasa.gov/citations/20170004856)的图 6、图 14 和 §4.2 显示带开孔的夹层板及光学平台。模型设置两个减重开口、两处 FGM 安装孔和四处相机开孔。内侧 C、D 和外侧 A、B 分别成对，轴向均接近机身 −Z。孔型、外缘、厚度与线缆位置按照片简化。四台 CHU 采用 FK 中 2016 年 8 月 6–19 日对准近似，在相应 `JUNO_CHU*_TO_SC` 参考系内求出固定方向。热弯曲和飞行时变姿态需使用对应的 CK。
- [Janssen 等 MWR 表 4](https://public.websites.umich.edu/~atreya/Articles/Janssen_et_al._MWR_2017_SSR.pdf#page=21)与 [MWR IK v02](https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/ik/juno_mwr_v02.ti)分别约束尺寸与轴线。A1 轴为 (0.5, √3/2, 0)，A2 至 A6 为 (0.5, −√3/2, 0)，点积 −0.5。匀速每分钟两转时，两个方向交替扫过固定方位，时间差分别为 10 s 和 20 s。实际足迹仍受位置、转速、波束宽度和整合时间影响。
- [Kurth 等 Waves 仪器论文](https://link.springer.com/article/10.1007/s11214-017-0396-y)图 15、19 给出天线的三段式结构。单位矢量 (√2/4, ±√3/2, −√2/4) 满足张角 120°，臂面与甲板成 45°。两臂端点相距 0.09 + 2 × 2.728 × sin 60° ≈ 4.815 m，方向平行 Y。距离的一半约 2.41 m，仅是几何有效长度。实际电响应还受机身和分压效应影响。为便于观察，杆径按原来的 4∶3∶2 比例加粗。磁感应线圈单独沿 Z 放置。

|天线|标称中心频率（GHz）|长 × 宽 × 深（cm）|口面结构|
|---|---:|---|---|
|A1|0.6|160 × 160 × 13.1|5 × 5 贴片|
|A2|1.25|76.8 × 76.8 × 9.8|5 × 5 贴片|
|A3|2.6|77.1 × 67.3 × 8.9|8 × 8 缝隙|
|A4|5.2|38.6 × 34 × 5.7|8 × 8 缝隙|
|A5|10|20.1 × 17.9 × 4.4|8 × 8 缝隙|
|A6|22|15.3 × 15.3 × 34|波纹喇叭|

## 机舱和成像

[SwRI 推进系统说明](https://www.missionjuno.swri.edu/launch?show=hs_launch_story_amount-of-fuel)、[JPL 防护舱资料](https://www.jpl.nasa.gov/news/juno-armored-up-to-go-to-jupiter/)、[飞行器资料包](https://www.jpl.nasa.gov/news/press_kits/juno/spacecraft/)和[通信系统工程报告](https://descanso.jpl.nasa.gov/DPSummary/Juno_DESCANSO_Post121106H--Compact.pdf#page=37)约束六个球形贮箱、两个增压气瓶、约 1 cm 的钛舱壁、四组三喷口组件和 2.5 m 双反射面天线。具体支架、热控层、内部卡件和喷管尺寸均按示意处理。名义轴不提供点火历史、推力符号或精确力矩。

仪器参考轴由各 IK 中的 `getfov` 中心向量与 FK 固定旋转组合求得。UVS 用基座方向，JIRAM 用成像参考方向，JADE 与 JEDI 的孔位只标识参考轴。独立脚本对 36 条轴发出射线，查找其他组的遮挡。此检查不包括完整视场、同组零件碰撞、射频旁瓣和扫描镜运动。

[JunoCam IK v03](https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/ik/juno_junocam_v03.ti) 给出 7.4 µm 像元和四条带的主点。模型的 CCD 平面线性尺寸放大 12 倍，镜后坐标反转两轴。中心距依次为 157、155 和 155 个像元，每条只展示 1,608 个有效列、128 行。镜头与探测面间距、封装和接脚未按光学剖图还原。[木卫三飞掠产品标签](https://planetarydata.jpl.nasa.gov/img/data/juno/JNOJNC_0018/DATA/EDR/JUPITER/ORBIT_34/JNCE_2021158_34C00003_V01.LBL)只列蓝、绿、红，不能因为模型有四条滤片便误读出第四通道。

## 复算

已用 Python 3.14、NumPy 2.5.5、SpiceyPy 8.4.0 核对。首次执行下载约数百 KB 公开核文件。缓存后加 `--offline` 可离线核验。`--write` 仅在明确需要重建参考向量时使用。

```text
python scripts/juno-geometry.py --cache test-results/v26/juno --check
python scripts/juno-geometry.py --cache test-results/v26/juno --offline --check
node scripts/test-juno-model.mjs
node scripts/test-science-fleet.mjs
```

Node 测试从源码建模，逐项对照导出的 GLB、来源、零件和导览状态，并核查上述几何关系。
