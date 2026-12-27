# 情报逐篇审校 · v26

2026-12-26（UTC）　[49 篇情报](../research/briefings.json) · [离线复算](../scripts/test-briefing-review.mjs) · [情报来源库](../research/intelligence-sources-v9.json)

逐篇对照原始机构通报、任务日志、论文图表、版本说明和本站保存的观测文件。下列 49 条记录按正文数据文件排序，沿用原 ID，包含 82 个技术小节及去重后的 170 个外部地址。原有 139 个地址全部保留，补入 31 个。正文中另设的速度、流量、理想几何与故障条件用于演示量纲和误差传播，均与机构实测分开。

## 三个日期分别怎样读

- **发布日**按主来源发文日或厂商确认的版本发布日期。CelesTrak 格式文档首发于 2020-05-27，后来增加了五位号用尽的横幅。SPENVIS 的旧条目 ID 虽带 2026，现行官方首页和 `intro.php` 均列 4.6.14 发布于 2025-06-26。公告清单只列变更，未给出旧稿所用 2026-03-05 的依据。本次按厂商现行记录订正，保留旧链接入口。
- **事件日**有 37 篇能落实到一天，分别对应实际飞行、观测、产品公开或版本签发。11 篇涉及未披露日期的地面试验、多阶段分析或未来计划，记录为空。另 1 篇 Terra 早期通知只保留公告中的计划日，实际操作和目录增量另见后续记录。跨日事件在正文注明时区。月历选“事件”可查 2026-07-11 的编号变更，选“发布”则查原文年份。
- **核查日**中 41 篇按本轮校读更新。与[七条任务时间线](../research/mission-bulletins-v20.json)绑定的条目保留 2026-12-02 快照，[Swift 观测专题](../research/swift-observation-v17.json)保留 2026-11-18 快照。本文记录对这八篇的再次核对，避免给旧专题补造当时尚未发生的结果。早期 `accessedAt` 保留原访问记录。另可对读[后续任务更新](../research/mission-updates-v26.json)。
- **版本补记**　[Swift XRT CALDB 发布史](https://swift.gsfc.nasa.gov/caldb/docs/xrt/xrt_release_history.html)显示，2026-12-14 又发布 20261209，增益表为 PC v027 和 WT v029，文件名均带 `gains6`。这次更新仍面向 6 V。GRB 050315 旧事件头为 0 V，处理历史明确指向 `swxpcgains0_20010101v011.fits`。

## 链接复查与证据缺口

对各条引文逐一请求，先核响应和内容类型，再定位与条目有关的字段、表格或正文。范围读取只用于检查端点，具体数字另以原文、数据或档案复核。下表记录本次客户端观察结果，不保证不同地区或未来访问得到同一状态。

| HTTP 响应 | 地址数 | 如何核对 |
| --- | ---: | --- |
| 200 | 103 | 返回页面或文件，动态入口另看版本与覆盖日期 |
| 206 | 61 | 服务器响应了分段读取，CSV、FITS、软件包和 PDF 另查相应内容 |
| 403 | 4 | Rocket Lab 的 LOXSAT 记录、JPL 的 MoonFall 及两篇奥德赛号资料。已从公开网页阅读途径核到正文，保留机构原址 |
| 503 | 1 | NILS 期刊页面。比对 Crossref 的出版日期、DiVA 论文首页的 DOI 和全文图 3，另附可读 PDF |
| 404 | 1 | Terra 近实时条带指定修订版反复返回 404。保留历史地址并标明现状，可读[站内原始 UMM-G](../public/data/terra-snow/G4433983519-LANCEMODIS.json)，不推及整个数据集 |

- **档案时间冲突**　Artemis II 几何数据包的网页与机器可读记录相差 12 小时，正文列出双方时刻。奥德赛号 2012 年的备轮切换记录和 2026 年追述的 2013 年失效日期也按各自来源保留。未确定差异成因。
- **来源关联**　MFEM、deal.II、OpenFOAM 与 EcosimPro 在本版来源库里没有专属条目，保留各自官网和资料库入口。GitHub 上的不同仓库不按主机名互相归属。导出维护资料时收录技术段独有的 8 个地址（Euclid 2 个、Swift 6 个），同篇相同地址只列一次。
- **离线检查**　在仓库根目录运行 `node scripts/test-briefing-review.mjs`。脚本核对每篇引用、来源导出、日期、资源和本次具体算例。可继续运行 `node scripts/test-journal.mjs`、`node scripts/test-mission-bulletins.mjs`、`node scripts/test-swift-observation.mjs` 和 `node scripts/test-lro-pass.mjs` 检查时间线与数据产品。离线复算不请求外部站点，也不代替对任务原始遥测的独立处理。

## 逐篇证据

下列每条先给出版和事件时间，再列核对结果及原文。以方括号内的 ID 可在 JSON 中定位，技术段的独有链接也在同一条下。

### 01　一道遮阳罩，为什么先报分离又改判在位？

`[bepi-mosif]`　发布 2026-12-23　事件 2026-12-18　核查 2026-12-26

ESA 12 月 23 日版运行日志中，17 日是收到 MPO 信号，18 日 10:03 GMT 才记录遮阳罩仍在位的判断。JAXA 确认的 Mio 分离是另一项操作。

[ESA · 水星到达日志，12 月 16–18 日 MOSIF 处置记录](https://www.esa.int/articles/about-us/directorates/science/bepicolombo/latest-updates-bepicolombo-s-arrival-at-mercury) · [ESA · MPO 与 Mio 分离及地面信号时间线](https://www.esa.int/articles/about-us/directorates/science/bepicolombo/arrival-bepicolombo-becomes-first-two-spacecraft-mission-at-mercury) · [JAXA · 水星磁层探测器 Mio 分离结果](https://www.jaxa.jp/press/2026/12/20261214-1_j.html)

### 02　LOXSAT 入轨后，如何量出液氧转移的损失？

`[loxsat-orbit]`　发布 2026-12-23　事件 2026-12-23　核查 2026-12-26

核对 NASA 的美东时间与 Rocket Lab 的新西兰夏令时。飞行平台部署已获报告，九个月是试验安排。把液氧的相变、排出和滞留分别入账。

[NASA · LOXSAT 发射记录与试验目标](https://www.nasa.gov/blogs/smallsatellites/2026/12/23/loxsat-launch/) · [Rocket Lab · Electron 发射与 Photon 平台分工](https://rocketlabcorp.com/updates/mission-success-rocket-lab-delivers-loxsat-launch-and-spacecraft-mission-for-eta-space-and-nasa/) · [NASA · 低温推进剂贮存和在轨转移方案](https://www.nasa.gov/space-travel-technology/liquid-oxygen-flight-demonstration/)

### 03　MoonFall 在干河床上试飞，能验证月面着陆的哪一段？

`[moonfall-field]`　发布 2026-12-23　未列单一事件日　核查 2026-12-26

对照 JPL 图注与正文，修订 250 kg 为装满推进剂时的单机质量。四次跳跃和总计约 5 km 是单机目标。地球试验不能证明月面着陆性能。

[JPL · MoonFall 的地面试验与飞行器方案](https://www.jpl.nasa.gov/news/nasas-moonfall-lunar-drones-taking-shape-at-jpl/)

### 04　旅行者 1 号先恢复工程遥测，十一天后收到了什么？

`[voyager-dec-telemetry]`　发布 2026-12-22　事件 2026-12-19　核查 2026-12-26

把“11 月只有载波”限定到 11 月 14 日起的中断，补 NASA 12 月 10 日工程数据通报。12 月 8、17、19、22 日依次对应恢复、下令、接收和发布。

[NASA 旅行者任务日志 · 科学数据恢复](https://science.nasa.gov/blogs/voyager/2026/12/22/nasas-voyager-1-returns-science-data-to-earth-again/) · [NASA · 堪培拉站收到载波，科学与工程数据中断](https://science.nasa.gov/blogs/voyager/2026/11/18/voyager-1-engineers-analyze-data-issue-ready-to-confirm-light-day/) · [NASA · 旅行者 1 号到达一光日](https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/) · [NASA · 2026 年 12 月 10 日，旅行者 1 号恢复工程数据](https://science.nasa.gov/blogs/voyager/2026/12/10/nasas-voyager-1-sending-data-to-earth-again/)

### 05　奥德赛号最后一批火星影像，摄于任务结束前一个月

`[odyssey-final-frames]`　发布 2026-12-21　事件 2026-11-06　核查 2026-12-26

核 11 月 6 日成像、12 月 7 日终止指令、21 日图片发布。区分 2012 年切换备轮和后来的失效追述。按 Geometry SIS 第 35 页补亮温换算。

[NASA / JPL · 奥德赛号回传的最后一批火星影像](https://www.jpl.nasa.gov/news/nasa-odysseys-final-images-of-mars-show-cratered-landscape/) · [NASA 火星任务日志 · 反作用轮与任务终止](https://science.nasa.gov/blogs/mars/2026/12/08/nasas-2001-mars-odyssey-ceases-operations-perseverance-returns-to-science/) · [PDS Mars ODE · IRPBT1 亮温产品](https://ode.rsl.wustl.edu/mars/pagehelp/Content/Missions_Instruments/Mars_Odyssey/THEMIS/ODTGEO/IR/IRPBT1.htm) · [ASU · THEMIS Geometry SIS，第 34–35 页](https://pds-imaging.jpl.nasa.gov/software/geometry.pdf) · [JPL · 2012 年 6 月 27 日，奥德赛号启用斜置备轮后恢复服务](https://www.jpl.nasa.gov/news/longest-lived-mars-orbiter-is-back-in-service/)

### 06　从第 68 批 LRO 轨道数据，重放九月的一次月背飞行

`[lro-spice-68]`　发布 2026-12-15　事件 2026-09-02　核查 2026-12-26

PDS 清单 0068 与 LROC 的 068A–C 分列。比对原内核标签、目录时间和本地控制点。按 240 个中点和 7201 个整秒时刻分别记录位置与速度误差。

[NASA PDS · 12 月 15 日 LRO 数据发布清单](https://pds.nasa.gov/datasearch/subscription-service/SS-20261215.shtml) · [NAIF · LRO 归档轨道内核及标签](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/) · [NAIF · gfoclt_c 的遮掩判据与步长](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/gfoclt_c.html) · [LROC · 成像产品与分批归档](https://lroc.im-ldi.com/) · [PDS · LRO 重建轨道的原始标签](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2026166_2026258_v01.lbl)

### 07　Orekit 14.0 升级前，先查运行环境能否加载

`[orekit-14-jvm]`　发布 2026-12-12　事件 2026-12-09　核查 2026-12-26

核对 12 月 9 日制品日、12 日项目消息、两版 POM 与本站 JAR 文件头记录。类版本检查不能替代依赖解析或数据加载。

[Orekit · 14.0 发布公告](https://www.orekit.org/news/2026/12/12/orekit-14.0-released.html) · [Orekit · 14.0 下载清单和版本日期](https://www.orekit.org/site-orekit-14.0/downloads.html) · [Maven Central · Orekit 14.0 构建清单](https://repo.maven.apache.org/maven2/org/orekit/orekit/14.0/orekit-14.0.pom) · [Maven Central · Orekit 13.1.10 构建清单](https://repo.maven.apache.org/maven2/org/orekit/orekit/13.1.10/orekit-13.1.10.pom) · [Java 虚拟机规范 · 第 4 章，表 4.1-A](https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html)

### 08　Mio 与 MPO 分离，三个地面信号各自说明了什么？

`[bepi-separation]`　发布 2026-12-10　事件 2026-12-09　核查 2026-12-26

对读 ESA 的 CET 与 JAXA 的 JST。12 月 9 日 22:47 UTC、22:59 UTC、23:37 UTC、次日 00:36 UTC 分别为分离、地面多普勒变化及两次信号确认。

[ESA · MPO 与 Mio 分离及地面信号时间线](https://www.esa.int/articles/about-us/directorates/science/bepicolombo/arrival-bepicolombo-becomes-first-two-spacecraft-mission-at-mercury) · [JAXA · 水星磁层探测器 Mio 分离结果](https://www.jaxa.jp/press/2026/12/20261214-1_j.html)

### 09　Hera 的自主转弯，和相机重新指向有什么区别？

`[hera-autonomous-turn]`　发布 2026-12-09　未列单一事件日　核查 2026-12-26

ESA 12 月 9 日仅报告自主转向，12 月 7 日是独立照片的曝光日。另核 12 月 21 日岩块观察，尚未把两颗立方星计划写成已执行。

[ESA · Hera 自主执行轨迹机动](https://www.esa.int/articles/about-us/directorates/technology-engineering-and-quality/deep-space-first-hera-asteroid-mission-learns-to-fly-itself) · [ESA · 12 月 7 日 AFC 双星影像](https://www.esa.int/media/dimorphos-moved-in-front-of-didymos) · [ESA · 双星周边的岩块与两颗立方星的近飞计划](https://www.esa.int/articles/about-us/directorates/operations/space-safety/hera/hera-asteroid-mission-versus-boulders-what-next)

### 10　Terra 停采后，为什么积雪目录又多了两天记录？

`[modis-last-day]`　发布 2026-12-08　事件 2026-12-01　核查 2026-12-26

对照 MCST 安全模式操作与 CMR 修订 1。两颗卫星 12 月 1 日标签产品的生产时间差为 379139 s。目录增加两条记录，不等于增加两个观测日。

[NASA MCST · Terra MODIS 停采记录](https://mcst.gsfc.nasa.gov/news/terra-modis-end-science) · [NASA CMR / NSIDC · Terra 12 月 1 日瓦片，修订 1](https://cmr.earthdata.nasa.gov/search/concepts/G4443302258-NSIDC_CPRD/1.umm_json) · [NASA CMR / NSIDC · Aqua 12 月 1 日瓦片，修订 1](https://cmr.earthdata.nasa.gov/search/concepts/G4435828825-NSIDC_CPRD/1.umm_json) · [NASA CMR · 时间和空间范围查询](https://cmr.earthdata.nasa.gov/search/site/docs/search/api.html) · [NASA 地球科学 · Terra 退役安排](https://science.nasa.gov/blogs/science-news/2026/11/17/nasas-terra-mission-to-end/)

### 11　天问二号首次采样，怎样追上一个转动的落点？

`[tianwen2-first-sample]`　发布 2026-12-05　事件 2026-12-05　核查 2026-12-26

国家航天局 12 月 5 日公告将 07:30 对应到 30 m 处的操作。7 月的千米量级是小行星星历位置误差。月球与行星数据发布系统仅作检索入口。

[国家航天局 · 天问二号首次采样与复飞](https://www.cnsa.gov.cn/n6758823/n6758838/c10820602/content.html) · [国家航天局 · 交会观测与 2016 HO₃ 星历](https://www.cnsa.gov.cn/n6758823/n6758838/c10760422/content.html) · [月球与行星数据发布系统 · 科学数据检索](https://clpds.bao.ac.cn/)

### 12　34 个志愿组织跟踪猎户座，怎样定义“跟上了”？

`[artemis-ii-volunteer]`　发布 2026-12-04　未列单一事件日　核查 2026-12-26

34 个入选组织、18 个至少成功一次、12 个达到一致性标准。80% 以各组数据为分母。核对 NAIF 的 artemis2_v01.tm，未将其当作逐站实测。

[NASA SCaN · Artemis II 志愿跟踪活动评估](https://www.nasa.gov/missions/artemis/nasa-volunteers-tracked-artemis-ii-could-help-future-missions/) · [NAIF · Artemis II 科学归档的内核清单](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/artemis2/artemis2_spice/spice_kernels/mk/artemis2_v01.tm)

### 13　Gaia DR4 发布后，怎样找回 DR3 里的同一颗星？

`[gaia-dr4-release]`　发布 2026-12-02　事件 2026-12-02　核查 2026-12-26

据 ESA 的 66 个月数据区间、Gaia@AIP 目录及 DR3 本地 756 个源核对。保留两个发布版本的长整数编号，不声称完成了整表 DR4 重匹配。

[ESA · Gaia 第四次数据发布](https://www.esa.int/articles/about-us/directorates/science/gaia/gaia-unveils-two-billion-star-map-of-our-galaxy-and-beyond) · [AIP · DR4 采集时段与观测内容](https://www.aip.de/en/news/gaia-dr4/) · [Gaia@AIP · DR4 与 DR3 的邻近源表字段](https://gaia.aip.de/metadata/gaiadr4/dr3_neighbourhood/) · [NASA/IPAC IRSA · Gaia 各版归档与数据说明](https://irsa.ipac.caltech.edu/Missions/gaia.html)

### 14　Hera 两台相机相隔 11 秒，看到的双小行星有何不同？

`[hera-dsm-2026]`　发布 2026-11-25　事件 2026-11-09　核查 2026-12-02

ESA 11 月 25 日图注核到 9 日拍摄、两帧相隔 11 s。巡航机动累计 367 m/s 与近距影像分属不同阶段。25–30 km 只描述发布时的运行范围。

[ESA · 11 月 25 日近距离观测结果](https://www.esa.int/articles/about-us/directorates/operations/space-safety/hera/hera-reveals-stadium-sized-asteroid-crater-left-after-spacecraft-impact) · [ESA · Hera on course for asteroid rendezvous](https://www.esa.int/Space_Safety/Hera/Hera_on_course_for_asteroid_rendezvous) · [ESA · 11 月 9 日 AFC 与 TIRI 原始发布图](https://www.esa.int/media/afc-and-tiri-images-of-didymos-and-dimorphos)

### 15　BepiColombo 已入水星轨道，首圈周期从预计 58 小时变为 75 小时

`[bepicolombo-rehearsal-2026]`　发布 2026-11-23　事件 2026-11-21　核查 2026-12-02

按 ESA 公报区分计划燃烧 37 min、实际完成约 77% 的速度改变量和定轨后约 75 h 的周期。手算半长轴比例约 1.187。十二月分离另见任务时间线。

[ESA · 11 月 23 日入轨结果](https://www.esa.int/articles/about-us/directorates/operations/bepicolombo-safely-in-mercury-orbit-despite-unexpected-challenge) · [ESA · 水星抵达运行日志（10 月 29 日条目）](https://www.esa.int/articles/about-us/directorates/science/bepicolombo/latest-updates-bepicolombo-s-arrival-at-mercury) · [ESA · 11 月 18 日的到达阶段安排](https://www.esa.int/media-advisories/media-invitation-briefing-on-bepicolombo-arrival-at-mercury-on-27-november) · [ESA · Training while flying: Inside BepiColombo's arrival simulations](https://www.esa.int/Enabling_Support/Operations/Training_while_flying_Inside_BepiColombo_s_arrival_simulations) · [JAXA 宇宙科学研究所 · 11 月 24 日任务报告](https://www.isas.jaxa.jp/topics/004695.html)

### 16　旅行者 1 号抵达一光日，地球收到了什么？

`[voyager-one-light-day]`　发布 2026-11-19　事件 2026-11-18　核查 2026-12-02

更正十月中断的起止。NASA 10 月 29 日原文明确 18、19 日未检出信号，20 日恢复。十一月的异常仍有载波。两张 Horizons 表来自同一轨迹解，12 月恢复另有独立记录。

[NASA · 11 月 19 日确认一光日里程碑](https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/) · [NASA 任务团队 · 11 月 18 日的载波和遥测情况](https://science.nasa.gov/blogs/voyager/2026/11/18/voyager-1-engineers-analyze-data-issue-ready-to-confirm-light-day/) · [JPL Horizons · 观测者时刻、矢量与单程光行时](https://ssd.jpl.nasa.gov/horizons/manual.html) · [NASA · 十月短时失联后的恢复](https://science.nasa.gov/blogs/voyager/2026/10/29/nasas-voyager-1-conserves-power-resolves-brief-communications-pause/) · [NASA · Voyager 工程团队日志](https://science.nasa.gov/blogs/voyager/)

### 17　Terra 停采安排与 12 月 1 日的 MODIS 归档记录

`[terra-data-transition]`　发布 2026-11-18　仅排期 2026-12-01　核查 2026-12-02

保留 12 月 1 日 16:37:28 UTC 的初次快照与公告计划日期。G4433983519-LANCEMODIS 修订 1 此次重复 404，已查本站档案。两条积雪查询现各有八项，见后续停采简报。

[NSIDC DAAC · 新 Terra 资料交付安排（11 月 18 日）](https://nsidc.org/data/user-resources/data-announcements/user-notice-new-terra-observations-cease) · [NASA · Terra 结束科学运行的安排（11 月 17 日）](https://science.nasa.gov/blogs/science-news/2026/11/17/nasas-terra-mission-to-end/) · [NSIDC · Terra 每日积雪 MOD10A1，版本 61](https://nsidc.org/data/mod10a1/versions/61) · [NSIDC · Aqua 每日积雪 MYD10A1，版本 61](https://nsidc.org/data/myd10a1/versions/61) · [CMR · Terra 文件颗粒记录，修订 1](https://cmr.earthdata.nasa.gov/search/concepts/G3245037744-NSIDC_CPRD/1.umm_json) · [CMR · Aqua 文件颗粒记录，修订 1](https://cmr.earthdata.nasa.gov/search/concepts/G3334314410-NSIDC_CPRD/1.umm_json) · [NASA CMR · Terra 15:30 UTC 近实时条带，修订 1（2026-12-26 直连返回 404，见研究页存档）](https://cmr.earthdata.nasa.gov/search/concepts/G4433983519-LANCEMODIS/1.umm_json) · [NASA CMR · Terra 05:55 UTC 标准条带，修订 1](https://cmr.earthdata.nasa.gov/search/concepts/G4433869102-LAADS/1.umm_json) · [NASA CMR · Terra 积雪目录查询](https://cmr.earthdata.nasa.gov/search/granules.json?collection_concept_id=C2565093311-NSIDC_CPRD&point=85%2C32&temporal=2026-11-24T00%3A00%3A00Z%2C2026-12-01T16%3A00%3A00Z&sort_key%5B%5D=start_date&page_size=50) · [NASA CMR · Aqua 积雪目录查询](https://cmr.earthdata.nasa.gov/search/granules.json?collection_concept_id=C3091256524-NSIDC_CPRD&point=85%2C32&temporal=2026-11-24T00%3A00%3A00Z%2C2026-12-01T16%3A00%3A00Z&sort_key%5B%5D=start_date&page_size=50) · [Terra 团队 · 仪器状态与轨道沿革](https://terra.nasa.gov/terra-the-eos-flagship-2)

### 18　Euclid DR1‑Foundation 里，星系边缘为何在叠加图中变淡？

`[euclid-dr1-foundation]`　发布 2026-11-12　事件 2026-11-12　核查 2026-12-26

复核 ESA 公开日、IPAC 发放范围、§15.2.2 的低面亮度限制及 IRSA698 产品级 DOI。修正广域观测排除时段，避免将该时段套到所有验证数据。

[ESA / Euclid Consortium · DR1-Foundation 说明手册](https://euclid.esac.esa.int/dr/dr1/expsup/master.html) · [Caltech/IPAC · 发布范围及时间段](https://euclid.caltech.edu/page/euclid-dr1-foundation) · [IRSA · 数据阅读器与标识](https://irsa.ipac.caltech.edu/onlinehelp/euclid/euclid/overview.html) · [Euclid Collaboration · 数据发布论文](https://arxiv.org/abs/2611.16510) · [ESA · DR1‑Foundation 首批数据公开，2026 年 11 月 12 日](https://www.esa.int/articles/about-us/directorates/science/euclid/euclid-lays-the-foundation-for-its-best-ever-3d-map-of-the-universe) · [ESA · §15.2.2 Low Surface Brightness features](https://euclid.esac.esa.int/dr/dr1/expsup/Ch15.S2.SS2.html) · [IPAC · SPE 深场红移质量表](https://www.ipac.caltech.edu/doi/10.26131/IRSA698)

### 19　NEO Surveyor 的遮阳罩怎样兼顾挡光和发电？

`[neo-surveyor-sunshade-power-2026]`　发布 2026-10-26　未列单一事件日　核查 2026-12-26

核实 864 片太阳电池、夹角 23.5°、约 2 kW 峰值和 1、3、5、7 月各阶段。单面余弦演示不代表整阵输出。

[NASA · Sunshade for NASA’s NEO Surveyor Mission Ready for Its Day in Sun](https://science.nasa.gov/blogs/neo-surveyor/2026/10/26/sunshade-for-nasas-neo-surveyor-mission-ready-for-its-day-in-sun/)

### 20　ULA 公布面向 Artemis 的 Centaur 上面级开发计划

`[centaur-artemis-development-2026]`　发布 2026-10-23　未列单一事件日　核查 2026-12-26

按 ULA 通告区分 180K 与 180K+ 的原文称呼，约 50% 指推进剂容量。资格鉴定件、飞行件和载人评定均属开发安排。

[ULA · Centaur Upper Stage for Artemis Missions，2026-10-23](https://newsroom.ulalaunch.com/releases/united-launch-alliance-is-collaborating-with-nasa-for-the-development-of-a-centaur-upper-stage-for-artemis-missions)

### 21　Swift 任务结束后，重读 GRB 050315 的 X 射线余辉

`[swift-science-mission-end-2026]`　发布 2026-10-23　事件 2026-10-20　核查 2026-11-18

以 HEASARC 原件第 1 行复核净计数率与仪器修正值，区分事件窗与源区曲线。保留 11 月专题时点及处理所用 0 V 增益表。

[NASA’s Swift Mission Ends, Leaves Behind Scientific Bonanza](https://science.nasa.gov/missions/swift/nasas-swift-mission-ends/) · [NASA’s Swift Observatory Re-Entered Atmosphere](https://science.nasa.gov/blogs/swift/2026/11/02/nasas-swift-observatory-to-re-enter-atmosphere/) · [HEASARC · SWIFTMASTR — Swift Master Catalog](https://heasarc.gsfc.nasa.gov/W3Browse/swift/swiftmastr.html) · [Swift Archive: Getting Started](https://swift.gsfc.nasa.gov/archive/archive_start.html) · [Swift Archive Guide · Archive structure](https://swift.gsfc.nasa.gov/archive/archiveguide1/node4.html) · [Swift Archive Guide · Data files](https://swift.gsfc.nasa.gov/archive/archiveguide1/node5.html) · [HEASoft · xrtpipeline help](https://heasarc.gsfc.nasa.gov/docs/software/lheasoft/help/xrtpipeline.html) · [Swift Data Analysis](https://swift.gsfc.nasa.gov/analysis/) · [Swift Calibration Files](https://swift.gsfc.nasa.gov/caldb/) · [Swift XRT Calibration Files: Release Notes History](https://swift.gsfc.nasa.gov/caldb/docs/xrt/xrt_release_history.html) · [Swift MIS Calibration Files: Release History](https://swift.gsfc.nasa.gov/caldb/docs/misc/mis_release_history.html) · [NASA Swift · GRB 050315 事件记录](https://swift.gsfc.nasa.gov/archive/grb_table.html/fullview/050315/) · [UKSSDC · XSELECT 事件和区域提取](https://www.swift.ac.uk/analysis/xrt/xselect.php) · [Swift XRT 软件指南 · 第 3、4 章](https://swift.gsfc.nasa.gov/analysis/xrt_swguide_v1_2.pdf) · [Swift XRT 增益定标说明 · 4.1 节](https://swift.gsfc.nasa.gov/caldb/docs/xrt/xrt_gain_CALDB-04_v17.pdf) · [UKSSDC · 检查光子堆积](https://www.swift.ac.uk/analysis/xrt/pileup.php) · [Vaughan 等（2006）· 该次暴的观测分析](https://swift.gsfc.nasa.gov/results/publist/Vaughan_ApJ_638_920_2006.pdf)

### 22　Artemis III 公布近地轨道交会与对接试验方案

`[artemis-iii-orbital-demonstration-2026]`　发布 2026-10-23　未列单一事件日　核查 2026-12-26

按任务剖面拆开两次交会的高度、对接口、时长和是否进舱。12 月仅证实 Starship 被动对接机构完成地面机械适配检查。

[NASA · Artemis III Mission to Test Future Moon Lander Operations，2026-10-23](https://www.nasa.gov/missions/artemis/nasas-artemis-iii-mission-to-test-future-moon-lander-operations/) · [NASA · Advances Artemis III Rocket Test Preparations, Spacecraft Build，2026-12-23](https://www.nasa.gov/blogs/missions/2026/12/23/nasa-advances-artemis-iii-rocket-test-preparations-spacecraft-build/)

### 23　Dragonfly 在航电台架上演练土卫六首飞

`[dragonfly-simulated-flight-2026]`　发布 2026-10-23　未列单一事件日　核查 2026-12-26

复核类飞行航电、模拟导航输入与实物相机安装的范围，拆开图像生成耗时、曝光及时间戳误差。

[NASA · Dragonfly Completes First Simulated Flight](https://science.nasa.gov/blogs/dragonfly/2026/10/23/nasas-dragonfly-completes-first-simulated-flight/) · [NASA · DragonCam 安装与洁净室样片](https://science.nasa.gov/missions/dragonfly/nasas-titan-bound-dragonfly-rotorcraft-gets-its-eyes/)

### 24　Roman 如何从导星调试走到千万倍星光抑制

`[roman-science-commissioning-2026]`　发布 2026-10-22　未列单一事件日　核查 2026-12-26

跟到 12 月 8 日 L2 入轨及 12 月 22 日日冕仪公告。区分首批调试图、星光抑制演示与全面科学运行。

[NASA · Roman Space Telescope Enters Final Commissioning Phase](https://science.nasa.gov/blogs/roman/2026/10/22/nasas-roman-space-telescope-enters-final-commissioning-phase/) · [NASA · 11 月 13 日 Roman 仪器在轨对准结果](https://science.nasa.gov/blogs/roman/2026/11/13/instruments-on-nasas-roman-space-telescope-get-in-sync-for-science/) · [NASA · Roman Completes Orbital Insertion Burn, Arrives at L2，2026-12-11](https://science.nasa.gov/blogs/roman/2026/12/11/nasas-roman-completes-orbital-insertion-burn-arrives-at-l2/) · [NASA · Roman Coronagraph Achieves Key Goal，2026-12-22](https://science.nasa.gov/blogs/roman/2026/12/22/nasas-roman-coronagraph-achieves-key-goal/)

### 25　Psyche 开始近连续电推进巡航

`[psyche-electric-cruise-2026]`　发布 2026-10-22　事件 2026-09-28　核查 2026-12-26

核对四台轮用、推力上限、预计工作时间比例和不同方向的卸载推力。区分总冲量与沿航迹的净分量。

[NASA · Psyche Heads Toward Asteroid Belt](https://science.nasa.gov/blogs/psyche/2026/10/22/pedal-to-the-metal-nasas-psyche-heads-toward-asteroid-belt/)

### 26　火星旋翼的薄翼型，在哪些工况下升阻比更高？

`[mars-roamx-blade-2026]`　发布 2026-10-20　未列单一事件日　核查 2026-12-26

对照 NTRS 论文和风洞试验的雷诺数、马赫数、攻角与基准翼型，拆开数值失速结果和整机航程预测。

[NASA · Experimental Mars Helicopter Blade Designs Target Longer Flights](https://www.nasa.gov/science-research/aeronautics-research/nasa-experimental-mars-helicopter-blade-designs-target-longer-flights/) · [NASA NTRS 20260008997 · Computational and Experimental Comparison of CLF5605 and Roamx-0201 Martian Helicopter Rotor Airfoils](https://ntrs.nasa.gov/citations/20260008997) · [NASA NTRS 20240004230 · 火星风洞两种翼型的试验工况与测量方法](https://ntrs.nasa.gov/citations/20240004230)

### 27　EcosimPro 7.2.2 发布后，如何检查阀门切换时刻？

`[ecosimpro-release-2026]`　发布 2026-10-19　事件 2026-10-19　核查 2026-12-26

按厂商 Releases 分辨 Major Version 与 Service Pack，未从日期表推断算法改动。补可手算的事件回归。

[EcosimPro · Product Description / Releases](https://ecosimpro.com/products/ecosimpro/)

### 28　Euclid 发现彗星 C/2026 S1

`[euclid-comet-detection-2026]`　发布 2026-10-19　事件 2026-10-08　核查 2026-12-26

对照 ESA 发现报道和 VIS 三帧图注，重算曝光与相邻取像间隔。保留 MPC 确认日和视场总数。

[ESA · Euclid discovers new comet](https://www.esa.int/articles/about-us/directorates/science/euclid/euclid-discovers-new-comet) · [ESA · C/2026 S1 (Euclid) 在巡天图像中的条纹](https://www.esa.int/media/comet-c-2026-s1-euclid-streaks-across-the-sky)

### 29　Griffin-1 在 JPL 怎样测质量特性与热真空响应？

`[griffin-environmental-tests-2026]`　发布 2026-10-13　未列单一事件日　核查 2026-12-26

核对 PIA26708 图 A 至 D 与热真空试验顺序，指出英公制错配及替代载荷，另查 NASA 任务日历。

[NASA · JPL 环境试验的原文与图注（10 月 13 日）](https://www.nasa.gov/missions/moon-base/nasa-jpl-testing-readies-voyager-technologies-lander-for-moon-mission/) · [NASA 影像库 · PIA26708，Griffin-1 热真空试验](https://science.nasa.gov/photojournal/voyager-technologies-griffin-1-completes-environmental-testing-at-nasa-jpl/) · [NASA · Moon Base: Voyager Griffin-1 任务日历](https://www.nasa.gov/event/clps-flight-astrobotics-griffin-mission-one/)

### 30　Artemis II 的影像、音频与 SPICE 几何内核可以从哪里取得？

`[artemis-ii-science-data-2026]`　发布 2026-10-07　事件 2026-10-07　核查 2026-12-02

复读 SPICE 1.0 标签、PDS 接口、33 行清单和装载顺序。登记网页与两份机器可读记录的结束时刻相差 12 小时，保留差异。

[NASA · Releases Artemis II Lunar Science Data, Images](https://www.nasa.gov/blogs/missions/2026/10/07/nasa-releases-artemis-ii-lunar-science-data-images/) · [PDS Geosciences · Artemis II archive availability notice](https://pds-geosciences.wustl.edu/missions/artemis2/index.htm) · [Artemis II Lunar Science Data User Guide](https://assets.science.nasa.gov/content/dam/science/missions/artemis/artemis-ii-prelimsci-report-/artemis2_data_user_guide.pdf?emrc=6ac65c2316ac9) · [NASA PDS · SPICE 数据包登记](https://pds.nasa.gov/ds-view/pds/viewBundle.jsp?identifier=urn:nasa:pds:artemis2_spice) · [NAIF · 数据包版本 1.0 的 XML 标签](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/artemis2/artemis2_spice/bundle_artemis2_spice_v001.xml) · [NAIF · 科学内核清单 CSV](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/artemis2/artemis2_spice/spice_kernels/collection_spice_kernels_inventory_v001.csv) · [NAIF · artemis2_v01.tm 官方装载清单](https://naif.jpl.nasa.gov/pub/naif/pds/pds4/artemis2/artemis2_spice/spice_kernels/mk/artemis2_v01.tm) · [NASA PDS · Artemis II SPICE 1.0 机器可读登记记录](https://pds.nasa.gov/api/search/1/products/urn:nasa:pds:artemis2_spice::1.0)

### 31　ESA 统计的近地轨道物体，为何有两个总数？

`[esa-space-environment-2026]`　发布 2026-09-14　事件 2026-09-08　核查 2026-12-26

对读 10.1 版封面与表 1.2、1.3、3.1、3.2。核对轨道分类与保护区相交两种计数，分开报告签发、摘要出版及统计截止。

[ESA · Space Environment Report 2026](https://www.esa.int/Space_Safety/Space_Debris/ESA_Space_Environment_Report_2026) · [ESA Space Debris Office · Annual Space Environment Report，10.1 版，第 15、63 页（滚动链接）](https://www.sdo.esoc.esa.int/environment_report/Space_Environment_Report_latest.pdf)

### 32　MFEM 4.10 能读 Gmsh 4.1，边界分组也读对了吗？

`[mfem-410-2026]`　发布 2026-09-01　事件 2026-09-01　核查 2026-12-26

按 v4.10 固定标签核对投影、求积、复数混合形式和 Gmsh 4.1，删除误连 OpenMDAO 的来源。补稳态热传导检查。

[MFEM · Version 4.10 CHANGELOG](https://github.com/mfem/mfem/blob/v4.10/CHANGELOG) · [MFEM · v4.10 固定版 CHANGELOG 纯文本](https://raw.githubusercontent.com/mfem/mfem/v4.10/CHANGELOG)

### 33　deal.II 9.8.0 为何收紧并行向量的写入检查？

`[dealii-980-2026]`　发布 2026-08-09　事件 2026-08-09　核查 2026-12-26

对照首页发布日期和不兼容项第 1、15 条，将初始化要求限于特定接口，区分拥有值和跨进程副本。

[deal.II · Changes between 9.7.1 and 9.8.0](https://dealii.org/developer/doxygen/deal.II/changes_between_9_7_1_and_9_8_0.html) · [deal.II · Official News](https://dealii.org/)

### 34　OpenFOAM 14 如何读入带单位的直径？

`[openfoam14-2026]`　发布 2026-07-14　事件 2026-07-14　核查 2026-12-26

锁定 Foundation 发行线、主版与两个补丁标记。按发布说明中的 500 mm 示例核算面积和单位错误量级。

[OpenFOAM Foundation · OpenFOAM 14 Released](https://openfoam.org/release/14/) · [OpenFOAM Foundation · v14 Patch Releases](https://openfoam.org/news/v14-patch/)

### 35　ESA 的 AMAT 怎样把轨迹设计接到导航分析？

`[esa-amat-2026]`　发布 2026-07-13　未列单一事件日　核查 2026-12-26

纠正标题误译。核查 MIDAS 许可、共享的 GODOT 基础和 MARTA 多圈转移示例，避免把 Juice 的实际设计归给 AMAT。

[ESA · AMAT: charting ESA’s path through the Solar System](https://www.esa.int/Enabling_Support/Operations/AMAT_charting_ESA_s_path_through_the_Solar_System)

### 36　CelesTrak 的六位目录号怎样保住对象身份？

`[celestrak-catalog-format-2026]`　发布 2020-05-27　事件 2026-07-11　核查 2026-12-26

将格式文档首发日、页面修订日与五位号用尽日分开。补 CelesTrak 来源，明确服务范围与 OMM 序列化区别。

[CelesTrak · A New Way to Obtain GP Data](https://celestrak.org/NORAD/documentation/gp-data-formats.php)

### 37　CelesTrak 的 GP 根数何时值得再下载？

`[celestrak-gp-format-and-cache-2026]`　发布 2026-05-15　事件 2026-07-11　核查 2026-12-26

对读政策 11 月 16 日修订和格式文档 5 月 9 日默认值调整。区分目录检查、实际下载、响应失败与平均根数时标。

[CelesTrak · Usage Policy（2026-05-15 发布，11-16 更新）](https://celestrak.org/usage-policy.php) · [CelesTrak · GP 数据查询、格式与六位目录号公告](https://celestrak.org/NORAD/documentation/gp-data-formats.php) · [CelesTrak · 平均根数与匹配传播模型的说明](https://celestrak.org/columns/v04n05/index.php)

### 38　Artemis II 返回后，三个距离分别量的是什么？

`[artemis-ii-return-2026]`　发布 2026-04-10　事件 2026-04-11　核查 2026-12-26

用 PDS 的 UTC 起止时间复算飞行时长，以 5 月 7 日修订数核对最远地距、近月高度和总里程。

[NASA · NASA Welcomes Record-Setting Artemis II Moonfarers Back to Earth](https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/) · [PDS Artemis II mission chronology (UTC)](https://pds-geosciences.wustl.edu/missions/artemis2/index.htm)

### 39　SPENVIS 4.6.14 改了哪些太阳活动与地磁输入？

`[spenvis-4614-2026]`　发布 2025-06-26　事件 2025-06-26　核查 2026-12-26

核对 www 与主域首页、intro.php 的 Current Version，按当前官网修订发布日期，保留历史 ID。分清太阳射电通量和地磁指数。

[SPENVIS · Version Announcements](https://spenvis.oma.be/announcement.php) · [SPENVIS · Current Version](https://www.spenvis.oma.be/) · [NOAA SWPC · F10.7 cm Radio Emissions](https://www.swpc.noaa.gov/phenomena/f107-cm-radio-emissions) · [GFZ · About Kp](https://kp.gfz.de/en/about-kp)

### 40　Ariane 64 首飞同时换上四台助推器和长整流罩

`[ariane64-debut-2026]`　发布 2026-02-12　事件 2026-02-12　核查 2026-12-26

按 VA267 封装记录和 ESA 起飞图注核对 32 星、20 米长罩及两种参考运力。区分运力、当次载荷质量和推力。

[ESA · First Ariane 6 with four boosters launched](https://www.esa.int/ESA_Multimedia/Images/2026/02/First_Ariane_6_with_four_boosters_launched) · [Arianespace · Mission VA267，32 星与 20 米整流罩封装](https://www.arianespace.com/news/mission-va267-encapuslation-complete-and-fairing-on-launch-pad/)

### 41　NISAR 科学数据如何选版，哪些观测无法补回？

`[nisar-science-phase-2025]`　发布 2025-11-28　事件 2026-11-06　核查 2026-12-02

区分 ISRO 的 S 波段首幅图与 ASF 的 L 波段验证版，对照 CRID、10 月双版本重叠与跨月永久缺测。

[ISRO · NISAR Mission enters Science Phase](https://www.isro.gov.in/NISAR_Mission_Science_Phase.html) · [ASF · NISAR L 波段数据可用性](https://nisar-docs.asf.alaska.edu/availability-overview/) · [ASF · 已知问题与永久缺测](https://nisar-docs.asf.alaska.edu/nisar-known-issues/)

### 42　Proba-3 失联后，两颗卫星怎样重新造出日食？

`[proba3-eclipse-2025]`　发布 2025-06-16　事件 2025-05-23　核查 2026-12-26

用 ESA 图注补 2025 年 5 月 23 日曝光，用 2026 年 6 月 4 日任务记录区分两次恢复尝试与 6 月 9 日通报。

[ESA · Proba-3’s first artificial solar eclipse](https://www.esa.int/Enabling_Support/Space_Engineering_Technology/Proba-3_s_first_artificial_solar_eclipse) · [ESA Proba-3 团队 · 二月故障调查](https://blogs.esa.int/proba-3/2026/03/19/what-happened-to-the-coronagraph/) · [ESA · 恢复编队后的日冕观测](https://www.esa.int/articles/we-re-back-proba-3-ready-for-more-science) · [ESA · 2025 年 5 月 23 日 ASPIICS 偏振白光图注](https://www.esa.int/ESA_Multimedia/Images/2025/06/Solar_corona_viewed_by_Proba-3_s_ASPIICS3) · [ESA Proba-3 团队 · Back to formation flying! And a peek at Earth，2026-06-04](https://blogs.esa.int/proba-3/2026/06/04/back-to-formation-flying-and-a-peek-at-earth/)

### 43　嫦娥六号 NILS 的月面负离子计数怎样读

`[change6-nils-ions]`　发布 2025-06-10　事件 2024-06-02　时间线核查 2026-12-02　时长补核 2026-12-27

用大学仓储原文图 3、方法和 Crossref 上线日核对 H⁻ 反散射产额及 O⁻ 上限。重读 v3 的矩阵、README 与处理软件。README 的 172 次扫描和 43.3 秒用于描述合并计数。decompose_mass_spectrum.py 取平均 171 次，counts_to_physical.py 与 get_fluxes.py 按每个方向每档 31.25 毫秒和八个方向的几何因子之和换算。两种口径分列，避免重复乘入方向数。

[Wieser 等 · 月表负离子测量论文](https://www.nature.com/articles/s43247-025-02399-7) · [瑞典国家数据服务 · 第三版目录、版本历史与许可](https://researchdata.se/en/catalogue/dataset/2024-442/3) · [NILS · 48 × 64 原始符合计数矩阵](https://api.researchdata.se/dataset/2024-442/3/file/data/nils_exm_matrix_surface.csv) · [Wieser 与 Zhang · 第三版文件说明](https://api.researchdata.se/dataset/2024-442/3/file/documentation/README.txt) · [NILS · 第三版 Python 处理程序与标定](https://api.researchdata.se/dataset/2024-442/3/file/documentation/nils_analysis.zip) · [瑞典空间物理研究所 · 仪器团队说明](https://www.irf.se/en/aktuellt/2025/06-30-svenskt-rymdinstrument-har-upptackt-ny-partikeltyp-pa-manen/) · [数据许可 · CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) · [DiVA 研究仓储 · Wieser 等论文全文，图 3 与表 1](https://www.diva-portal.org/smash/get/diva2:2041006/FULLTEXT01.pdf) · [Crossref · 论文 DOI 与在线出版记录](https://api.crossref.org/works/10.1038/s43247-025-02399-7)

### 44　Blue Ghost 触地前，月尘何时开始扬起？

`[blue-ghost-landing-2025]`　发布 2025-03-02　事件 2025-03-02　核查 2026-12-26

对齐 Firefly 落地记录、NASA 的 SCALPSS 1.1 预览和月夜结束通报。区分 100 米目标区与实际着陆偏差。

[Firefly Aerospace · Blue Ghost Lunar Landing Announcement](https://investors.fireflyspace.com/news-releases/news-release-details/firefly-aerospace-becomes-first-commercial-company-successfully) · [NASA · SCALPSS 1.1 着陆相机、近似高度与羽流](https://www.nasa.gov/general/nasa-cameras-on-blue-ghost-capture-first-of-its-kind-moon-landing-footage/) · [NASA · Science Continues After Firefly’s First Moon Mission Concludes](https://www.nasa.gov/news-release/nasa-science-continues-after-fireflys-first-moon-mission-concludes/)

### 45　SpaDeX 第二次对接少了哪一次停靠？

`[spadex-docking-2025]`　发布 2025-01-16　事件 2025-01-16　核查 2026-12-26

用 ISRO 首次对接、解锁、第二次对接与再入公告串联全程，区分人工停靠、自主接近和双向供电试验。

[ISRO · Successful Docking of SPADEX Satellites](https://www.isro.gov.in/spadex_docking.html) · [ISRO · SPADEX Undocking Successful，2025-03-13](https://www.isro.gov.in/ISRO_EN/spadex_undocking_successful.html) · [ISRO · 第二次对接及双向供电，2025-04-21](https://www.isro.gov.in/ISRO_EN/Spadex_Successful_demonstration_of_Second_Docking_and_Power_Transfer.html) · [ISRO · SPADEX Satellites Re-entry into Earth’s Atmosphere，2026-10-23](https://www.isro.gov.in/SPADEX_Satellites_Re_entry_into_Earths_Atmosphere.html)

### 46　嫦娥六号返回器两次再入，何时转入开伞姿态？

`[change6-return-2024]`　发布 2024-06-25　事件 2024-06-25　核查 2026-12-26

按国家航天局原稿核对导航注入、分离、两次再入、开伞姿态与开伞高度，另查 6 月 28 日样品交接实测质量。

[国家航天局 · 嫦娥六号任务圆满成功](https://www.cnsa.gov.cn/n6758823/n6758844/n10518102/n10518147/c10565180/content.html) · [国家航天局 · 嫦娥六号带回 1935.3 克月球样品，交接至地面应用系统](https://www.cnsa.gov.cn/n6758823/n6758844/n10518102/n10518147/c10567320/content.html)

### 47　H3 试验二号机发出了分离信号，地面何时听到卫星？

`[h3-tf2-2024]`　发布 2024-02-17　事件 2024-02-17　核查 2026-12-26

逐字核 CE-SAT-IE 与 TIRSAT 分离措辞，引入卫星研制方后续收讯记录，保留 VEP-4 和二级处置。

[JAXA · Launch Result of H3 Launch Vehicle test flight No.2](https://global.jaxa.jp/press/2024/02/20240217-1_e.html) · [Japan Space Systems · TIRSAT 地面接收记录（日文）](https://www.jspacesystems.or.jp/news/4320.html)

### 48　贝努的 121.6 克，后来去了哪里？

`[bennu-sample-ledger]`　发布 2024-02-15　事件 2023-09-24　核查 2026-12-26

核对 SamCam、StowCam、称量与分样三批证据。把两个分样编号和 XCT 累计数量与 ARES 两期通讯逐一对应。

[NASA 约翰逊中心 · 分批称量与返回总量](https://science.nasa.gov/blogs/osiris-rex/2024/02/15/nasa-announces-osiris-rex-bulk-sample-mass/) · [NASA · 2020 年 10 月 22 日取样头检查影像](https://www.nasa.gov/news-release/nasas-osiris-rex-spacecraft-collects-significant-amount-of-asteroid/) · [NASA · 收舱相机与锁定回执](https://www.nasa.gov/news-release/nasas-osiris-rex-successfully-stows-sample-of-asteroid-bennu/) · [ARES · 2026 年 5 月馆藏通讯，图 1](https://ares.jsc.nasa.gov/astromaterials-newsletter/vol8-no1/osirisrex-news.cfm) · [ARES · 2026 年 10 月馆藏通讯，图 1](https://ares.jsc.nasa.gov/astromaterials-newsletter/vol8-no2/osirisrex-news.cfm)

### 49　SLIM 的着陆精度为何既有三四米，又有五十多米？

`[slim-landing-analysis-2024]`　发布 2024-01-25　事件 2024-01-19　核查 2026-12-26

核读 JAXA 1 月技术报告与 12 月总结，区分避障前精度、接地点偏差及按十米取整的档案值。补喷管调查和任务结束日。

[JAXA / ISAS · SLIM Results from the Moon Landing](https://global.jaxa.jp/press/2024/01/file/jaxa_doc01_20240125_e.pdf) · [JAXA · 2024 年 12 月 26 日任务总结，第 11 至 13 页（日文 PDF）](https://www.jaxa.jp/projects/files/youtube/slim/jaxa_doc01_20241226.pdf) · [JAXA · 2024 年 8 月 26 日月面运行结束公告（日文）](https://www.jaxa.jp/press/2024/08/20240826-1_j.html) · [ISAS/JAXA DARTS · SLIM 任务与观测档案](https://darts.isas.jaxa.jp/en/missions/slim)
