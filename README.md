# 轨研 ORBITAL

个人航天仿真研究站。用任务团队公开的观测、轨迹、图纸和实验记录，检验一个工程判断。

[进入研究站](https://windscode.github.io/orbital-research/) · [按问题选专题](https://windscode.github.io/orbital-research/#/research) · [本版验收](docs/V29_ACCEPTANCE.md) · [第 28 版实测](docs/V28_ACCEPTANCE.md) · [第 27 版实测](docs/V27_ACCEPTANCE.md) · [第 26 版实测](docs/V26_ACCEPTANCE.md) · [源码](https://github.com/Windscode/orbital-research) · v29.0.0 · 2026-12-27

## 从一次测量开始

| 问题 | 在浏览器里试一次 | 数据与方法 |
| --- | --- | --- |
| 两包遥测可以确定热导吗？ | [选第 4、6 包的 A 端温度](https://windscode.github.io/orbital-research/#/project?section=thermal-inference&packets=46&sensor=A)，先看两段可行热导，再加入 B 端，试试把采样时刻换成地面收齐时刻。 | [热网络与遥测反演](docs/THERMAL_INFERENCE_V29.md) |
| 三条电压能确定三维电场吗？ | [沿 JUICE 的四个探针找基线](https://windscode.github.io/orbital-research/#/research?view=rpwi&mode=1&lp=2)。给第一路加 1 mV，观察闭合差，再改为给共用探针 LP1 加偏差。 | [布置、接线与独立解算](docs/RPWI_V29.md) |
| 同样差 60 cm，能用同一张图解释吗？ | [把陆地卫星一号和 JUICE 放在同一把尺上](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&pair=landsat-1,juice)。对读两份不同的展开尺寸，再切到 MAVEN 看磁强计参考点。 | [资料定义与相机方向](docs/WING_SCALE_V29.md) |
| 太阳翼在热盾边缘怎样转动？ | 在[帕克探测器近太阳示意](https://windscode.github.io/orbital-research/#/vehicles?model=parker-solar-probe&part=solar&spot=secondary&assembly=encounter)切到巡航构型。再查看电鞭、尾杆和太阳风杯。 | [热盾、翼端与出处](docs/PARKER_V29.md) |
| 插值点齐全，为什么仍然不能给出位置？ | [比较两段星历](https://windscode.github.io/orbital-research/#/research?view=oem&case=shared&t=150&method=linear)，切换插值方法，检查用到的行号。再看[有记录却不可用的 180 秒](https://windscode.github.io/orbital-research/#/research?view=oem&case=gap&t=180)。 | [OEM 文件与独立复算](docs/OEM_V29.md) |
| 卡西尼底片上的一个亮点，对应文件中哪几个字节？ | [停在第 512 行、第 511 列](https://windscode.github.io/orbital-research/#/resources?bench=jpl-vicar&step=operation&row=512&col=511&mode=dn&raw=1)，对比标定前后的 IMG，按内标计算文件偏移。 | [VICAR 原件与读取规则](docs/WORKBENCH_V29.md) |
| 猎户座的导航相机和翼端相机各朝哪里？ | [从转接段的镜头出发](https://windscode.github.io/orbital-research/#/vehicles?model=orion&part=cameras)，换到[翼端机位](https://windscode.github.io/orbital-research/#/vehicles?model=orion&part=cameras&spot=wing-1)，再退到整船尺度。 | [机位、剖切与标注核验](docs/MODEL_VISIBILITY_V29.md) |
| 露出两成日面，仪器能收到两成直射光吗？ | [在蓝色幽灵号着陆点看日食](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&band=red)，换波段、光轴及曝光时长。[逐点读着陆区图版](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&look=shadow)。 | [几何、测光与积分](docs/LUNAR_ECLIPSE_V28.md) |
| 月面望远镜怎样定位一颗星？ | [从嫦娥三号的一帧星位出发](https://windscode.github.io/orbital-research/#/research?view=change3&point=3)，换成图心约束。再沿[三维光路](https://windscode.github.io/orbital-research/#/vehicles?model=change-3&part=lut-mirror)查转镜和焦面。 | [指向及测光](docs/CHANGE3_V28.md) |
| 看见彗星相差几十角秒，为什么拖影几乎一样长？ | [切换火星中心与天问一号](https://windscode.github.io/orbital-research/#/research?view=hiric)，在相同的 30 秒内比较轨迹。用时标错读作对照。 | [三次观测的视差](docs/HIRIC_V28.md) |
| 飞轮卸载时，工具读出的星光记录里少了什么？ | [调到开普勒 K2 长采样 LC 108605](https://windscode.github.io/orbital-research/#/research?view=k2-drift&lc=108605)，读取轮速和质量位，再改用 Lightkurve 默认筛选。 | [原文件和读取规则](docs/K2_DRIFT.md) |
| 激光回波残差有几米，能判断是哪一站不准吗？ | [固定日本下里站第 3 点](https://windscode.github.io/orbital-research/#/research?view=slr-forecast&station=simosato&point=3)，先核对 CRD 的预报头，再只换一份 CPF。 | [三站四份预报](docs/SLR_FORECAST_V26.md) |
| 两颗探测器记录同一次磁场转向，时间戳怎么对齐？ | [比较天问一号和 MAVEN](https://windscode.github.io/orbital-research/#/research?view=momag&row=591)，把最近时间改为同行，观察第一次回落过零落在哪两次采样之间。 | [原表和坐标投影](docs/MOMAG_V27.md) |
| 一条回波能告诉我们火星地下有多深吗？ | [走完三步](https://windscode.github.io/orbital-research/#/research?guide=depth)，先核对轨道、地形杂波，再在祝融号记录上改变对齐、滤波和相对介电常数。 | [祝融号雷达](docs/ROPER_V27.md) |
| 空间站添了新翼，旧翼的哪些故障仍影响供电？ | [选中 1B 通道](https://windscode.github.io/orbital-research/#/research?view=iss-power&channel=1B)，数改接的电池串，对照分流电流和对应的三维构型。 | [计数与接线](docs/ISS_POWER_V26.md) |
| 月球背面飞行的 LRO，先见太阳还是先见地球？ | [在首页定位日心再现](https://windscode.github.io/orbital-research/#/home?t=6321.2)，把滑块向左移 0.1 秒。进入[同一时刻的实验](https://windscode.github.io/orbital-research/#/lab?experiment=lro&t=6321.2)，调整遮挡半径，比较日心与日缘。 | [LRO 重建星历与地形](public/repro/lro_pass.py) |
| 为什么三次观测的拟合残差很小，还是量不准距离？ | [选中露西号飞离时的三次曝光](https://windscode.github.io/orbital-research/#/research?view=lucy&section=stereo&ids=3682,3685,3694&pick=3694)，把最后一幅的卫星中心移动一个像素，再用九幅做同一次扰动。 | [交会、曝光与相机指向](docs/LUCY_V26.md) |
| 韦布调镜以后，星光去哪了？ | [比较两幅实测波前](https://windscode.github.io/orbital-research/#/lab?experiment=webb)，先固定测光半径改变波长，再单独替换一片主镜的数据。 | [光程差、衍射与几何光路](docs/WEBB_V26.md) |
| 采样接触前，两张照片里能找到同一块石头吗？ | [选择一个局部窗口](https://windscode.github.io/orbital-research/#/research?view=bennu&section=pairs&pair=69&patch=22)，检查匹配度。改用接触后的帧，寻找失效的对应关系。 | [相机、形状模型与惯性测量](docs/BENNU_V26.md) |
| 火箭总高和直径能说明助推器的安装方式吗？ | [把长征五号和阿丽亚娜 6 放在同一标尺上](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&axis=height&pair=long-march-5,ariane-6&level=1&cut=1)，沿箭体移动截面，核对芯级和助推器。 | [尺寸口径与几何校核](docs/LAUNCHER_REVIEW_V26.md) |
| 数据采到了，为什么地面没有收到？ | [重放一次合成过站](https://windscode.github.io/orbital-research/#/lab?experiment=relay&case=pass)，改变站高与码率，逐帧查通视、排队和实际接收量。 | [AerospaceSimUE 公开技术解读](https://windscode.github.io/orbital-research/#/project?section=architecture-study) |

还可以从[火震](docs/INSIGHT_V27.md)、[月面负离子](docs/NILS_V27.md)、[火星立体摄影](docs/VIKING_V27.md)、[亚毫米观测](docs/SUBMM_V26.md)或[和平号太阳翼](docs/MCSA_V26.md)的复算笔记进入。

这些链接保留了观测、时刻或实验条件。专题内的文件表和复算说明给出输入版本、坐标约定与误差来源。阅读记录和笔记保存在设备上。

[历史专题复核](docs/STUDY_REVIEW_V26.md) · [基础笔记审校](docs/KNOWLEDGE_REVIEW_V26.md) · [观测笔记审校](docs/KNOWLEDGE_REVIEW_V28.md) · [研究情报审校](docs/BRIEFING_REVIEW_V26.md) · [既有实验检查](docs/LEGACY_LAB_REVIEW_V26.md) · [资料署名](THIRD_PARTY_NOTICES.md)

## 内容与功能

| 模块 | 当前内容 |
| --- | --- |
| 研究专题 | 69 份专题与 16 条三步阅读指南。可以按研究问题、资料类型筛选，用阅读队列返回未完成的比较 |
| 知识库 | 75 篇笔记、75 个图谱节点、288 条关系、30 条学习路线。目录、星图和弦图共享正文检索结果，可带着问题和页码返回 |
| 工具与数据 | 131 项工程软件、数据服务与开放档案。37 份工程实例均可分享所在步骤，17 份带有可恢复的试算条件。51 项工具标注公开应用依据，另有原生文件、工具对比与输出图版 |
| 研究情报 | 52 条技术分析，83 个维护来源，覆盖机构、企业、论文、软件数据与专业媒体。支持来源关注、筛选、关联与提案 |
| 飞行器档案 | 77 型历史与现代任务选编，公开参数、系统说明、参数推断与不确定性 |
| 三维结构 | 77 件可拆 GLB 配有预览和构型记录，805 个部件可直接定位。44 型提供 301 幕导览。下载与档案内的[模型量尺](docs/MODEL_UNITS_V29.md)逐型列出坐标单位、参考长度和可量部件。支持正交观察、三向剖切、部件隐藏、隔离、拆分与视图导出。另有 NASA 馆藏原件 73 份与 ESA 官方外部构型文件 44 件。三类资料按任务归并为 143 组 |
| 影像图鉴 | 107 幅图，包括 82 幅实拍或任务发布图、7 幅官方示意、4 幅观测数据图、12 幅技术图解和 2 幅生成概念图 |
| 个人项目 | 由时间、几何、热量与接收四个问题进入架构。用两处温度和收齐记录对照热导反演的两种解。月面光学手记从真实站址推算日食，比较两波段直射、双孔交叠与按接触时刻分段的曝光积分。另有销孔承压试验的双分支曲线、四次求解和光学标距。FloWave 摆架六次振荡与两档实体网格的惯量对照。三代板卡归档的 36 路端点与 22 路区间能量对读、11 个可定位测点。七件材料温度场的六次历史运行、装配输入摘要错配与可下载样本。另有 6 个架构层、7 个流程步骤、9 个技术专题、5 个场景、35 条实现说明、6 组历史验证记录；材料来源与自由伸长计算、完整装配载入、双温场换热、完整液体场和接触专题 |
| 交互实验室 | 12 项实验，包括月背遮挡、火星亮温、韦布波前、角锥反射、在轨补加与中继接收。三座 ILRS 测站的 22 个标准点与下里站 89 次单发记录。旅行者 1 号几何距离与接收光行时的 13 组地心星历，另有六种轨道预设、六参数编辑、NASA 地球纹理、三维传播与地面轨迹；霍曼升轨与平面变化预算；一阶 J₂ 漂移示意；Euler / RK4 / Verlet 误差与收敛验证 |
| 研究方案 | 5 组实施方案、20 项人工检查步骤；关联知识、工具与任务档案 |
| 任务与系统专题 | SOHO 恢复事件、地面热模型与五份 EIT 文件。Apollo 11 的五次程序告警，逐次对照 NASA 报告、地空通话与 MIT 工程备忘录。Europa Clipper：三个科学问题、九种仪器与无线电科学、四项工程取舍、六个任务节点、三类现有资料；27 项来源及任务图版 |
| 公开数据研究 | Landsat 7 的两块五波段原网格窗口、Swift XRT 两份 FITS 的事件与光变。另有 Galileo ASI：829 行压力/温度、实际采样时间、单位转换与选区统计；NACA 0012 三工况共 1539 个压力点、逐面元积分与采样敏感性；MRO 289 个 Horizons 状态、轨道投影与数值误差；均提供原文件、校验清单和独立 Python 复算 |
| 文章内计算 | 五观测加权最小二乘；NASA 三网格 GCI；两自由度模态截断反例；Apollo 11 两舱质量、重心和惯量重构 |
| 计算算例 | 两热容换热、单面辐射、Sputnik 质量分布；解析对照、稳定性、功率预算、惯性张量、JSON/CSV 和独立 Python 复算 |
| 研究路线 | 6 个跨学科问题，18 个模型层级、24 个研究步骤、131 项跨目录引用；真实任务影像、输入检查、验收条件与资料包导出 |
| 阅读工作台 | 69 个专题之间有 138 条延伸阅读。57 个问题连接 138 篇文章。按材料找资料、全站搜索、深链接、章节目录、字号切换、书签、笔记、已读状态与本地备份恢复 |

首页月面以 NASA SVS 发布的反照率和高程绘制，轨迹采用 PDS 重建星历。阅读页面采用浅色背景，图谱、轨道与三维工作区采用深色背景。页面适配手机、平板和桌面；内容目录、数值实验、项目深度页与 Three.js 按需加载。

## 本地运行

开发与构建需要 Node.js 22 和 npm。测试还需要 Python 3。可设置 PYTHON 指向本机解释器。离线回归使用已保存的样本。重新获取原始观测与 SPICE 核时，按各专题说明另外安装科学计算依赖并预留缓存空间。

~~~bash
npm ci
npm run dev
~~~

访问 http://127.0.0.1:5173/ 。Windows 可运行 Start-Orbital.cmd；按 Ctrl+C 停止服务。

~~~bash
npm test
npm run build
npm run check:bundle
npm run preview
~~~

三维回归默认检查重点机位。运行 `node scripts/test-model-visibility.mjs --full` 可以额外检查全馆两种画布下的部件和导览。修改几何、剖切或机位逻辑后建议执行，见[检查结果与限制](docs/MODEL_VISIBILITY_V29.md)。

构建产物位于 dist/。预览地址 http://127.0.0.1:4173/ 。Vite 使用相对 base，静态图片、字体、延迟模块、Worker 和 GLB 均支持 GitHub Pages 的项目子目录。页面路由使用 hash，无需服务器重写。

## 部署

main 分支每次推送后，GitHub Actions 依次安装锁定依赖、运行检查、构建、检查入口体积，并发布 dist/ 到 GitHub Pages。工作流位于 .github/workflows/pages.yml，Pages 来源设为 GitHub Actions。需要重新运行时，可使用 Actions 的手动触发入口。

Pages 只部署静态网站，没有服务器、账户或数据库。书签与研究笔记保存在当前浏览器；本地开发站与公开站属于不同来源，迁移记录时使用知识库中的导出与恢复功能。

## 数据与源码组织

- src/：React / TypeScript 界面、Three.js 几何、阅读状态、搜索与数值计算。
- research/learning.json、knowledge-graph.json：知识内容与依赖图谱。
- research/library.json：工具与数据选型条目。
- research/vehicles.json、briefings.json：任务档案与研究情报。
- research/intelligence-sources-v9.json、intelligence-maintenance-v9.json：共享来源库、搜集模板、纳入条件及更新记录。
- research/orbital-lab-v9.json：轨道实验公式、独立基准、坐标约定与 11 项原始资料。
- research/orbit-imagery-v9.json：NASA 地球底图的来源、署名、处理与映射记录。
- research/model-research-v8.json：56 型构型核对、结构特征与近似范围；其来源分组记录同时保留。
- [个人工程概览](research/project-public-review-v26.json)与[光学核对摘要](research/project-optics-review-v28.json)记录此次只读检查、公开复现和适用范围。
- research/project-deep-dive.json 保留早期 AerospaceSimUE 技术说明。
- research/project-deep-dive-sources.json：源码读取范围及证据等级。
- research/project-reassessment-v10.json 记录 v10 源码复核、案例、验证矩阵与历史记录的修订依据。
- research/research-dossiers-v10.json：六个跨学科研究专题、来源候选与调查结论。
- research/content-additions-v10.json：知识和工具扩充的完整来源核查记录。
- research/media-*.json：逐图说明、来源、署名与使用条件。
- research/*review*.json、source-availability*.json：不同轮次的核查记录；较早记录是历史快照。
- public/data/ 和 public/repro/ 保存观测裁窗、读数、清单与复算程序。
- [三维注册表](src/modelRegistry.ts)指定型号和构型的加载入口。新增型号需同时提供档案、部件证据、构建方法、图像与检验。执行 `node scripts/export-models.mjs --vehicle 型号标识` 更新单型，整批新增或重排时可用 `npm run models:export`。导出文件保留来源，和页面共用建模实现。
- [研究目录](src/studyCatalog.ts)和[连读关系](src/research/continuations.ts)按稳定的条目标识连接。更新关联图后运行 `node scripts/reading-thumbnails.mjs --write`。阅读预览不参与数据运算。
- research/project-public-review-v26.json 记录个人项目的公开范围和复核方法。
- public/images/、public/fonts/、public/models/：离线资源、字体许可、GLB、模型来源 JSON 与 WebP 预览。
- scripts/：内容契约、图谱、数值、模型、导航、恢复和构建体积检查。

更改目录数据后，dev、test 和 build 的前置步骤会自动更新首页子集。更改模型或部件资料后，重新导出并运行相应回归。下面以单独重绘水星飞船为例。渲染环境使用 Python 3.13 和 bpy 5.3.1。多型变化时逐型指定 ID，并在更新图像后核对相应机位。

~~~bash
npm run models:export
python scripts/render-fleet.py --series portraits --shot mercury
node scripts/test-fleet-portraits.mjs --record mercury
npm test
~~~

## 资料与验证范围

资料以官方文档、机构档案、论文与项目仓库为主要来源。核查日不代表所有链接当前仍可访问；内容变更应保留构型、版本、日期和证据来源。

三维模型是外部构型与功能级内部结构示意，不能当作实测 CAD、制造图纸或完整质量账本。例如 ISS 可切换多期供电构型，Galileo 表达高增益天线未能正常展开的状态，SLIM 表达设计着陆姿态。模型单位和机位归一化方式因型号而异。量尺寸请按各型记录换算，不能直接把展示宽度当作实物尺寸。剖切开口不生成实体封盖，不能据此进行质量或有限元计算。

AerospaceSimUE 页来自只读源码和历史记录审查。本次没有构建或运行 UE 仿真；记录明确区分源码已实现、已读测试代码、历史验证和后续研究。本站不分发 UE 项目的源代码与大型资产。网页仅展示适合公开的技术说明和脱敏摘录。

轨道观察与数值积分采用点质量二体引力，数值台使用有限精度开普勒参考解；另有圆轨道霍曼升轨、平面变化预算及一阶 J₂ 平均方向漂移示意。它们没有完整摄动力传播、阻力、第三体、有限推力或任务级误差预算。测试验证结构、接口、有限几何、误差行为和状态恢复，不能替代独立科学审查或真实任务验证。

## 资源使用条件

第三方照片、任务图、字体和依赖分别适用原作者的许可，见 [资源署名与使用条件](THIRD_PARTY_NOTICES.md) 及对应清单。公开仓库不自动赋予第三方内容额外使用权。

本仓库暂未为原创代码指定统一开源许可证。尤其 ESA 的 Euclid 图像适用 ESA Standard Licence，不能视为公有领域或由代码许可证覆盖。

## 版本沿革

下文记录各版交付时的页面与数量，插图为当时存档。当前入口和适用条件请参照上文。

- [第 29 版](docs/V29_ACCEPTANCE.md)把月缘事件、工程实例和图谱检索写入地址。新增温度反演、探针差分、OEM 核验、OCM 字段勘误、任务调度、分段曝光与恒星角距复查。重建[陆地卫星一号](docs/LANDSAT_1_V29.md)、[JUICE](docs/JUICE_V29.md) 和[帕克探测器](docs/PARKER_V29.md)，重新测量三维部件在画面中的可见区域。
- [第 28 版](docs/V28_ACCEPTANCE.md)从月面日食进入双孔光学、嫦娥三号月基望远镜、K2 和天问一号彗星成像。
- [第 27 版](docs/V27_ACCEPTANCE.md)对照天问一号与 MAVEN、祝融号雷达、嫦娥六号负离子、InSight 火震和海盗一号双目图像。
- [第 26 版](docs/V26_ACCEPTANCE.md)重构首页与研究入口，补充光学、天文观测、测距、机构构型和仿真验证。详见[设计与工程审查](docs/DESIGN_REVIEW_V26.md)。

![土星环观测台、飞行构型转台、M67 星区双图与卡西尼相机读片](docs/screenshots/v25-observatory.jpg)

## v25 · 土星环观测室、飞行构型与科学文件

- 从 2005 年第 7 圈出掩的 X、S 两份接收记录读取 B 环和环缝，按半径放大，检查当地的热噪声门限，导出当前区段的 CSV。附完备的 PDS 表格、标签及重建脚本。首页的三张照片可切换拍摄方向和日期。[土星环观测台](https://windscode.github.io/orbital-research/#/research?view=rings&radius=107000&field=tau) · [五张实拍](https://windscode.github.io/orbital-research/#/images?collection=saturn)
- 型号总目按任务关联本站拆解构型、NASA 的 GLB 与 ESA 独立发布的 OBJ。三个任务共九种构型支持同步旋转对照。新增惠更斯、火星快车、金星快车、盖亚、普朗克与赫歇尔的可拆研究模型，每组部件注明几何依据。[构型转台](https://windscode.github.io/orbital-research/#/vehicles?exhibit=index&pose=cassini&comparePose=huygens) · [惠更斯实验平台](https://windscode.github.io/orbital-research/#/vehicles?model=huygens&part=instrument-deck)
- 在 VICAR 底片上逐列读取未标定 DN 与辐亮度因子，在 M67 的天球图和自行图之间追踪同一个 64 位源编号。工具实例还公开土卫二任务设计星历、天线论文的实测增益及有限元节点数据。[卡西尼 WAC](https://windscode.github.io/orbital-research/#/resources?bench=jpl-vicar) · [Gaia DR3](https://windscode.github.io/orbital-research/#/resources?bench=gaia-archive) · [软件样本出处](public/data/software-v25/sources.json)
- 由星图的学习路线进入射频链路与星表匹配，再回到原始观测。Gaia DR4 简报对照两次发布的源编号、角距离和关联标志。个人项目首页可以选钢板试验载荷，从峰前、峰后交点直接定位原记录。[知识图谱](https://windscode.github.io/orbital-research/#/knowledge?view=graph&path=saturn-receiver) · [Gaia DR4 数据表](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Fgaia-dr4-release) · [AerospaceSimUE 工程研究](https://windscode.github.io/orbital-research/#/project)


## v24 · 贝努采样、飞行器尺度与工程软件实例

- 在贝努采样的 117 次 SamCam 曝光中选取 14 帧。拨动影像可以辨认取样头接触前后的碎石，拖动分界线可以对读相隔 1.219 秒的两幅照片。一帧附完整标定 FITS 和 PDS4 标签，可读取任意像元。在情报页还能追到地面天平上的 121.6 克，以及后来归还馆藏的两份分样。[采样连拍](https://windscode.github.io/orbital-research/#/home?exposure=6) · [接触图对](https://windscode.github.io/orbital-research/#/images) · [样品档案](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Fbennu-sample-ledger)
- 四个展开构型按实长投影到同一把 20 米标尺。本站建模新增 OSIRIS-REx、Dawn、Juno、Kepler、Lucy 和 InSight，可把链接直接定位到取样臂、磁强计伸杆等特定部件。另收录 NASA 发布的 44 件三维原模，可旋转、查看线框和下载发布版本。两组收录中有 8 个型号重叠。[尺度对照](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale) · [拆看 TAGSAM](https://windscode.github.io/orbital-research/#/vehicles?model=osiris-rex&part=tagsam-arm) · [机构原模馆](https://windscode.github.io/orbital-research/#/vehicles?exhibit=external)
- 工具与数据目录收录 112 项。16 份工程实例分别介绍输入、操作、输出、验收方法和适用条件，并链接 54 处一手资料。pyNastran 可读入小型机载面板的 BDF 核对面积、质量与质心，REBOUND 可检查三种步长的行星位置误差，RTKLIB 和 SU2 提供原生结果文件。[工程实例](https://windscode.github.io/orbital-research/#/resources?bench=pynastran) · [行星积分实测](https://windscode.github.io/orbital-research/#/resources?bench=rebound-nbody)
- 手机页首可横滑切换栏目。页尾保留本标签页最近读过的资料，也可直接清除记录。[手机实景](docs/screenshots/v24-mobile.jpg)

## v23 · 概念星图、工程输出与任务图册

- 63 篇笔记分布在八个学科区域。总览可以直接选中具名概念，选中后保留相邻学科的位置，沿先修关系、验证依据或学习路线打开正文。图面支持方向键、拖动、缩放和全屏。[概念星图](https://windscode.github.io/orbital-research/#/knowledge?view=graph)
- 软件名录与工程输出并排。可以查找工具、比较输入与输出，或用放大镜检查 SPICE 火星地面轨迹、SU2 马赫数场、GDAL 假彩色影像，旋转和剖切 Gmsh 的四面体网格。[工程软件与数据](https://windscode.github.io/orbital-research/#/resources) · [制图方法与来源](research/instrument-plates-v23.json)
- 知识库将实物图版和笔记检索放进同一视图。情报工作区按观测日期呈现 Hera 整星测试、抵近成像和双通道观测，简报仍按其来源的发布日期查阅。[知识与方法](https://windscode.github.io/orbital-research/#/knowledge) · [Hera 图册与研究情报](https://windscode.github.io/orbital-research/#/intelligence) · [影像出处](research/media-editorial-v23.json)
- 页首的站点索引可直达星图、来源库、实验室和个人工程项目。阅读器在正文起始处提供官方文档、原理和算例入口。手机使用单列型号资料和影像索引。

## v22 · 学科关系与资源索引

- [知识图谱](https://windscode.github.io/orbital-research/#/knowledge?view=graph)将 63 篇笔记与 229 条关系统计到学科环。可选择学科、跨学科关系或单篇笔记，查看关系类型、原文、先修与路线。窄屏也可直接操作图谱。[知识库](https://windscode.github.io/orbital-research/#/knowledge)从带出处的观测图版进入方法笔记。
- [工程软件与数据](https://windscode.github.io/orbital-research/#/resources)将 100 个条目接到领域与使用条件矩阵。18 个软件采用经出处核对的项目标识。可旋转和剖开真实 Gmsh 网格，下载教学几何及网格原件。
- [情报档案](https://windscode.github.io/orbital-research/#/intelligence)提供 Hera 两种仪器的观测对读和按月查询。[来源库](https://windscode.github.io/orbital-research/#/intelligence?view=sources)按发布类型和证据用途组织 70 个来源，点击或用键盘选择流带会筛选实际名录。
- 首页可切换四份 SOHO 极紫外曝光并放大日冕，各通道使用显示伪彩。研究索引用实物图版选择资料形态，飞行器的陈列随地区筛选切换。轨道实验室增加轨道形状缩略图与手机预设选择器，个人项目与影像图鉴提供直接进入原资料的选片台。

## v21 · SOHO 恢复与仪器档案

- [SOHO 失联以后](https://windscode.github.io/orbital-research/#/research?view=soho)并排展示恢复日记与事件表，保留两者的时间精度。可以检查 1998 年 10 月 13 日的五份 EIT 曝光、读取原始像元，下载 FITS 与复算脚本。
- [CTIM 遥测](https://windscode.github.io/orbital-research/#/resources?task=telemetry-packets)读取实际地面包流与任务字典。[旅行者等离子体波档案](https://windscode.github.io/orbital-research/#/vehicles?read=vehicle%2Fvoyager-1)对照宽带波形、频谱、密度标记和电场天线构型。
- [个人项目的销孔钢板试验](https://windscode.github.io/orbital-research/#/project?section=bearing-test)可对齐峰前与峰后的载荷、历史求解和局部光学测量。[嫦娥六号 NILS](https://windscode.github.io/orbital-research/#/intelligence?view=missions&mission=change6-nils)对照实测计数、发布版本、仪器团队与论文。
- [研究索引](https://windscode.github.io/orbital-research/#/research?material=bench)支持按资料形态交叉筛选。知识图谱可针对当前笔记展开先修顺序，轨道实验室可从地心接收时刻回算对应的星上发射历元。

## v20 · 空间测光与卫星测地

- [TESS 测光台](https://windscode.github.io/orbital-research/#/research?view=tess)读取同一组采样编号的目标像元和光变产品，允许逐像元修改孔径、切换科学产品及导出自定义结果。原始数据、223 帧节选和复算脚本均在页面中列出。
- [地面摆架惯量实验](https://windscode.github.io/orbital-research/#/project?section=swing-inertia)对照大学公开资料和 AerospaceSimUE 的计算记录，提供实验照片、原几何渲染、配对结果及模型误差。
- [卫星激光测距](https://windscode.github.io/orbital-research/#/lab?experiment=laser-ranging)支持按测站和单发记录查看，六份[任务沿革](https://windscode.github.io/orbital-research/#/intelligence?view=missions)区分事件历元、公告发布和产品归档。
- 研究列表支持收藏，全站检索与专题索引使用同一组案例。笔记草稿在同一浏览器标签页内可恢复。

## v19 · 观测与工程记录（2026 年 11 月 20 日）

| 入口 | 可检查的材料 |
| --- | --- |
| [五月的耀斑与地磁暴](https://windscode.github.io/orbital-research/#/research?view=space-weather) | 三份 GOES-18 科学版 netCDF、4,320 个分钟值与 GFZ 的 40 个三小时定值。在时间轴上定位峰值和采样不足的一分钟，可以下载 XRS 与 Kp 的对齐表。 |
| [维京一号着陆器](https://windscode.github.io/orbital-research/#/vehicles?read=vehicle%2Fviking-1-lander) | 两幅着陆日相机原幅、归档灰度与缺列。由照片定位模型里的双相机和脚垫。六个早期及现代民用型号补有具体观测或数据产品。 |
| [InSight 的 S0173a 火震](https://windscode.github.io/orbital-research/#/resources?task=mars-seis) | 195 条 miniSEED 记录、三轴共 28,800 个计数、台站方向和人工拾取。可切换到时窗口并下载对应样本。 |
| [三代板卡记录](https://windscode.github.io/orbital-research/#/project?section=recording-comparison) | 三个历史版本、两帧、36 个通道，查看区间内热量、累计端点差和测点坐标。工程页附去除本地环境信息的摘录和独立读取程序。 |
| [Terra 积雪产品](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Fterra-data-transition) | 对读 NASA 任务公告、NSIDC 资料交付安排，以及同日 Terra 与 Aqua 的两份颗粒元数据。 |
| [情报来源库](https://windscode.github.io/orbital-research/#/intelligence?view=sources) | 67 个入口的访问记录，3 项入口修正，7 项需进一步复核；稿件核查与访问状态各有记录。 |

空间环境、热层阻力、系统工程三篇既有笔记已重写或补充实际案例。知识目录支持保留关键词和领域的链接，工具目录支持分享选型条件与对比。型号档案收拢了 28 个通用建模段与 40 处重复限制。首页、读图、观测图表及资料下载保留原发布方署名与时间口径。

[本轮审查记录](research/verification-v19.json) · [NOAA 与 GFZ 文件清单](public/data/space-weather/manifest.json) · [资料使用条件](THIRD_PARTY_NOTICES.md)

## v18 · 飞行与月面档案（历史）

| 从这里打开 | 能亲自检查的内容 |
| --- | --- |
| [鹰号下降记录](https://windscode.github.io/orbital-research/#/research?view=apollo11) | 在五次 1201 / 1202 告警之间切换。对照表 5-I 原始扫描页、机组通话与点火后约时，下载 CSV 或收听着陆后的原声。 |
| [罗塞塔与菲莱](https://windscode.github.io/orbital-research/#/vehicles?read=vehicle%2Frosetta) | 从首次接地两帧，到最后在崖壁下找到着陆器。调节拉伸并读取 96 × 96 窗口的实际像元。三维模型可对照分离前后，辨认留在母船的安装座、两台相机与释放的着陆器。 |
| [旅行者 1 号的地心星历](https://windscode.github.io/orbital-research/#/lab?experiment=light-time) | 用键盘或滑杆选择 13 个历元，比较同时刻距离换算值和地心接收的下行光行时。保留 JPL 两个完整响应，另对照指出原始年表与 NASA 任务履历的发射日期差异。 |
| [月面反射器的坐标与高程](https://windscode.github.io/orbital-research/#/resources?task=lunar-frames) | 从五座反射器的文献坐标落到 LOLA 地形。对照换系和遗漏换系的位置、高程与测点数，下载 GeoTIFF 与离线资料包。 |
| [板上十一处测点](https://windscode.github.io/orbital-research/#/project?section=board-probes) · [支承面传热](https://windscode.github.io/orbital-research/#/project?section=board-contacts) | 对照 SpaceDot 公开板布局、两帧已有模拟温度、432 项步长比较。176 项点温符合原检查限值，256 项累计热量中有 4 项超限。 |
| [事件时间笔记](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Fevent-time-reconstruction) · [情报来源库](https://windscode.github.io/orbital-research/#/intelligence?view=sources) | 分辨机上事件时标、地面接收时刻和按句转写的时间。新增两处原始档案入口，简报可按发布时间或核查时间排列。 |

飞行器实拍模式只列出有照片的型号。点击照片可放大、翻阅同型号图像并查看署名。型号目录与研究索引的筛选可复制网址重开。项目页的读数来自已保存的模拟运行，最新摆架专题核对至 12 月 1 日的项目版本，其余记录保留各自的核查日期。

[本次审查涉及的问题、改动和适用范围](research/verification-v18.json)

## v17 更新（历史）

- [珠江三角洲影像阅片台](https://windscode.github.io/orbital-research/#/research?view=data&case=landsat7)直接解码两份可下载的 GeoTIFF，可按像元核对缺测位、地表反射率和投影坐标。窗口的填充值分别为 58,716 与 40，两者的 QA_RADSAT bit 9 计数均为零。
- [Swift 观测档案](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Fswift-science-mission-end-2026)保留 GRB 050315 的两份归档原件，比较 7,330 条事件、514 段有效时间与 105 个源区光变分箱，附处理版本、CSV 和复核脚本。
- [哈勃维修专题](https://windscode.github.io/orbital-research/#/vehicles?read=vehicle%2Fhubble)把相机和光谱仪的两条更换记录与六幅原机构图像对应起来。2009 构型可分别径向抽出 WFC3、轴向抽出 COS。
- [AerospaceSimUE 工程记录](https://windscode.github.io/orbital-research/#/project?section=thermal-memory)核对截至 11 月 17 日的 28 个已提交改动。按运行查看初始化失败位置、内存读数和随后的实现变化。文件归档案例附可在浏览器中计算摘要的两份教学文件。
- 欧几里得 DR1-Foundation 简报对应手册中的产品与已知限制，BepiColombo 简报补入最终排练。工具目录加入 GDAL、Rasterio 和 IRSA Euclid，影像可按观测数据图筛选。首页以实际案例导航，正文搜索给出命中段落，知识笔记可直接打开对应图谱节点。

[本版审查范围与复核办法](research/verification-v17.json)

## v16 更新（历史）

首页改为任务专题、工程记录和资料追踪优先，合并重复的算例推广。研究区增加“任务解读”，并将公开数据和计算实验分别导航；手机导航压缩为两行。阅读器的动态内容现在能够进入章节目录。

[Europa Clipper 专题](https://windscode.github.io/orbital-research/#/research?view=mission) 从科学问题组织内容，交互查看九种仪器的分工、联合解释和观测边界，再讨论辐射防护、太阳翼、雷达及通信指向。四幅 NASA 官方影像保留完整画面与署名。原版并列地球借力计划。第 26 版按 [NASA 事后通报](https://science.nasa.gov/blogs/europa-clipper/2026/12/03/nasas-europa-clipper-successfully-completes-earth-gravity-assist/) 更新为 2026-12-03 20:14 UTC。SUDA 地面定标、SPICE 几何和任务说明各自标注用途及可用范围。此版未新增 Clipper 三维模型。

[Swift 档案解读](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Fswift-science-mission-end-2026) 更新再入确认，并提供观测包目录阅读器、XRT 文件约定、GTI、处理依赖和 CALDB 版本说明。NEO Surveyor 情报改为科学目标与遮光供电组件的系统解读。新增 HEASARC 资源和维护来源；这些内容基于官方文档，未下载 FITS 或运行 HEASoft。

工具目录增加六类工作任务，说明所需输入、结果、交接条件和工具分工，联动过滤真实目录。移除混入 98 种用途/步骤标签的工程阶段下拉。FreeFlyer、STK、Trick 与新增 ODTK 条目补具体官方教程、输入输出及起步流程。

个人项目审查推进至 11 月 11 日已提交版本：展示 7S96P 连接拓扑、20 件实际互连导体的历史热量、给定条件与未接通的整包工作边界；更新地面装配和液氧移动界面进展。没有运行 UE，也没有公开本机项目位置。

计算实验作为研究区的一部分保留：新增观测中断与滤波一致性实验，包含五种合成工况、200 次独立试验、完整数据导出和独立 Python 复算；知识库深化状态估计和不确定性两篇笔记。修复轨道实验路由残留、收藏跨标签页覆盖与清空后复活问题。

审查范围与尚存不足见 [v16 核查记录](research/verification-v16.json)。任务、资料和项目内容分别保存在 [Clipper 来源记录](research/clipper-review-v16.json)、[Swift 档案核查](research/intelligence-depth-v16.json)、[个人项目增量核查](research/project-review-v16.json)。

## v15 更新（历史）

新增 [Galileo ASI 原始观测工作台](https://windscode.github.io/orbital-research/#/research?view=data&case=galileo-asi)：保存 7 份 PDS 原文件及 SHA-256，按原始行浏览 8 行压力与 821 行大气温度，支持单位切换、连续选区、实际时间统计、CSV/JSON 导出和独立 Python 复算。两个传感器独立显示；保留 54 个 8 s 时间间隔与初始温度变化，不擅自配准时钟、平滑或添加校准。NASA PDS 工具条目补成基于这些文件的上手流程。

个人项目审查推进至 2026-11-04 的已提交代码。新增“材料数据怎样进入支承板温度场”：区间平均膨胀系数转成相对长度、分段线性插值、自由伸长计算及来源端点表；解释实体选材、姿态档案保真和 84,468 四面体支承板的完整初始化。同步纠正 6,848 实体冷态装配载入状态，新增两组历史验证记录。未运行 UE，未把初始化写成整车热仿真；公开文件没有本地项目位置。

修复研究索引遗漏 CSV/Python/计算内容、来源深链被筛选替换为另一来源、浏览器返回后情报和工具子页面不恢复三个交互问题。研究索引现有 12 项，明确标注观测、CFD、星历和构造模型；研究路线、知识、任务档案与已完成算例互链。新页按桌面和手机分别布置图表、读数、数据表与解释。

验证记录见 [v15 审查](research/verification-v15.json)、[Galileo 文件核查](research/galileo-research-v15.json) 和 [个人项目复核](research/project-review-v15.json)。

## v14 更新（历史）

新增 `#/research?view=thermal` 两节点热瞬态实验：设备和散热板的热容、导热、内部耗散、太阳吸收与红外辐射共同决定温度。页面计算六圈设定日照，提供温度与功率游标、热网络、输入单位、四档步长及独立能量检查。默认六圈结束仍有约 1.876 K 的相邻圈温差，页面不把它写成周期稳态。全部参数是教学设定，不是飞行器遥测。

网页使用事件分段 RK4；下载的标准库 Python 使用隐式梯形法与牛顿迭代，提供独立复算。三组工况、线性/稳态极限、能量与事件边界已检查。移动图表按实际宽度重新绘制坐标轴，研究索引增加到 11 项，首页、搜索、热控与电源正文均可进入。

知识库深化导航传感器、随机过程、电源预算：包括比力与杆臂计算、噪声离散化与相关性、逐时储能和放电功率约束。六项工具补具体操作、输出及版本口径；CelesTrak 的默认 CSV 与六位目录号变更进入情报及来源库。Galileo、New Horizons、JWST 补原始文件、字段单位、质量口径、标定和质量标志。未运行这些外部软件或任务校准管线。

详见 [本轮验证与缺口](research/verification-v14.json)、[知识核查](research/content-review-v14.json)、[工具核查](research/resource-review-v14.json)、[任务核查](research/vehicle-review-v14.json)。

## v13 更新（历史）

研究区默认打开按问题组织的索引 `#/research`，集中显示 10 项可阅读或运行的研究，说明输入、计算内容和可下载文件。新的 NACA 0012 页面位于 `#/research?view=data&case=naca0012`：读取 NASA Langley 发布的 CFL3D / SA 压力与总力文件，可选择三个迎角、逐面元检查压力贡献、对比七档采样密度，并导出计算记录与面元 CSV。

原文件只给 x/c 和 Cp；y/c 按旧验证网格的公式重建并明确标成派生量。10° 全量压力积分得到 CLp≈1.090921、CDp≈0.006123，原作者总 CD≈0.012311。网页说明压力与剪切、后处理与 CFD 网格收敛的区别，并展示粗采样恰好接近总阻力的误导性反例。标准库 Python 使用上下表面分别积分，与网页闭合面元算法交叉核对；这不是新运行的 CFD。

重写四篇知识正文：四元数约定与相位误差、飞轮动量约束、电推进完整工作点、结构模态与局部响应。Apollo 11 档案保留任务报告原始英制表并提供平行轴项开关；Hubble 补 JIT/JIF 字段和单位，Cassini 补 ISS 原始/标定产品及坐标核的使用边界。构型修订限于 Hubble 八片刚性太阳板及 Cassini 相机、MAG 臂和 Huygens 比例；Apollo 的构型来源改用具体 Apollo 11 资料。

工具补 FUN3D、Fluent、OpenFOAM 的具体输入与后处理步骤，新增 TMR 条目和情报维护来源；修正三项受限工具的目录分类。个人项目增加共同安装参考系和独立温度场的实现说明，锚定既有提交，没有重跑 UE。范围与剩余缺口见 [本轮验证](research/verification-v13.json)、[知识复核](research/content-review-v13.json)、[任务复核](research/vehicle-review-v13.json) 和 [项目复核](research/project-review-v13.json)。

## v12 更新（历史）

研究区默认打开公开数据研究：`#/research?view=data`。MRO 案例冻结 2024-01-01 至 01-02 TDB、Mars 499 中心、ICRF、NONE、KM-S 的 289 个六维状态。网页以通用变量 f/g 解传播，独立 Python 采用轨道平面椭圆解；原始响应、CSV/JSON、常数文件和 SHA-256 清单一并保存。24 h 模型差约 1005.563096 km，不能将其称为星历误差或直接归因于单项摄动力。数据是导航星历，不是直接观测；未运行本地 SPICE。

五篇知识笔记重写数值推导并增加分节：定轨、可观测性、网格收敛、数据溯源与有限元。定轨和 CFD 文章内可直接改变输入、检查结果与导出。GCI 图也改用 NASA 公开表格，不再用另一组合成数据作封面。对 Orekit、SU2、Gmsh、SPICE、Tudat 完成具体参数/流程修订；SLIM 与嫦娥五号补明确的数据产品入口和访问限制。内容变更见 [方法复核](research/content-review-v12.json) 与 [工具和任务复核](research/catalog-review-v12.json)。

工具的任务使用记录与能力文档分组展示。剩余仅有部件划分建议的型号明确标为建模准备，不能把几何示意当成质量/惯量模型。情报补充 NEO Surveyor 热电耦合分析和 Dragonfly 测试接口记录；来源库增加 Horizons，只更新实际重新核查的日期。静态文件下载改用同源文件读取与 Blob 下载，覆盖研究数据、复算脚本、图像与三维模型。

验证：`npm test` 包含原始响应逐行比对、文件哈希、全部样本 Python 交叉校核、轨道守恒与可逆性、RK4 步长求精、QR 协方差/秩及 GCI 反例。另在浏览器检查手机、平板、桌面布局、交互与实际下载后复算。范围记录见 [本轮验证](research/verification-v12.json)。没有声称整个目录已经达到同等深度，也没有新增 UE 仿真或制造级模型验证。

## v11 更新（历史）

将可运行算例与研究计划分开：`#/research?view=examples` 为三组可复算问题，`#/research?view=routes` 为六个研究路线。算例可从课程、工具、飞行器和项目说明进入，保留参数单位、模型假设和原始资料。Python 复算只使用标准库；`npm test` 需要 Python 3。

个人项目删除公开页面、导出和当前版本数据中的本地/源码路径。以电热交换、完整流体场和材料接触的具体计算过程与历史结果重写主要介绍，更新89件地面材料及最新流体研究范围；没有新增 UE 运行结论。

针对 GMAT、cFS、Thermal Desktop、Voyager、JWST、SLS 与通信预算完成7组实质修订。资源卡区分索引与操作步骤。其余目录仍有待深入的条目，未把结构检查称作全面科学审核。详细变化见 [内容复核记录](research/content-review-v11.json)。

## v10 更新（历史）

这轮从资料深度、模型语义、模块关联、当前源码与响应式布局复核网站。新增轨道定轨、月面着陆、热控能源、推进供给、质量结构、飞行软件六个研究专题；通过输入约定、模型层级与检查条件连接已有目录。入口位于首页、主导航、全站搜索与关联阅读页。

知识库补足球谐引力、热层阻力、轨道消息、轨道食、辐射视因子和故障树；深化参考系、热控和状态估计三篇笔记，加入带单位的代数基准。工具补充 ICGEM、SHTOOLS、pymsis、IAU SOFA，区分封装许可、底层模型许可和作者自述的使用证据。

图谱按节点数量计算分组尺寸，修复固定布局的越界。支持领域视图、全景、概念列表、键盘切换和跨领域关联。工具目录成为默认入口；研究方案使用 `#/resources?plan=...`，专题使用 `#/research?topic=...`；打开和关闭读者工作台会保留当前查询参数。

AerospaceSimUE 本轮读取源树 HEAD `2c390170`，最新台账 §§1.317–1.320 的历史输入身份另列。修订条件双温域换热、完整材料库仑摩擦与 33 件地面设施；旧 32 件安装和无摩擦记录保持原范围。四幅可交互原理图仅用于解释接口，不是新仿真结果。

来源库补充 NESC、SmallSat 技术现状、CCSDS 和 JAXA DARTS。当前 36 项正文可读、5 项索引核对、10 项访问受限；不把 SLIM 尚在准备的数据写成已发布产品。本轮审查、验证与仍待扩充的主题见 [v10 审查记录](docs/V10_AUDIT.md)。

## v9 更新（历史）

轨道实验室分为轨道观察、双脉冲变轨、J₂ 长期漂移和数值积分四个工作区。空间轨道、时间滑块、状态读数与地面轨迹来自同一状态计算；6 种类型预设不是实际卫星星历。NASA Blue Marble 的 4096×2048 纹理用于球面和全球地面轨迹图。变轨页面只提供圆轨道升轨；J₂ 页面只旋转轨道的平均方向，不是完整摄动传播。

来源库按用途、主题、地区、语言与核查情况组织，共 47 个入口：本轮 32 个已阅读、5 个索引核对、10 个访问受限。停更档案与待复核入口单独保留。关注清单仅保存在本机；资料包和新来源提案可导出，但没有自动采集或定时任务。

每次新增情报先读取来源库和维护规则，再做主题与跨语言补充搜索。详见 [情报维护流程](research/INTELLIGENCE_MAINTENANCE.md)。

~~~bash
npm run research:packet -- --topic "月面热控"
npm run check:mission
npm run check:intelligence
~~~
