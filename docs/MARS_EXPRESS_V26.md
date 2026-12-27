# 火星快车号的翼展、雷达与九线阵

## 同尺比较如何测量

[ESA 飞控资料](https://www.esa.int/Enabling_Support/Operations/Mars_Express_operations)以两翼端点为基准，给出约 **12 m**。展台的公开规格采用此值。三维模型中 `solar` 的两片末级板外缘沿 X 轴相距 **11.980210 m**。后者是组合几何计算值，保留小数便于复算，不代表实物测量精度。

| 基准 | 每侧从翼根起量 | 整体跨度 | 解释 |
| --- | ---: | ---: | --- |
| ESA 飞控介绍 | — | 约 12 m | 两片太阳翼从一端到另一端 |
| 翼板 DSK 外包络 | 5.116305 m | 11.980210 m | 两侧各加翼根横向偏置 0.8738 m |
| 结构 SPK 角点 | 5.094 m | 11.9356 m | 同样修正翼根符号后取 C1、C2 的局部纵坐标 |

两种几何结果相差 44.61 mm。末级板实体边界和结构草案给出的四角坐标使用了不同端点。两种读数都不包括 MARSIS 雷达。

模型部件坐标为米。GLB 的部件组带 0.24 的场景缩放。显示轴依次对应 ESA 机械系 MEX_SPACECRAFT 的 Yb、Zb、Xb。两翼沿显示 X 轴展开，翼尖在 ±5.990105 m，世界尺度的跨度为 2.8752504。对准 +Y 摄影时，从 +Zb 科学甲板看向机身。若希望蓝色电池面朝向相机，可从 −Y 侧观看。翼板沿 X 的跨度保持不变。比较时可采用未展杆状态，隐藏 `marsis-dipole` 和 `marsis-monopole`，保留杆匣 `radar-box`，不能按整器最大外形自动校尺。

## 结构资料的取舍

[ESA 坐标系核 MEX_V16.TF](https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/fk/MEX_V16.TF)以运载器接口为机械系原点，+Zb 朝科学甲板，−Xb 朝高增益天线。太阳翼按另一套 MEX_SC_REF 命名，两系绕 Z 轴相差半圈。名为 +Y 的太阳翼在机械系 −Yb 一侧，名为 −Y 的在 +Yb 一侧。

[结构草案 MEX_STRUCT_V01.BSP](https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/spk/MEX_STRUCT_V01.BSP)把翼根的符号写反。直接合并会让翼板从异侧翼根穿过机身。采用草案的绝对偏置，方向取自坐标系核和 [太阳翼遥测姿态](https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/ck/MEX_SA_2005_V0002.BC)。翼板长度来自 [正翼形状核](https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/dsk/MEX_SC_SAPY_V02.BDS) 和 [负翼形状核](https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/dsk/MEX_SC_SAMY_V02.BDS)。两翼都是四板，局部 +Z 指向电池面。只利用外包络和姿态重画结构。电池分组、边框、背筋、线束及转轴连接为示意。

[机身形状核](https://naif.jpl.nasa.gov/pub/naif/MEX/kernels/dsk/MEX_SC_BUS_V02.BDS)里碟形天线和星敏感器的左右位置与坐标系核、结构草案不一致，单极臂外形还长于部署报告中的 7 m。安装朝向取自坐标系核，臂长取自 [ESA 部署报告](https://www.esa.int/Newsroom/Press_Releases/Mars_Express_radar_ready_to_work)。天线每臂 20 m，按草案两根部相距 1.4 m，模型尖端相距 41.4 m。不能把两段导体长度之和误读为带机身的精测跨度。

所有构型都固定太阳翼在 2005-06-19 12:00:00 UTC 的姿态，单独比较三次展杆前后的装配变化。选取这个历元只为复算转角，不能据此确定该日雷达首次试发的时刻。

## 复算

```sh
python -m pip install numpy spiceypy requests
python public/repro/mex_structure.py --cache mex-cache --output marsExpressReference.ts
python public/repro/hrsc_pass.py --cache mex-cache --output hrsc --images
node scripts/test-mars-express.mjs
node scripts/test-hrsc-pass.mjs
```

结构脚本输出机械系安装点、视线单位向量、太阳翼转动矩阵、四板外包络与相机线阵坐标。九线阵时序脚本单独验证 2017 和 2026 年观测，详见脚本开头的资料清单。2005 年的翼角设置只用于展示平台。

## 光学检查和局限

[HRSC 仪器团队的图 5、表 1](https://sci.esa.int/documents/33745/35957/1567253672047-NeukemWeb.pdf#page=8)展示并排的矩形扫描器和圆筒 SRC。扫描镜头焦距 175 mm，光圈数 5.6。用直径 31.25 mm 的等效入瞳近似入口，在边缘均布 16 个取样点，对 9 条线阵各取左、右边界中点与中心视线。432 条向外射线均未击中遮光罩和机体。另核对 SRC、VMC、两台星敏感器和 5 条光谱仪视线。测试可以查出装配图里错误遮挡的窗口，无法验证成像质量、全视场渐晕或实机标定。线阵长度为 5184 × 7 μm，宽度为显示而放大。

2017 年第 17050 和 17444 圈的 18 幅 ESA 产品，取标签起止时间和行前缀开头 12 字节，核对最接近预测交点的曝光。分别在 17050 绿光第 6160 行、17444 红光第 15504 行之后发现约 52.91 ms、143.38 ms 的间隔。脚本仅检查每幅产品的前段，不外推完整影像的缺行率。2026 年影像依据[柏林自由大学制图说明](https://www.geo.fu-berlin.de/en/geol/fachrichtungen/planet/presse/2026_TharsisTholus/_content/faq_info/index.html)，未用 2017 年的时标补写新一圈的彩色观测。
