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
