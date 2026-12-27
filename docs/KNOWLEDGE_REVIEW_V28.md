# 四个观测问题的复算记录

2026-12-27。与[此前 71 篇的审查](KNOWLEDGE_REVIEW_V26.md)合并后，学习目录有 75 篇笔记，图谱有 288 条关系，30 条学习路线。新增的 24 段正文以实验输入、推断条件和误用为线索组织。引用和关键计算见[正文核验](../scripts/test-knowledge-analysis.mjs)。

### [finite-sun] 日面还露出两成，直射光也剩两成吗

[进入笔记](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Ffinite-sun)。同心遮挡取解析解，地球轮廓用两种几何求交，曝光另用分段高斯积分。角度改正只及光球与地球中心，不含地形和大气。见[月面光学核验](LUNAR_ECLIPSE_V28.md)。

[LROC · 危海着陆区与测站经纬度](https://lroc.im-ldi.com/images/1407) · [NAIF · 固定观察者的 SPKCPO](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/spkcpo_c.html) · [Hestroffer 与 Magnan · 临边昏暗系数表 2](https://www.physics.hmc.edu/faculty/esin/a101/labs/limbdark.pdf#page=3) · [LISIRD · TSIS-1 混合太阳参考谱 V2](https://lasp.colorado.edu/lisird/data/tsis1_hsrs_binned_fs/)

### [quality-mask] 为什么清理过的数据里找不到喷气记录

[进入笔记](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Fquality-mask)。实际读取五份 MAST 原件，按两星及产品核对四种质量掩码。确定与可能标记的筛选行为不同。窗口和合并组数分别保留，不能作为推力器点火计数。见[K2 文件与掩码](K2_DRIFT.md)。

[MAST · K2 质量标记修订表](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/k2/_documents/KSCI-19116-002.pdf#page=37) · [MAST · 工程遥测手册图 2](https://archive.stsci.edu/files/live/sites/mast/files/home/missions-and-data/kepler/_documents/KSCI-19150-001.pdf#page=19) · [Lightkurve · KeplerTargetPixelFile](https://lightkurve.github.io/lightkurve/reference/api/lightkurve.KeplerTargetPixelFile.html) · [Lightkurve 2.6.0 · 发布文件与源代码](https://pypi.org/project/lightkurve/2.6.0/) · [Kepler 团队 · K2 发布说明](https://keplergo.github.io/KeplerScienceWebsite/k2-data-release-notes.html)

### [angular-motion] 换一个观测位置，会多出多少像移

[进入笔记](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Fangular-motion)。观测位置来自 MOMAG 记录。轨道取 JPL #55，9 月 30 日与 10 月 1 日在所列资料弧之前。区分瞬时视差、长度之差、共同切平面上矢量之差。见[三次观测与输出字段](HIRIC_V28.md)。

[任鑫等 · 天问一号的星际彗星观测](https://doi.org/10.3847/2041-8213/ae61b3) · [作者公开稿 · 表 1 与 II.2 节](https://arxiv.org/html/2603.10350v3) · [中国科大 · 天问一号 MOMAG 公开产品](https://space.ustc.edu.cn/dreams/tw1_momag/) · [NASA/JPL · Horizons 接口和输出字段](https://ssd-api.jpl.nasa.gov/doc/horizons.html)

### [range-residual] 同一组激光回波，残差为何相差几米

[进入笔记](https://windscode.github.io/orbital-research/#/knowledge?read=lesson%2Frange-residual)。以未舍入的残差相减，再取三位小数。计入固定地面点与运动卫星的三事件解算、大气、引力及质心修正。测试覆盖下里五点和其他两站的不同 H5 对应情况。见[三站轨道预报复核](SLR_FORECAST_V26.md)。

[ILRS · CRD 2.01 观测与预报头](https://ilrs.gsfc.nasa.gov/docs/2022/crd_v2.01e3.pdf#page=56) · [EDC · 下里站五个标准点](https://edc.dgfi.tum.de/en/data/npt2/1186419/) · [EDC · HTS 33301](https://edc.dgfi.tum.de/en/data/cpf2/466061/) · [EDC · SGF 33501](https://edc.dgfi.tum.de/en/data/cpf2/466319/) · [IERS · 第十一章传播时间模型](https://iers-conventions.obspm.fr/content/chapter11/tn36_c11.pdf)
