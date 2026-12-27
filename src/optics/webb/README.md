# 韦布望远镜的几何光线检查

## 运行

在仓库根目录运行 `node scripts/test-webb-trace.mjs`。如需对照独立的曲面迭代算法和导出网格，再运行 `node scripts/test-webb-optics.mjs`。浏览器实验应按需加载 `src/optics/webb/index.ts`，无需 Three.js 或网络请求。

```ts
import { webbFields, traceWebb, sampleWebb, webbPlateCheck } from './index'

const field = webbFields.A5.ref
const ray = traceWebb({point:[-.22,1.3235],field})
const bundle = sampleWebb(field)
const comparison = webbPlateCheck(field, webbFields.B5.ref)
```

## 坐标与输入

空间位置按 [V2, V3, V1] 排列，单位为米，原点在主镜母曲面的顶点。V1 指向前方天空。场角按 [V2, V3] 排列，单位为角秒。各角乘 π / 648000 得弧度 u、v。入射方向为 [−sin u cos v, −sin v, −cos u cos v]。输入的入瞳点指定主镜上的横坐标，光线起点取主镜矢高。

[STScI 的 NIRCam 孔径表 1](https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-operations/nircam-apertures)列出十个完整探测器的参考点和四个角点。A5、B5 属于长波通道，A1 至 A4、B1 至 B4 属于短波通道。ALL 的参考点落在两模块之间。光线能穿过望远镜并不意味着这个方向能在探测器上得到数据。A1-1 等带连字符的名称表示主镜镜片，不能用它们判断光线将进入哪块探测器。

## 光路与边界

[McElwain 等 2023 的图 3 和表 2](https://ntrs.nasa.gov/citations/20230010809)给出主镜、次镜、第三镜和精跟踪镜的顺序及名义曲面参数。令 y₀、z₀ 为表中顶点位置，R 为曲率半径，K 为圆锥常数。三面曲面都用下式表示。

```text
x² + (y − y₀)² + (1 + K)(z − z₀)² = 2R(z − z₀)
```

求交时还需满足沿射线前进且 R − (1 + K)(z − z₀) ≥ 0。仅用最小正根可能误选双曲面的另一叶。反射采用单位法向量 n 与入射方向 d，出射方向为 d − 2(d·n)n。最后一面平镜取零倾角。

- 参考处方取自论文表 2。三镜曲面顶点的 V3 坐标为 −0.19 mm，不能把它当成截取轮廓的中心。
- 三镜的矩形外廓按 728 × 517 mm 画出，V3 方向中心取 +223 mm。这一偏置与展示模型一致，属于示意量。光线落在限界之外时返回 `miss`、镜面名称和可能的曲面延长线交点。该结果只判断指定边界。
- 最后取 V1 = −1.96 m 平面比较几何落点。实际仪器在弯曲像面附近各自取光。这里未模拟取光镜、仪器内部光学、机械挡光筒、真实焦面、衍射、波前误差或在轨抖动。
- 小角度检查在近轴极限保留横向高度 x 与全局斜率 s = dx/dz。自由传播时 x 增加 Δz·s。曲面反射后 s 变为 −s − 2x/R。用入射高度项归零求交点，再从角度项求等效焦距。表列顶点近轴化的末端交点约为 −1.97990 m，有效焦距约为 132.812 m。[表注及 STScI 参考值](https://jwst-docs.stsci.edu/jwst-observatory-hardware/jwst-telescope)为 131.4 m。约 1.07% 的差异保留在输出中，公开表格不足以唯一解释差异来源。

## 入瞳与独立核算

使用 [STPSF 2.3.1](https://pypi.org/project/stpsf/2.3.1/) 中的 18 组投影多边形及支架轮廓。边界点归入镜片，支臂遮挡优先。 `gap` 涵盖片缝、中央开口和外部空区。 `strut` 表示支臂投影。这里对各视场使用同一张二维投影。

`webbProjected` 在顶点与边线相交处切分横向积分条带，合并重叠的支架阴影后再扣除。起始面积约 26.640907 m²，扣去约 0.861834 m²，投影余量约 25.779073 m²。 `webbPupilGrid` 则计数有限格点，会漏采窄缝与细支臂。256 × 256 网格每格约 25.8 mm，改变采样密度时误差不一定单调减小。望远镜文档另给出 25.4 m²。做实际测光需使用相应波段、仪器响应与有效面积定义。

独立运行 `python public/repro/webb_pupil.py` 可用多边形裁剪复查面积。脚本核验固定版本 wheel 的散列后只读取数据，支持 `--wheel` 指定本地文件。数值依据和授权说明保存在 `public/data/jwst/`。

## A5 与 B5 参考算例

每片取中心两侧各 0.22 m 处的两条光线。这样避开落在支臂投影中的 4 个片心，36 点等权质心只作复算基准。A5 与 B5 的角距由球面角计算，约 175.34256″。比较平面的质心相距约 112.37634 mm，约为 0.640896 mm/角秒。按 131.4 m 参考焦距的小角度比例为 0.637045 mm/角秒。这个截面比例的差约为 0.60%，与近轴焦距比较采用不同定义。若有任一条参考光线未通过，或两方向重合，`webbPlateCheck` 返回空值。

[STScI 的 NIRCam 成像页](https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-observing-modes/nircam-imaging)列出名义像元角尺度，短波约 0.031″/像元，长波约 0.063″/像元。它们包含仪器内部成像的结果。不能由演示截面直接换算在轨像元边长或点扩散函数。
