# 东方号、联盟号与和平号结构核验

## 东方一号 3КА № 3

基准时刻为 1961 年 4 月 12 日载人入轨、制动发动机尚未启动。+Y 由设备舱指向球舱天线极，+Z 指向脚边装有 Взор 的一侧。球舱中心为原点，每米 1.31 展示单位。显示用坐标轴不表示惯性系姿态。

| 量或部件 | 采用口径 | 证据与边界 |
| --- | --- | --- |
| 质量 | 4,725 kg，分为返回舱 2,460 kg 和含制动装置的设备舱 2,265 kg | [切尔托克回忆录第三卷，PDF 第 108–109 页](https://www.nasa.gov/wp-content/uploads/2015/04/636007main_RocketsPeopleVolume3-ebook.pdf#page=108)同时给出 1.6 m³ 舱内自由空间。不能用球体体积直接代替。 |
| 船体 | 主体基准长 4.30 m、球舱外径 2.30 m、设备舱环缘外径 2.50 m | 沿用切尔托克的飞船长径。模型量取球壳极点到主喷管出口，不计天线。原文未定义精确端点。 |
| 另一组长径 | 不含天线长 4.4 m，最大直径 2.43 m | [Игнатьев，《Наука и техника》2006 年第 6 期，第 51–52 页](https://epizodsspace.airbase.ru/bibl/nauka_i_tehnika/2006/6/dela.pdf#page=7)还给出设备舱长 2.25 m。模型把 2.43 m 用于双锥壳，2.50 m 用于接合环。这是建模约定，不能据此解释两份资料的差值。 |
| 连接 | 设备舱前端凹进，承托球舱下部 | 设备舱前缘在 y = −0.90 m，尾部主喷管口在 −3.15 m。两舱轴向区间相交 0.25 m。凹形隔板沿半径 1.153 m 的球面退让，预留间隙为模型选择。 |
| 热防护与开口 | 热防护厚度在 40–110 mm 之间变化。三个舱口的通径各为 1 m | 按上述第 51 页复原开口和功能。对局部单位外法线 n，模型厚度取 (75 − 35 nᵧ) mm。仅两端来自资料，过渡和舱口角度为估计。球面分片直接接入洞口，盖下没有贯穿的整球。 |
| 两类降落 | 1 号舱口供进出与弹射，2 号盖下有舱伞，3 号供检修 | [ESA 飞行经过](https://www.esa.int/About_Us/50_years_of_ESA/50_years_of_humans_in_space/The_flight_of_Vostok_1)记录约 7 km 高度抛盖、约 2 秒后弹射，舱伞约在 2.5 km 打开。个人主伞和备用伞随座椅布置。没有模拟分离延迟、带人弹射或伞降动力学。 |
| 舱内 | 脚边 Взор、带地球仪的仪表板、手柄、控制台与两台摄像机 | [NASA/TP–2006–213725，第一卷，照片 4 及图例](https://ntrs.nasa.gov/api/citations/20060051629/downloads/20060051629.pdf#page=39)为历史资料汇编。照片用于核对部件和相邻关系，仪表与地球仪不显示当日遥测。 |
| 舱间球瓶 | 外环共 16 个，供在轨氮气姿控和生命保障 | Игнатьев 第 52 页明确总数及两类用途。[3КА 系统说明](https://osiktakan.ru/space_ap/vostok_3KA_comp-shem.html)列出两套各 8 个气体喷口。未逐瓶分配介质。喷口相位、管束以及支架均为示意。 |
| 通信和测量 | 球端指令天线，设备舱外的带状天线，后端 Трал 和 Сигнал | [克尔德什应用数学研究所 2025 年第 15 号预印本，图 3](https://www.keldysh.ru/papers/2025/prep2025_15.pdf#page=30)与[结构图对照](https://astranews.org/wp-content/uploads/2022/08/14-Astra-News-Fourteenth-Issue-August-5-2022.pdf#page=26)。天线长度、折返细部、展开角和着色按图估读，未复原方向图。 |
| TDU-1 | 轴线主机、制动专用稳定喷口、环形贮箱、单独的两只增压瓶 | [Матвеев 与 Семенов 教材 §2.5，图 2.27](https://library.voenmeh.ru/cnau/RjJ5Nw2R8VpGKCj.pdf#page=39)记录的是 Zenit 系列使用的同型 8Д66。取主喷管长 420 mm、出口直径 269 mm、喉径 54 mm，燃烧室长 280 mm、直径 145 mm，俯仰、偏航、滚转稳定喷口各 2、2、4 个。没有把这些同型参考写成东方一号的独立验收数据。制动段喷口与在轨的两套冷气喷口分开。 |

### 复核范围

运行 `node scripts/test-crew-soviet.mjs`。脚本核对程序生成的几何、导出 GLB 与档案分组。各顶点都变换到组装坐标系后除以显示比例，避开旋转包围盒扩大带来的误差。

- 对三个开口的内壁，两端顶点投影至各自舱口的法平面，验证半径 0.500 m。舱内仪表、座椅、舱伞和 Взор 内段位于估算的压力壳边界内。
- 空座椅整体沿 1 号舱口法线投影，最大半径约 0.414 m。释放舱盖后，以该半径扫描出口通道，检查与固定部件的三角面净空。结果不包括穿着航天服的人员、离舱动作和轨道偏差。
- 外部 16 个气瓶和 TDU-1 内部 2 个增压瓶使用理想球体，逐一检查空间包围盒相交的其他零件三角面。此检查不覆盖全船每一对装配件。

## 联盟 MS-18 与两艘和平号来访飞船

主档取 2021 年 4 月 9 日联盟 MS-18 接近国际空间站“晨曦”舱的自由飞行阶段。+Y 指向前部对接口，+X 沿太阳翼，+Z 为潜望镜方向。每米 0.775 展示单位。和平号旁的联盟 TM-23 和 TM-24 使用独立构型。

### 同一艘飞船的三次记录

[NASA RP-1357 §1.3.3](https://ntrs.nasa.gov/api/citations/19950016829/downloads/19950016829.pdf#page=25)把 1966 年 11 月 28 日“宇宙 133 号”的无人试飞与 1967 年 4 月 23 日科马罗夫乘联盟一号的首次载人飞行分列。档案检索采用后一个年份。这里的现代飞船还要同时辨认飞船编号、所在舱口和乘员名单。

| MS-18 的时点 | 接口与乘员 |
| --- | --- |
| 2021-04-09 | [ISS064-E-055954 接近照](https://www.nasa.gov/image-article/soyuz-ms-18-crew-ship-approaches-space-station/)记录诺维茨基、杜布罗夫和范德海乘 MS-18 接近晨曦号。模型以此为准。 |
| 2021-09-28 | 原班乘员驾驶飞船[离开晨曦号](https://www.nasa.gov/blogs/spacestation/2021/09/28/soyuz-crew-ship-undocks-to-begin-port-relocation/)并[转泊科学号](https://www.nasa.gov/blogs/spacestation/2021/09/28/soyuz-crew-ship-docks-to-new-science-module-port/)。NASA 通报的 08:21 与 09:04 EDT 分别为 12:21 与 13:04 UTC，相隔约 43 分钟。两端均按分钟记，含脱离、机动和重新接近。 |
| 2021-10-17 | [NASA 返航实录](https://www.nasa.gov/blogs/spacestation/2021/10/17/russian-station-veteran-filmmakers-back-on-earth/)记载 MS-18 于 00:35 EDT（04:35 UTC）着陆。返航乘员是诺维茨基与两名电影工作者。 |

现代联盟号的离轨制动由服务舱主发动机执行。制动完成后才分舱。进入大气层时，轨道舱与服务舱烧毁，返回舱以热盾保护乘员。可交叉核对[ESA 乘员讲解第 36 问](https://blogs.esa.int/tim-peake/2016/03/27/frequently-asked-questions/index.html)和 [NASA 飞船操纵特性汇编第 244 页](https://ntrs.nasa.gov/api/citations/20220013375/downloads/20220013375.pdf#page=244)。模型的「只看返回舱」只控制分组可见性，保留在轨时的潜望镜和保温罩。

### 尺寸、舱段与交会设备

| 项目 | 联盟 MS-18 | 1996 年联盟 TM-23 / TM-24 |
| --- | --- | --- |
| 标称长度、最大直径、展开宽度 | 7.2、2.7、10.6 m，据 [ESA 现代联盟号概览](https://www.esa.int/articles/about-us/directorates/human-and-robotic-exploration/the-russian-soyuz-spacecraft) | 6.98、2.72、10.6 m，据 [NASA RP-1357 第 53 页，图 1-30](https://ntrs.nasa.gov/api/citations/19950016829/downloads/19950016829.pdf#page=68) |
| 量取端点 | 尾部安装环到前部对接面，外伸探杆估计再加 0.58 m | 以同一对端面量取，前端面与空间站相接，不显示伸出的捕获杆 |
| 交会设备 | Курс-НА，参考 [NASA 首飞说明](https://www.nasa.gov/blogs/spacestation/2016/07/05/crew-will-take-two-day-ride-on-upgraded-soyuz/)和[来船正面照 ISS064-E-055954](https://www.nasa.gov/image-article/soyuz-ms-18-crew-ship-approaches-space-station/) | 原型 Курс，交会天线支臂按图 1-30 估读，不沿用 MS 的深色圆形天线单元 |
| 仪器推进舱上的 DPO | [Roscosmos 第 6646 条](https://t.me/s/roscosmos_gk?before=6667)给出两路各 14 台。尾部 4 × 2，前部 2 × 4 + 2 × 6，均为大推力型 | 尾面四组各含 1 大、2 小，前部两组各含 3 大、2 小，另两组各有 2 大。共 14 大、12 小。详见 [N. Pillet 的图 3.2.6–3.2.9 与 6.1–6.2](https://kosmonavtika.com/vaisseaux/soyouz/tech/kdu/kdu.html) |
| 舱内 | 三张减振座椅、控制台、两个伞包与轨道舱内装 | 和平号对接展示只复原访客外部结构，未移植 MS 舱内件 |

### 依据与限制

- [ESA-HSO-COU-035 图版](https://wsn.spaceflight.esa.int/docs/Factsheets/35%20Soyuz%20LR.pdf)第 1 页给出 2.5、2.1、2.6 m 的分舱尺寸和 80、70 cm 的通道直径。第 3 页另列 TMA 总长 6.98 m。MS 模型按第 1 页分界和 ESA 现代概览取 7.2 m。TM 采用 NASA 独立列出的 6.98 m。模型端面和缩短段的位置属于取点约定，不能证明两型的长度差全部来自轨道舱。
- [NASA ISS064-E-000143](https://www.nasa.gov/image-article/soyuz-ms-16-crew-ship-departs-space-station/) 和 [ISS067-E-000259](https://www.flickr.com/photos/nasa2explore/51989284353/) 是 MS-16、MS-19 的离站斜视图。两图支持每侧四块折叠板、背架、舱门、标识和潜望镜位置，不用作 MS-18 在轨姿态测量。图中前端天线细部另参照 [RussianSpaceWeb 的改型记录](https://russianspaceweb.com/soyuz-ms.html)。
- [ESA 的对接说明](https://blogs.esa.int/luca-parmitano/2019/07/20/from-launch-to-docking/)区分探杆接触、回收拉近和八处锁钩的硬连接。接口外径按[同类俄制机构示意](https://www.esa.int/esapub/br/br250/br250.pdf#page=151)取 1.3 m。未复原锁钩轮廓、探杆姿态或受力。
- [NASA 合作伙伴飞船说明](https://www.nasa.gov/international-partner-rockets-and-spacecraft/)列出返回舱的 8 个过氧化氢姿控喷口。底部 6 台固体软着陆火箭和仪表、座椅均参考 [TMA 任务手册](https://www.nasa.gov/wp-content/uploads/2023/06/expedition16-presskit.pdf#page=44)及 ESA 舱段图。MS 的单独返回舱视图保留在轨外形，没有模拟分离、掀盖、抛热盾及点火。
- [NASA 2026 年 MS-29 对接记录](https://www.nasa.gov/news-release/nasa-astronaut-anil-menon-crewmates-arrive-at-space-station/)中的目标为“码头”节点舱。仅作为系列后续实例。

`node scripts/test-crew-soviet.mjs` 测量实网格的三个舱段长度、翼端、探杆、通径、折叠板分段和喷口数量，逐点检查座舱布置，并对四个示意推进剂球箱与其他零件做三角面净空检查。另运行 `node scripts/test-shenzhou.mjs`，确认两型独立生成以及联盟号 GLB 与源码逐点一致。

### 返回舱内的观察位

从[中席](https://windscode.github.io/orbital-research/#/vehicles?model=soyuz&part=cabin&cabin=50%2C0%2C24.05&assembly=descent-module)开始，点“看潜望镜”，再依次选左右席。三次取景都应指向同一个目镜。对准舱口时，侧席会同时看到一部分回收伞舱。拖动或用方向键可以转头，Home 键回到本席的仪表板。选定目标后换座会保持目标，手动观察时换座则保持转角。复制地址即可在另一台设备重开观察位。地址中的深度在该型号上只接受 0、50、100 三个座位索引。

- [NASA 对联盟飞船的介绍](https://www.nasa.gov/international-partner-rockets-and-spacecraft/)和[英国国家航天中心的 Kazbek-U 藏品](https://www.spacecentre.co.uk/collections/categories/space-oddities/kazbek-u-shock-absorbing-couch/)支持按乘员定制衬垫。头托、深座衬、脚兜和肩带参考后者的照片。馆藏实物属于 1991 年和平号任务。
- [ESA 训练舱照片](https://www.esa.int/media/interior-of-a-soyuz-tma-simulator-en-58273)用于估计双屏、目镜、侧手柄和内衬的相对布置。训练舱属于 TMA 系列。MS-18 公开接近照片用于外形。显示器仅画反光玻璃，没有为座舱编造读数。可看到的舷窗玻璃不透景。
- 横向眼位按座椅间距示意。手柄、织物、开关、内扣与支点没有逐件测绘，也没有具体乘员的视线、佩戴头盔后的视场或着陆冲击模型。画面不能作为人机工效或安全净距结论。

[返回舱测试](../scripts/test-soyuz-cabin.mjs)读取当前模型并对照导出的 GLB。用三角面的实际相交和共用顶点查找脱离组件的零件。核对两个净开口直径至少 220 mm 的几何通道，测试时单独排除窗玻璃。对三席、五处目标和三种画幅共发射 45 条中央射线，检查首个交点、舷窗左右、仪表板高度及目镜位置。另在模型坐标中检查眼位周围的空球，按两套伞包的保守包络排查舱内硬件。以上数值是本站模型回归条件。

## 和平号第 21、22 批乘组交接

[NASA TP-1998-208920 第 49–50 页](https://ntrs.nasa.gov/api/citations/19990019365/downloads/19990019365.pdf#page=57)给出按天划分的四张连续构型图。模型选择进步 M-32 两次停靠之间的三个时段，默认同时展示两艘联盟 TM。没有展示自由飞行中的飞船或连续交会动作。

| 站上时段 | 构型键 | 前端 −X | 后端 +X | 事件 |
| --- | --- | --- | --- | --- |
| 1996 年 8 月 18 日离站后至 19 日对接前 | `tm23` | 空 | TM-23 | 进步 M-32 已转入等待轨道。 |
| 8 月 19 日对接后至 9 月 2 日离站前 | `handover` | TM-24 | TM-23 | TM-24 带三人上站，六人交接。 |
| 9 月 2 日离站后至 3 日重接前 | `tm24` | TM-24 | 空 | TM-23 带三人返回。次日进步 M-32 在后端接上，此后状态未建模。 |

[ESA 的 Cassiopée 任务简介](https://www.esa.int/missions/about-us/directorates/human-and-robotic-exploration/cassiopee)列明法国航天员 Claudie André-Deshays 与科尔尊、卡列里同乘 TM-24，站上还有奥努夫里延科、乌萨切夫与香农·露西德。[ESA Bulletin 116 乘员表第 24 项](https://www.esa.int/esapub/bulletin/bullet116/chapter2_bul116.pdf#page=5)可核对这位法国航天员搭 TM-23 返回的记录。露西德留站至 9 月的 STS-79。

### 尺度和坐标

[NASA TM-107502 图 2](https://ntrs.nasa.gov/api/citations/19970025215/downloads/19970025215.pdf#page=9)的站体系记作 M。模型取右手坐标 **(−Xᴹ, Zᴹ, Yᴹ)**。量子二号在站体 +Y，光谱号在 −Y，自然号在 +Z，晶体号和橙色对接舱在 −Z。显示系的 +X 指向 TM-24，+Y 指向自然号，+Z 指向量子二号。用前端球形节点为模型原点，每米 0.171 展示单位。检查装配坐标时先清除展示居中的平移，再把变换后的网格顶点除以该比例。

- 在站体系，前端平面取 Xᴹ = −1.45 m，核心舱尾面 Xᴹ = 11.68 m，量子一号尾面 Xᴹ = 17.48 m。1.45 m 节点半径是采用的装配约定。轴向用 13.13 + 5.80 + 2 × 6.98 = 32.89 m 约束两艘联盟的尾环间距。侧向外伸件也可能投影到主轴两端之外，所以这个数不等于三维包围盒长度。
- [NASA RP-1357 第 53 页](https://ntrs.nasa.gov/api/citations/19950016829/downloads/19950016829.pdf#page=68)给出联盟 TM 长 6.98 m、最大直径 2.72 m、翼展 10.6 m。[推进系统对照图](https://kosmonavtika.com/vaisseaux/soyouz/tech/kdu/kdu.html)用于区分 TM 的 14 台 DPO-B、12 台 DPO-M 和后来的 MS 推进布局。两个 TM 保留同型外形，主动对接面贴合、无外伸探杆。未模拟翼轴滚转、近距天线收折、开闭舱门或各批号设备差异。
- [核心舱与太阳翼原表](https://ntrs.nasa.gov/api/citations/19950016829/downloads/19950016829.pdf#page=119)列长 13.13 m、最大直径 4.15 m。两翼展长 29.73 m。附加翼把面积从 76 m² 增至 98 m²。外壳按两段直径和中间锥段建模。[NASA SP-4225 第 166 页](https://www.nasa.gov/wp-content/uploads/2023/04/sp-4225.pdf#page=178)列明舱内单车、跑步机、进餐台和带舷窗的个人空间。模型只表达这些设施和舱内可容纳的布局，未标定实际安装点。
- [RP-1357 第 162–166 页](https://ntrs.nasa.gov/api/citations/19950016829/downloads/19950016829.pdf#page=177)列量子一号 5.8 × 4.15 m，量子二号、晶体号均为 13.73 × 4.35 m。量子二号采用 24 m 翼展和 1 m 气闸舱门。SP-4225 分别列量子一号长 6.3 m 和量子二号翼展 27.4 m。两套出版物的测量端点不能相互折算。核心舱的两台主发动机在量子一号到站后被挡住，模型保留其位置。
- 光谱号的[原始说明与图 4](https://ntrs.nasa.gov/api/citations/19990019365/downloads/19990019365.pdf#page=22)列密封段 8.8 m、外段 5.6 m。内外各一对翼，外对呈 V 形，四片总面积 132 m²。1997 年碰撞前均完整。[自然号参数与图 11](https://ntrs.nasa.gov/api/citations/19990019365/downloads/19990019365.pdf#page=50)给出约 12 m × 4.35 m。参考 [STS-79 近照](https://www.nasa.gov/wp-content/uploads/static/history/SP-4225/mir/photo/mir-photo-1.htm)表现 Travers 的网面、桁架与馈源。曲率和表面采样密度为近似。
- [STS-74 对接舱图 9](https://ntrs.nasa.gov/api/citations/19990019365/downloads/19990019365.pdf#page=38)与 SP-4225 第 172 页给出两端对接装置之间 4.7 m、直径 2.2 m。晶体号远端另有侧向 APAS-89。对接舱向外的一端保留导向瓣，模型以对接环端面量长，不含凸出的瓣尖。

### 把翼面和桁架还原至 1996 年 8 月

1. [1991 年 7 月出舱记录](https://ntrs.nasa.gov/api/citations/19980004606/downloads/19980004606.pdf#page=95)说明 Sofora 向前倾 11°。在 RP-1357 的 14.5 m 桁架顶端保留 VDU。1993 年安装的 [Rapana](https://ntrs.nasa.gov/api/citations/19980004606/downloads/19980004606.pdf#page=107)长 5 m，位于同侧。
2. 1995 年 5 月，晶体号一片太阳翼移至量子一号，另一片收起 28 段中的 13 段以留出净空。采用[出舱记录 EVA 128](https://ntrs.nasa.gov/api/citations/19980004606/downloads/19980004606.pdf#page=120)和[局部展开照片](https://www.nasa.gov/wp-content/uploads/static/history/SP-4225/sts79/photo/sts-79-photo-8.htm)，避免把早期对称构型或示意图中省略的部分当作交接时的真实状态。
3. 1996 年 5 月 25 日，[美俄合作太阳翼展开](https://ntrs.nasa.gov/api/citations/19980004606/downloads/19980004606.pdf#page=130)。只有第一批电缆接通。对接舱两侧原有两个翼箱，一侧保留空支架，另一套俄制翼仍收存。
4. [1996 年 6 月 13 日与 12 月 2 日两次出舱](https://ntrs.nasa.gov/api/citations/19980004606/downloads/19980004606.pdf#page=131)之间，5.9 m 的 Strombus 已安装在量子一号另一侧，Rapana 还没有移到它的顶端。自然号的 Travers 也在 6 月 13 日手动展开。TP-1998-208920 在此处使用 Rapana 通称，桁架区分采用出舱记录原文。

### 接线标识与回归

[NASA TM-107502 第 2 页及图 3、4](https://ntrs.nasa.gov/api/citations/19970025215/downloads/19970025215.pdf#page=4)列出美俄合作翼正面的电池排布及支路编号。从根部向外，42 个翼段依次按 3、4、4、4、4、4、4、3、3、3、3、3 个分入 GS 1 至 GS 12。每段含两块 1,288 × 428 mm 的光伏模块，每块含 16 × 5 个串联电池，端列略窄。模型使相邻翼段折角为 14°，正负各取 7°，有效投影长约 17.84 m，加首尾边框凑足公布的 18 m 展长。供应方公布的是平均折角，端部留量、连接片和电池间隙为显示约定。

交接期间已接入 GS 1、2、9 至 12，即 19 段、38 块光伏模块。模型背面橙色标记表达接线状态，不是实物涂层。剩下的 46 块模块在 12 月才接入。这些数量只能描述接线，实际功率还需知道入射光、阴影、电池温度和电气工作点。

`node scripts/test-crew-soviet.mjs` 逐点核对 14 个部件组与导出的 GLB。脚本从网格读取对接面、翼展、开口、桁架斜长、折角、单元和旁路二极管数量，逐段复核两批接线标识。分别切换三次交接状态，确认没有改变对接矩阵，也不会让此前被用户隐藏的内部组重新出现。
