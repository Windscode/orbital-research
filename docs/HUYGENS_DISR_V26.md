# 惠更斯号 DISR 的并行曝光与视场

核验日期 2026-12-26。本实验把两次曝光的六张原始数值表与 ESA 的仪器坐标系放在一起。三路曝光同步进入同一 CCD 的不同区域，传到地球的是压缩后的系数。每个像素保留归档重建的数字量 DN，可反查表内位置。

## 原始记录

数据由 ESA/NASA/JPL/University of Arizona 的 DISR 团队提供。档案请引 Huber, L. (2024), [Descent Imager/Spectral Radiometer (DISR) for HP Bundle, 1.0](https://doi.org/10.17189/rx1a-ek51), NASA Planetary Data System, Atmospheres Node。PDS4 的标识为 `urn:nasa:pds:hp_disr::1.0`，随卷保留的 PDS3 标签标为 `HP-SSA-DISR-2/3-EDR/RDR-V1.3`。两种版本号指向不同层级。[卷介绍](https://pds.nasa.gov/ds-view/pds/viewBundle.jsp?identifier=urn%3Anasa%3Apds%3Ahp_disr&version=1.0)和[原始表目录](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/)可交叉检索。数据产品来自公开科学档案，未转存机构网页照片或标志。

| 项目 | 较低一组 near | 较高一组 high |
| --- | --- | --- |
| PDS3 主标签 | [MRI 0619](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/IMAGE_06XX/IMAGE_0619_07761_S_5300_M.LBL)、[SLI 0620](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/IMAGE_06XX/IMAGE_0620_07761_S_5300_M.LBL)、[HRI 0621](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/IMAGE_06XX/IMAGE_0621_07761_S_5300_M.LBL) | [MRI 0466](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/IMAGE_04XX/IMAGE_0466_06415_S_013_KM.LBL)、[SLI 0467](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/IMAGE_04XX/IMAGE_0467_06415_S_013_KM.LBL)、[HRI 0468](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/data_raw/IMAGER/TABLE_FORMAT/IMAGE_04XX/IMAGE_0468_06415_S_013_KM.LBL) |
| 起始 UTC，2005-01-14 | 11:19:41.960 | 10:57:16.380 |
| 仪器原生起止秒数 | 7760.9604–7760.9949 | 6415.3804–6415.4064 |
| 曝光 | 34.5 ms | 26 ms |
| 下降轨迹重建高度 | 5.300 km | 12.672 km |
| 当时预测的高度 | 5.960 km | 13.949 km |
| 自北顺时针的方位 | 305.95° → 306.18° | 265.11° → 265.36° |
| 局部平均转速，逆时针为正 | −1.19 rpm | −1.41 rpm |

取标签正式字段，不以文件名中取整的高度代替重建值。UTC 字段只到毫秒，因此用原生时标和 EXPOSURE_DURATION 复核曝光长度。方位和倾斜按归档说明使用 2013 年 3 月的姿态分析。两个高度的方位不同，曝光参数也不同，只宜对照角覆盖和可读结构，不能直接归因为同一地物的变化。

## 从表到像素

[转换程序](../public/repro/huygens_disr.py)只处理数字与标签。每张表均核原始 SHA-256，再按 PDS4 XML 的字节偏移、行长和字段位置读取 256 行。前三行是头信息，每条数据记录以从 1 开始的行号开头。例如 0619 的 XML 文件规定第一条数值记录从字节偏移 4,242 开始，每条 1,414 字节，含 CRLF。旧 LBL 的 RECORD_BYTES 为 1,413。直接用这个长度分割 PDS4 的文件会让列逐渐错位。

1. 去掉行号，按原表行序存储每个读数。三路的顺序固定为 SLI、MRI、HRI，宽分别为 128、176、160 列。每个数用 3 字节小端无符号整数，单次曝光占 356,352 字节。按需下载对应高度即可。[清单](../public/data/huygens-disr/index.json)给出逐文件来源、输入和输出哈希、曝光元数据、坐标系及各视场角点。
2. 原表相对场景旋转 180°。[解码器](../src/cassini/disr.ts)只在生成内存读数数组时反转一次。显示坐标左上为 (0,0)，从零计数。原表行号为 256 − y，像素列号为宽度 − x，从 1 开始，不含最左侧的行号字段。若对照 PDS4 的 DATA COLUMN 名称，应把这个像素列号再减 1。
3. 六张表共有 237,568 个 DN，未出现 0 或 519,168 两种标记值。另据 [DISR 数据指南第 68 页](https://spiftp.esac.esa.int/data/SPICE/HUYGENS/misc/documents/DISR_DATA_USERS_GUIDE_3.PDF#page=68)，三台成像器的首行与末行均含坏像素。保留首末行以便核查，1,856 个边界读数标为不可用，投影和灰阶分位数只用中间 254 行，即 235,712 个读数。以有效行计算的第 1 与第 99 百分位取最近顺序统计量。逐帧伸缩能揭示弱反差，也会改变帧间相对亮度。
4. 这些 EDR 记录源于离散余弦变换系数的重建。原始 DN 不能直接解释为辐亮度、反照率或颜色。标签提示 MRI 边缘行受机上平场误差影响。指南第 65–74、85 页还说明 SLI 桶形畸变、MRI 彗差与压缩伪影。这里没有做锐化、去畸变、平场补偿、多图拼接或图像填补。

## 机体系、名义视线和飞行件标定

[ESA HUYGENS_V02.TF](https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/fk/HUYGENS_V02.TF) 定义下降舱的 +X 沿对称轴向上，+Z 从实验平台下表面中心指向 DISR，+Y 补成右手系。三维模型把这三个方向分别画成 +Y、−X、+Z。[HUYGENS_DISR_V02.TI](https://spiftp.esac.esa.int/data/SPICE/HUYGENS/kernels/ik/HUYGENS_DISR_V02.TI) 规定矩形视场的光轴是各通道局部 +Z，角宽的参考方向为各自 +Y。脚本读取真实内核并用 SPICE 逐个转换光轴和四角。

| 通道 | 仪器号 | 轴向俯角 | 水平×垂直半角 | 中心列上缘至下缘俯角 | 飞行件中心俯角 |
| --- | --- | --- | --- | --- | --- |
| SLI 侧视 | −150101 | 19.5° | 12.8° × 25.5° | −6° 至 45° | 19.15° |
| MRI 中分辨率 | −150102 | 59° | 10.55° × 15° | 44° 至 74° | 58.71° |
| HRI 高分辨率 | −150103 | 76° | 4.8° × 7.6° | 68.4° 至 83.6° | 75.50° |

以 +X 竖直的姿态作比较，水平线为俯角零度，俯向地面为正。令俯角为 a，光轴 **d** = (−sin a, 0, cos a)，图上方向 **e** = (cos a, 0, sin a)，图右方向 **r** = (0,1,0)。归一化画面坐标 u、v 取值 0 到 1。方向向量由 **d** + (2u−1) tan H **r** + (1−2v) tan V **e** 归一化得到，H、V 为两个半视场角。有效区像素中心取 u = (x + 0.5)/宽度，v = (y − 0.5)/254，y 为 1 至 254。首末行标示不可用，其返回的边界角只便于裁切。该方法是名义直线投影，未替代逐像素成像标定。

飞行件中心值来自 Doose 等人[成像器标定报告第 17、20 页，约 48 MiB](https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/document/DISR_CALIBRATION_DOCUMENTS/IMAGERS/IMAGE_CALIBRATION_DOC/IMAGE_CALIBRATION_DOCUMENT.PDF#page=20)表 2.2-1 右两列。第 17 页确认实际飞行件是 DISR 3。将七个参考位置的天底距 N 换成俯角 90° − N，保留原球面方位。SLI 的左下角和右下角天底距分别为 45.87° 和 47.82°，说明真实边界偏离理想矩形。表列角度不用于修改原始读数。报告给出的后续映射系数以特定锐化流程处理后的输入为前提，不能直接套在这些 EDR 表上。

## 视线何时遇到地面

取 [pck00011.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) 三个土卫六半轴的算术平均 R = 2,574.8 km。令重建高度为 h。当地平俯角 δ = arccos(R/(R+h)) 时视线与球面相切。俯角 a 小于 δ 的视线没有几何交点。其余视线令 b = (R+h) sin a，q = h(2R+h)，较近交点的斜距为 s = q/(b + √(b²−q))，从星下点沿球面到交点的弧长为 R atan2(s cos a, R+h−s sin a)。

| 重建高度 | 地平俯角 | 地平弧长 | SLI 轴弧长 | MRI 轴弧长 | HRI 轴弧长 |
| --- | --- | --- | --- | --- | --- |
| 5.300 km | 3.6731° | 165.064 km | 15.092 km | 3.186 km | 1.322 km |
| 12.672 km | 5.6728° | 254.930 km | 36.517 km | 7.621 km | 3.160 km |

忽略下降舱摆动、转动造成的曝光拖影、地形、折射、雾霾散射和消光。即便射线和球面相交，画面里也不一定能分辨地表。这里不据此反演经纬度、着陆点或目标尺寸。

## 重放

在仓库根目录运行。首次下载 18 个 PDS 产品文件和 3 个几何内核，仅保留在所选缓存目录。重复执行可去掉下载选项。

```sh
python -m pip install spiceypy==8.4.0 numpy==2.5.5
python public/repro/huygens_disr.py --cache disr-cache --download --check public/data/huygens-disr
node scripts/test-huygens-disr.mjs --cache disr-cache
node scripts/test-huygens-disr.mjs
```

若需另存一套结果，指定 `--out regenerated` 取代 `--check`。附缓存的回归额外读取每份原始 TAB 文件，用空白分字段的方法验证所有原始值和方向。默认离线回归无需网络或 SPICE，核查两套数据哈希、每个 DN、边界行、仪器角点和有效视线的球面交点。

## 同向像元与球面投影

[复原默认视图](https://windscode.github.io/orbital-research/#/research?view=disr&pass=near&band=MRI&x=87&y=228&pose=level&stretch=percentile&zoom=close&anchor=3)。[姿态与投影](../src/cassini/disrProjection.ts)、[地图取样](../src/cassini/disrFootprint.ts)和[界面状态](../src/cassini/disrView.ts)各自独立。点击原图或用方向键移动，Shift 加方向键移动十格，Home 取靠近中心的位置。选取失效行和越过地平线的像元仍能读到 DN。按列导出 256 行，未定义的几何量保留空字段。

用名义视线反投影到另两台相机，限在对方有效区内的方向用空圈标出。在近组 MRI (87, 228) 处读数为 137,708 DN，对应归档第 28 行、像素列 89 和 XML 的 DATA COLUMN 88。同向 HRI (79, 44) 读数为 263,365 DN。两镜头角采样和响应有差异，这两个数不能直接相除来推算地物的亮度变化。中心列上的 MRI 与 HRI 重叠 5.6°，SLI 与 MRI 重叠 1°。这一做法只建立几何候选，真实配准仍需特征点和畸变处理。

以星下点为中心建立方位等距投影。到星下点的球面弧长为 d，令 α 为该方向的真北顺时针方位。东、北分量为 d sin α、d cos α。地图上沿水平方向向右是舱轴 +Z 在水平面中的投影，向下为相机右侧。图面上的任意两点间距会有投影变形，定量比较时将端点恢复成单位球向量，取弦长的一半做反正弦，再乘 2R。像元四角都命中时才给出球面边长。图面反查以每个格心投回传感器，最近邻取样，重叠区优先显示当前选中镜头。底色稍带通道色彩，三个镜头彼此不混合。

### 固定星下点比较三种条件

- 标签方案用 2011 年 6 月轨迹重建的高度。+X 假设竖直，+Z 指向 2013 年 3 月姿态分析更新的起止方位均值，近、远组分别为 306.065° 和 265.235°。标签给出的东西倾角分别为 0° 和 −0.10°，未提供足够的独立角分量来恢复完整的时变姿态，因此基准计算明确保留竖直假设。
- 机载预测仅用 DDB 实时高度替换轨迹高度，保持第一种指向。它单独测量高度变化的影响。
- 早期姿态采用 [Karkoschka 等，2007，表 1](https://spiftp.esac.esa.int/data/SPICE/HUYGENS/misc/documents/DSIR_IMAGING-EKARKOSCHKA.PDF#page=5) 及[附录 3，第 76、79、80 页](https://atmos.nmsu.edu/data_and_services/atmospheres_data/Huygens/APPENDIX.pdf#page=76)。核对原生时间中点并按表精度四舍五入。先将 +Z 转到对应真北方位，再俯仰，最后绕视向滚转。向下为正俯仰，沿 +Z 朝外看顺时针为正滚转。任务时 7760.98 s 的高度 5.300 km、俯仰 1.1°、滚转 −0.6°、方位 309.3°。任务时 6415.39 s 分别为 12.673 km、2.0°、1.8°、263.5°。未加入地面平移和原论文 §2.2 对各处影像匹配所作的小幅修正。

| MRI (87, 228) | 近组 | 高组 |
| --- | ---: | ---: |
| 基准真北方位 | 305.8831° | 265.0531° |
| 基准斜距 | 5.60704 km | 13.40839 km |
| 基准落点弧长 | 1.82811 km | 4.37165 km |
| 改用预测高度，距基准 | 227.68 m | 440.69 m |
| 改用早期姿态，距基准 | 192.71 m | 715.86 m |
| 仅方位变化造成的首尾间距 | 7.34 m | 19.07 m |

以上差值是条件敏感性，不能当作着陆定位误差或像点的真实拖影长度。实际拖影还依赖相机运动、探测器和图像处理。取基准落点角距 d/R，曝光期间的方位变化 Δα，则仅方位变化产生的球面首尾距离为 2R asin(|sin(d/R) sin(Δα/2)|)。

### 独立复核

运行 `node scripts/test-disr-projection.mjs`。对两组曝光的所有有效像元和三套计算条件检测 707,136 条射线，使用笛卡尔射线与球体二次方程独立判别近交点和地平线。665,182 条相交，其余 41,954 条越过地平线。所有交点反投影回原像元及原 DN。与独立算法的最大斜距差约 2.85 × 10⁻¹⁰ km。另测 42 个标定方向、144 个视图及地址、145,152 次地图格心采样和 4,608 行 CSV。这些检查验证实现的数值一致性，不衡量真实飞行件的地面定位精度。
