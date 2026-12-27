# 轨研 ORBITAL 26 · 发布目标与验收记录

**让来访者从一个真实的航天工程问题出发，查到出处，动手复核，并知道结果能说明什么。**

本轮以这些可复核的研究路线验收。网站长期保留每条路线所需的输入、换算约定、结果与限制。读者无须安装本地开发环境就能完成网页中的操作。需要追溯到任务产品时，可以用公开脚本复算。

| 研究路线 | 读者要能完成的事 | 如何判断结果可信 |
| --- | --- | --- |
| [绕月一周](https://windscode.github.io/orbital-research/#/lab?experiment=lro&t=2310) | 在 LRO 轨迹上分辨太阳和地球先后复现的时刻，改变遮挡半径，导出采样 | 对照 NASA PDS 轨道核、SPICE 遮挡窗口和独立留出时刻。区分数值误差和实际观测误差 |
| [火星的昼夜](https://windscode.github.io/orbital-research/#/lab?experiment=themis) | 选择同一格点，换观测对，核查亮温、时刻、无效像元与配准条件 | 对照 THEMIS 红外产品和 GDAL 独立读取。不同日期观测的差值不直接给出热惯量 |
| [水星探测器的装配](https://windscode.github.io/orbital-research/#/research?view=bepi) | 分开量太阳翼的结构点和网格边界，在三维模型中识别转移舱、Mio 与遮阳罩 | 标明坐标系、原点、材料来源与构型证据。用 ESA 结构与形状核复算，保留机构资料给出的不同口径 |
| [链路与接收](https://windscode.github.io/orbital-research/#/lab?experiment=relay&case=pass) | 改变站高与码率，比较采样时刻、接收时刻和队列损失，核对导出表 | 用可重放的合成场景逐帧检查通视和字节守恒。公开演示与个人研究项目的实际运行证据分别标注 |
| [火星雷达与滚转](https://windscode.github.io/orbital-research/#/research?view=sharad&trace=1233) | 追踪一条回波、同位置的地形杂波模拟与三轴姿态，切换比较样本 | 原产品逐值核对，姿态用未参与插值的记录独立复查，比较统计量保留筛选条件 |
| [一枚角锥与整颗卫星](https://windscode.github.io/orbital-research/#/lab?experiment=corner-cube) | 移动入射线，追踪三次反射，再看 LAGEOS-1 球上的排布 | 查阅 Arnold 的光学计算表，分开标明实际尺寸、布置假设和数值误差 |
| [天舟在轨补加](https://windscode.github.io/orbital-research/#/lab?experiment=refuel) | 调整贮箱站位、移液量和参考轴，核对质心与惯量变化 | 用质量守恒、质心平移与平行轴定理交叉检查，公开的补加量与假设的站位分别说明 |
| [天极与伽马暴](https://windscode.github.io/orbital-research/#/research?view=polar) | 调整时间、能段和本底，检查有无方位信息的触发数，离开后按链接重放 | 复核响应面积、零响应、统计误差、导出行及康普顿守恒。缺少完整偏振响应时不可据此反推偏振度 |
| [飞行器同尺陈列](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale) | 按标称值和结构角点量翼展，再从火箭总高切到横截面检查构型 | 核对模型坐标到米的换算、网格连接与图像边缘，区分投影宽度和厂商芯径 |
| [贝努的两帧之间](https://windscode.github.io/orbital-research/#/research?view=bennu&section=pairs) | 从实拍点到三角面，比较跨越采样前后两组像对，调整加速度积分起点 | 逐值检查 FITS，以原始 DSK 验证射线，以 FFT 验证逐点相关，以高斯求积验证位移。显式保留轨道解切换和越界点 |
| [电波穿过土星环](https://windscode.github.io/orbital-research/#/research?view=rings&geometry=1&radius=107000&band=X) | 从发射时刻重算穿环时刻、接收时刻和半径，替换环面法向 | 对照 RSS 产品的原始列和极轴修正列。把天线指向、接收功率与几何计算的适用条件分开 |
| [土卫六的三扇窗](https://windscode.github.io/orbital-research/#/research?view=disr) | 在下降相机之间投射同一条视线，切到高处曝光，检查地平线外的读数 | 复查六幅 DN 的行列、坏点和标定。分别计入球面交点和天空，不为越界点补地面坐标 |
| [双小行星间距](https://windscode.github.io/orbital-research/#/research?view=lucy&section=stereo&ids=3682,3685,3694&pick=3694) | 将一个中心移一像素，比较三帧与九帧交会的敏感度 | 与 Astropy 独立坐标变换、任务团队论文交叉检查。区分亮度中心、形状中心与短时静止假设 |
| [同一座火山，九条线阵](https://windscode.github.io/orbital-research/#/research?view=hrsc&orbit=17050&ccd=GR&body=mola&image=relief) | 换轨次、换地形，核查成像时差与中断行 | 核对 ESA 产品记录、SPICE 姿态与三次飞越几何。影像图版保留原始出处，不用拼合图反推单行时标 |
| [冥王星与九颗背景星](https://windscode.github.io/orbital-research/#/research?view=pluto&tool=stars) | 在同一幅图对照相机头信息和姿态核，再切换光行差修正 | 用两幅 LORRI 产品逐点验证计数。星场残差和亮缘拟合分别约束指向与视半径 |
| [调镜前后](https://windscode.github.io/orbital-research/#/lab?experiment=webb) | 改变波长、测光孔和分片，检查波前与孔内能量，追踪单条光路 | 从 MAST 波前产品重建孔径，用 NumPy 校核衍射。几何反射与单色标量衍射各有输入，不混作实拍星像 |
| [载人龙飞船的鼻锥](https://windscode.github.io/orbital-research/#/vehicles?model=dragon-2&part=nose) | 从发射切到接近与返回，转动鼻锥并重开分享链接，确认舱段、部件与读数 | 查任务接收与撤离日志。区分公开状态、不同任务参照和示意角度，复查遮挡、裁剪及机构联动 |
| [朱诺号的自旋与成像](https://windscode.github.io/orbital-research/#/research?view=junocam) | 切换五种时钟约定，在原始色带中追溯一处观测，再比较木卫三的亮缘残差 | 核对 EDR、RDR、相机核、姿态和轨迹。将独立筛出的 733 处亮缘与球形天体投影比较，无边缘处不补假读数 |
| [盖亚双视场](https://windscode.github.io/orbital-research/#/research?view=gaia) | 跟踪同一颗星在两个视场中的读出，换前后视次序，比较整六小时近似与实际过境间隔 | 保留星号和纳秒时标的整数精度，核对 9 个源、517 条过境记录、焦面第 4 行缺失的 AF9 和门控情况 |

## 发布条件

- 首页、研究、知识图谱、研究情报、工具、飞行器、实验、个人项目及影像均可进入，关键记录能检索、打开、分享和返回。
- 桌面和窄屏检查导航、浮层、表格、读图、三维构型、键盘操作及图文出处。核心结果应提供可读的数字或文字。
- 对照原始文件、机构文档和工程文献。为自行重建的部件和简化算法写清适用边界，保留来源与复算命令。
- 复查公开内容、产物和 Git 变更，不发布个人项目的本地路径、源文件、私有资源或内部记录。
- 完成数据与数学回归、生产构建、产物体积检查、GitHub Actions 发布，并在 GitHub Pages 重新打开关键路线。

## 读者可以复查的数值

观察条件比单个数字更重要。下表的数值只适用于给定的原件、时刻、坐标系和筛选条件。脚本从仓库根目录执行。各专题另附获取大体积原件的方法。

| 对象 | 本地检查与代表性结果 | 复核入口 |
| --- | --- | --- |
| LRO | 以 2026-09-02 00:30 UTC 为起点，从 241 个状态恢复 7,201 个一秒采样。与 SPICE 对照，位置最大差约 3.22 mm。默认中心视线下两次复现相隔约 455.70 s。这里检验的是插值。 | [重建脚本](../public/repro/lro_pass.py) |
| THEMIS | 5 个亮温产品各 43,621 个网格位置，三种像对，1、5、11 像元窗口。保留无效区及不同日期的太阳高度。 | [原始投影](../public/repro/themis_pair.py) · [高程与光照](../public/repro/themis_terrain.py) |
| MRO | 12,584,000 个雷达与模拟样本逐值核对。以姿态锚点外的 6,292 组姿态比较，峰值偏差约 0.000050°。 | [剖面](../public/repro/sharad_vlr.py) · [滚转](../public/repro/mro_roll.py) |
| POLAR | 原始触发 248,499 条，筛选后 243,899 条。能谱、本底和散射方位各有独立条件。 | [天极方法](POLAR_V26.md) |
| 贝努 | 在固定规则下，65 → 69 有 31/32 个可比窗口的归一化相关系数至少为 0.90，69 → 70 为 0/24。先检查可比窗口数量，再检查得分。 | [相机与形状核](BENNU_V26.md) |
| DISR | 237,568 个表格读数，707,136 条射线中 665,182 条与球面相交，41,954 条朝向天空。 | [下降相机](HUYGENS_DISR_V26.md) |
| Lucy | 七对产品共 7,203,284 个信号与不确定度位置。飞离三帧的末帧中心移动一像素，向量改变约 251 m。改用九帧约为 2.7 m。 | [飞掠交会](LUCY_V26.md) |
| HRSC | 54 个几何解、36 处行时检查和 2 个缺口。复核行时误差小于 1 µs。 | [九线阵](../public/repro/hrsc_pass.py) |
| 韦布望远镜 | 两次反演共享 38,822 个有效位置。2 μm、0.080″ 半径下，孔内能量从约 63.60% 变到 66.12%。另按 20 组条件比较 FFT 取样。 | [星像、孔径与四镜光路](WEBB_V26.md) |

[设计与工程取舍](DESIGN_REVIEW_V26.md) · [早期 36 个专题](STUDY_REVIEW_V26.md) · [知识正文](KNOWLEDGE_REVIEW_V26.md) · [情报](BRIEFING_REVIEW_V26.md) · [早期实验](LEGACY_LAB_REVIEW_V26.md) · [个人项目披露范围](../research/project-public-review-v26.json)

各项回归用于判断页面、固定样本和算法的行为是否符合所列预期，不能据此推断整机几何精度、飞行软件合格性或实际任务运行状态。

## 发布前实测 · 2026-12-27 UTC

- 在 Node.js 22 上从仓库根目录执行 `npm test`，110 个测试命令顺序完成。开发时另做原始数据复核。默认测试只读取随仓库发布的资料，避免把第三方接口可用性当成测试通过条件。
- 运行 `npm run build` 和 `npm run check:bundle`。生产预览包含 1,522 个文件，共 410,851,651 字节。这是全部档案的体积。首页启动脚本合计 384,708 字节，gzip 后 136,547 字节，不含动态实验、图片和三维数据。部分延迟模块仍超过 500 kB。
- 逐型浏览的附加脚本从开发阶段的 1,450,608 字节降到 148,433 字节。检索说明与实拍目录按操作分别加载。独立检查全部 76 个型号的比较字段、检索范围和对应模型。76 张透明渲染图与源 GLB 和机位逐一绑定。见[渲染记录](../research/fleet-renderings-v26.json)和[检查程序](../scripts/test-fleet-portraits.mjs)。
- 桌面端用 JunoCam 搜索得到朱诺号，打开“动手复核”进入木卫三观测。返回后保留筛选条件和读到的段落。第 28 次读出的红带没有通过筛选的亮缘，页面给出原记录和可切换的示例。原始时标和仪器核的残差均方根分别为 15.204、5.589 个等效像元。见[方法说明](JUNOCAM_V26.md)。
- 在 390 像素视口检查 Gaia 第 4 行 AF8 和前后视场的不同读出。按 [ESA 的 DR4 数据约定](https://gea.esac.esa.int/archive/documentation/GDR4/Gaia_archive/chap_datamodel/sec_dm_astrometry/ssec_dm_epoch_astrometry.html)，第 4 行没有 AF9。共剔除 64 个空位，5,087 次成功拟合中有 4,242 个沿扫描方向的观测用于解算。见[时刻与焦面](GAIA_V26.md)。
- 窄屏端测试朱诺号与盖亚的跨搜索对比。原表在 390 像素视口内需要横移才能看到第二项，调整后在 320 和 390 像素视口内分别占 252 和 322 像素，单元格未溢出。切到实拍目录，39 个型号有实拍。打开 TIROS-1 照片可以看到原机构、日期和读数限制，并可用 Escape 返回。
- 公开文件检查覆盖源码、研究记录、文档、静态目录和最终产物。包含全部 149 份 GLB 元数据。已移除一次文献访问生成的临时签名重定向，仅保留公开档案入口。AerospaceSimUE 按只读代码和已有记录核查，未编译、运行或分发该工程。

## 第一次线上核验 · 2026-12-27 UTC

- [主分支 239df97](https://github.com/Windscode/orbital-research/commit/239df97b5376bcd0d16f6ae551749ce3dc931d89) 经 [Pages 工作流 52048372604](https://github.com/Windscode/orbital-research/actions/runs/52048372604) 的构建与部署作业发布。用浏览器直接访问 GitHub Pages 项目地址核验。
- 桌面首页时间尺由 2310 s 前进 1 s，带入 LRO 实验为 2311 s，读到 01:08:31 UTC。跳到复现区，太阳和地心分别约在 02:15:21.2、02:22:56.9 露出，约差 7 分 36 秒。390 像素视口下时间控制区右缘多出 6 像素，已在后续修订中校正，本地生产预览 320 与 390 像素复测均未溢出。
- 线上 JWST 的 2 µm、0.08″ 测光孔读到 63.60% 与 66.12%，键盘可进到 2001 nm。JunoCam 两个时钟口径读到 15.204 和 5.589 个等效像元。1280 × 800 视口中进入朱诺号焦面近景，再切到磁强计，模型和部件说明同步。
- 03:35:36 UTC 运行 [部署校验](../scripts/check-deployment.mjs)，主页、入口 JS 和 CSS、实际观测、影像与模型共 13 份资源，合计 6,137,403 字节，SHA-256 全部一致。仅本地 HTML 的 Windows 行尾按 Git 检出格式归一为 LF。该次抽样不代表后续版本或全部资源。
