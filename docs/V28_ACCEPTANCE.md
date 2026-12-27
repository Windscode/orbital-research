# 轨研第 28 版 · 从观测记录到计算结果

2026-12-27 UTC。沿用[研究站的验收目标](V26_ACCEPTANCE.md)及[上版浏览器记录](V27_ACCEPTANCE.md)。本版着重检查观测者、预报、筛选规则和时间采样会怎样改变结论。

## 从一个读数开始

| 观测问题 | 操作与可复核读数 | 证据边界 |
| --- | --- | --- |
| [月面日食](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&band=red) | 在蓝色幽灵号站址，08:55 UTC 可见面积约 22.23%，两个通道直射光的相对读数约 19.19% 和 20.30%。改用[跨越生光的 1,200 秒曝光](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&mode=shutter&t=30864&shutter=1200)，蓝通道三点和 33 点估计约 94.42 和 103.05 μJ。 | [算法与核验](LUNAR_ECLIPSE_V28.md)。真实位置，假设光阑，无大气与地形。网页的直射光估计不能代替着陆器照片或机载功率数据。 |
| [着陆点的影子](https://windscode.github.io/orbital-research/#/project?section=lunar-eclipse&look=shadow&column=543&line=549) | 先在区域图找目标，再读局部图版相邻明暗像素，检验太阳高度对假设杆影长度的影响。核对 4,096 个公开图版灰度值、两个产品标签与 36 种杆高。 | [着陆区说明](LUNAR_ECLIPSE_V28.md)。3 月 3 日的轨道图像与 3 月 14 日的日食必须分开。图版经过拉伸，不能从白点反演反射率。 |
| [嫦娥三号星位](https://windscode.github.io/orbital-research/#/research?view=change3&point=3) | 第三颗星直算约 484.35″，图心受约束后约 1.00″。对读[七颗星的 15 组测光](https://windscode.github.io/orbital-research/#/research?view=change3&lab=light&run=14)，两套光谱零点 17.542、17.520 等。 | [论文表格复算](CHANGE3_V28.md)。直算图心和论文表 4 的图心相距约 1,134.41″，原因待查。相对表 1 的差距分别约 485.40″ 和 649.03″。相对星位吻合不足以验证绝对指向。没有使用任务二级影像。 |
| [从火星看彗星](https://windscode.github.io/orbital-research/#/research?view=hiric) | 10 月 3 日两处起始视差约 46.313″，30 秒角位移折合 9.519 和 9.479 像素。单独改动时标、光行时或参考面，复查不同数量级的错误。 | [三次观测的天球几何](HIRIC_V28.md)。以公开星历、轨道位置与表列时刻计算。没有从原始相机影像拟合。 |
| [两轮工作的开普勒](https://windscode.github.io/orbital-research/#/research?view=k2-drift&lc=108605) | 默认掩码留 3,446 行，剔除全部 199 个确定喷气窗口。关闭掩码后像元表与光变表仍相差 6 行。卸载前后轮速可读，两颗星的校准像元同时缺失。 | [原件和工具版本](K2_DRIFT.md)。区分标记的窗口、合并组与实际动作。四种掩码在五个 FITS 文件上逐一核对。 |
| [激光预报](https://windscode.github.io/orbital-research/#/research?view=slr-forecast&station=simosato&point=3) | 固定下里站第 3 点，把 HTS 换到 SGF，观测减计算从 +4.687 m 变为 +0.100 m。对读三站 22 个标准点、89 发单次回波和四套预报。 | [误差项和预报头](SLR_FORECAST_V26.md)。两套产品的提供者和生成时刻同时变化，不能由差值单独判定测站精度。 |
| [MAVEN 的姿态](https://windscode.github.io/orbital-research/#/research?view=momag&frame=py&row=278) | 278 行的姿态固定试算改变方位约 −0.002678°。跳到缺测的 493 行和视界附近的 627、630 行，分别检查观测者与火星轮廓。 | [姿态复原](MAVEN_V27.md)与[双星时标](MOMAG_V27.md)。782 组历元，状态、姿态和磁矢量独立检查。参考椭球不含实际地形。 |

## 从笔记进入实验

- [四篇新笔记](KNOWLEDGE_REVIEW_V28.md)各带一张交互图。试着[交换日面中心和外圈](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Ffinite-sun)、[只去掉卸载位](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Fquality-mask)、[平移并对齐两条轨迹](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Fangular-motion)、[给两次计算加相同观测偏差](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Frange-residual)。图中的参数和样本由[原实验重取](../scripts/observation-readings.mjs)，另用面积积分、向量差和 1,005 对测距改动做[数值和渲染检查](../scripts/test-observation-figures.mjs)。
- 75 篇笔记和 249 个所引网址，共 216 项数值与文本检查。图谱 288 条关系，30 条学习路线按所含节点的先修关系排序。两种走法下的 11,250 对端点与独立最短路计算对读。
- 66 份研究专题提供 132 个后续阅读选择。三篇新情报涉及[祝融号雷达](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Fzhurong-roper-bandpass)、[磁场转向](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Ftianwen-momag-turn)、[K2 卸载](https://windscode.github.io/orbital-research/#/intelligence?read=briefing%2Fkepler-k2-roll-c05)。[逐条核对](../scripts/test-observation-links.mjs)38 处引用、29 个不同地址和 20 项数值。截至本次记录，83 个来源中 70 个有页面阅读记录，11 个访问受限，2 个仅有检索结果。自动页面检查单独记录，能取到标题不代表内容可靠。
- [嫦娥三号转镜](https://windscode.github.io/orbital-research/#/vehicles?model=change-3&part=lut-mirror)及 [MAVEN 磁强计](https://windscode.github.io/orbital-research/#/vehicles?model=maven&part=mag-core)将部件和观测问题互连。全馆 77 件自建模型，788 组部件、24,326 个网格、4,807,005 个顶点。空间包围盒检查覆盖 31,140 组取景，另验 40 条导览、262 个位置和 341 组构型组合。网格测试只判断几何和取景，实物尺寸、内部装配和光路依据见各型号说明。
- [个人工程的公开范围](../research/project-public-review-v26.json)与[本轮核查](../research/project-optics-review-v28.json)。只读检查光学相关源代码和调用路径。月面实验使用公开数据独立实现，未编译运行私有工程。

## 发布前检查

从仓库根目录用 Node.js 22 运行 `npm ci`、`npm test`、`npm run build`、`npm run check:bundle`。默认测试不向上游资料站发请求。原始产品重新获取和重算的步骤见各专题。

- 本地 148 个离线测试命令顺序通过。另从暂存区重新检出后完成构建和生产包检查，公开文件 2,020 个、464,183,849 字节。已将月心与站址的生光时差和四行接触时刻加入[说明表自动核对](../scripts/test-lunar-eclipse.mjs)。检查 22 种页面状态、16 类共 770 个检索去向、335 个阅读目标、11 份跨目录引用集合。全局检索保留 120 个别名，索引分 96 份，全文按 25 包读取。测试比较按需检索和全量检索的排序与摘要。
- 知识目录和工具目录按需读取正文。每类分 14 包，逐条对照 75 篇与 131 项的摘要、标签和正文。缩略图另留[原件对应和校验](../scripts/directory-thumbnails.mjs)。建模视窗增加方向键、精调、缩放和恢复机位，保留 77 型无 WebGL 时的静态图与部件清单。
- Windows 首次生产构建有 2,020 个文件、464,183,853 字节。入口脚本 373,323 字节，gzip 132,377 字节。知识目录、工具目录额外依赖分别为 gzip 49,752 与 120,344 字节。这里只合计静态脚本，不包含图像、字体、交互后加载、网络延迟或渲染代价。大型三维模块仍超过 500 kB。

## 发布后复核

[55a42c8](https://github.com/Windscode/orbital-research/commit/55a42c8241900be46758fe6322c20fe0a6d064a8) 的 [Pages 工作流](https://github.com/Windscode/orbital-research/actions/runs/52074435603) 于 2026-12-27 07:27 UTC 完成。07:27:33 UTC 对公开域名抽查 92 份文件，共 27,907,190 字节，SHA-256 全部与本地构建一致。检查包括入口、按需脚本、科学数据、图件、模型和复算程序，未重新下载全站。

在公开网站实际操作。九个一级页面分别测 320 × 740 和 1440 × 900，页面未出现整页横向溢出，未观察到控制台报错。另测 390 × 844、1366 × 820 视口的阅读器和以下任务。均为浏览器视口，未覆盖真机、所有显卡、所有网络条件或每种控件组合。

| 路线 | 操作及读数 |
| --- | --- |
| 首页 → 个人研究 → 月面日食 | 四个首页选题逐个切换。08:55 UTC 露出日面 22.23%，在 200 mm 孔距和对日条件下，蓝、红通道的入射功率分别为 1.664 和 1.426 μW。月心的生光在 08:11:19，站址在 08:34:24.29。把 1,200 秒曝光中心移到整秒 08:34:24，固定视场的 3 点与 33 点积分读到 94.42 / 87.42 和 103.05 / 99.74 μJ，跟踪读到 104.19 / 100.89 μJ。这个用例不能代替短暂露出的积分检验。 |
| 图像档案 → LRO 着陆区 → 阴影剖面 | 缩放、切换标注、进入读数页，亮点灰度 253，暗点（543，549）为 0。方向键移动到下一列，窄屏刷新仍在所选暗点。将示意杆高调为 2.0 m，平面影长 8.33 m，方位 275.08°。3 月 3 日影像与 3 月 14 日日食分开说明。 |
| 嫦娥三号 → 三维月基望远镜 | 在 320 像素宽度直接进入第 3 颗星，直接指向与图心约束的角差分别为 484.348″、0.995″，论文列值为 645.520″。查看转镜、三次反射光路、13.312 mm 焦面和空坡道等五个导览位置。绝对图心仍相差 1,134.41″，缺少原始科学影像。 |
| K2 → 质量位 | LC 108605 查看飞轮与标记，再逐项换 Lightkurve 掩码。默认保留 3,446 条，仍有 2 条疑似点。只屏蔽卸载位时保留 3,626 / 3,663 条，卸载记录从 37 减至 0。LC 108593 的 7 × 7 与任务掩模相关系数分别为 −0.8656、+0.9996。 |
| 天问一号 HiRIC → 视运动 | 切换观测位置，30 秒拖影为 9.519 和 9.479 像元，视差 46.31″。错读时标和移除光行时各产生约 42.409″、45.455″的差异。 |
| 测距预报 → 下里站回波 | 第三个点两版单程残差分别为 +4.687 m 和 +0.100 m，用未舍入值计算换用新版的改变量 −4.586 m。笔记用相反顺序相减，显示 +4.586 m。打开对应的 18 个回波，时刻 12:46:53.559。 |
| 火星磁场 → MAVEN 探头 | 查看 278 号记录的转角，检查缺测段和 627 到 630 的时间跳变。进入模型、展开双环芯结构示意，键盘微调和复位。关闭后仍在 630。 |
| 全站检索 → 国际空间站 | 由阅读器进入模型，滚动位置从顶部开始。切换至早期两翼构型，不能选取尚未安装的 1B。返回 2023 年构型后再选八翼。 |
| 目录、阅读器和来源 | “日面”返回 5 篇，进入星图后需再搜索。打开日面笔记，换蓝、红、均匀三种亮度分布。展开弦图后打开全站检索，两个 Esc 依次关闭检索和大图。工具目录检索 Lightkurve，查看 SPICE 放大图与 VICAR 未标定 DN。由祝融号情报进入第 288 火星日的差值剖面，取到 285.0 ns。 |

复核发现目录与图谱检索范围不一致，窄屏星图会裁掉相邻节点，VICAR 行列未写入地址，部分来源说明重复。以下一版的检验为准。
