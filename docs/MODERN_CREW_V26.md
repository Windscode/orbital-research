# 载人飞行器 · 现代型号复核

与[阿波罗和航天飞机复核](./CREW_MODELS_V26.md)共用独立的逐点测量工具。执行 `node scripts/test-crew-models.mjs` 会同时复测本页对象和各自导出的 GLB。几何按米建模，乘以各自展示比例写入 GLB。选定具体任务是为了确定装载和飞行状态，不对应某秒的整船姿态。推力轴、仪表、支架、导线和内部盒体除另有图纸说明外，均为功能示意。

## Orion · Integrity 号

以 2026 年[阿耳忒弥斯 2 号载人任务](https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/)为对象。逃逸塔与发射整流罩已分离，四翼全部展开。乘员舱保留四人乘坐时的座椅和脚踏，舱门关闭。轴向 +Y 指向顶舱门，+Z 指向侧舱门，−X 指向四扇前窗。每米 0.44 展示单位。

### 量取尺寸

| 量取对象 | 参考值 | 模型处理 |
| --- | --- | --- |
| 两舱组合 | 7.90 m | 主机喷口到顶部舱盖观察窗边框 |
| 乘员舱 | 3.35 m 高，5 m 直径 | 热盾中心定为轴向零点，包含前舱盖 |
| 服务舱 | 4.79 m 高 | 含转接段。两舱单项之和比总高多 0.24 m，转接段上沿在热盾中心以上 0.24 m 是配准假设 |
| 欧洲服务舱主体 | 4.5 m 直径，2.7 m 长 | 取外层底环最大外径，主体不含轨道机动发动机伸出部分 |
| 太阳翼 | 相对端 18.9 m | 按每翼三段、每段约 2 m × 2 m 和双轴翼根绘制，沿每一对相对翼的轴线测量 |

组合、乘员舱和服务舱尺寸来自 [NASA 2026 年数据表](https://www.nasa.gov/wp-content/uploads/2026/01/orion-by-the-numbers-2026b.pdf)。欧洲服务舱取[研制报告 PDF 第 2–3 页](https://ntrs.nasa.gov/api/citations/20170009574/downloads/20170009574.pdf#page=2)的名义数据。太阳翼放在同一平面，方位从科学报告俯视图估读为相对侧舱门 ±30° 和 ±150°，模型在 X、Z 轴的投影跨度分别约 11.19 和 17.37 m。实际太阳翼可倾转和跟踪，投影不能直接当成翼展。

### 装载、外形与证据

- [NASA 任务手册 PDF 第 84–103 页](https://www.nasa.gov/wp-content/uploads/2026/01/a2-reference-guide-012825.pdf#page=84)列明七件焊接承压结构、约 1,300 片背壳防热瓦、186 块 Avcoat、11 具回收系统降落伞和三块显示器。隔热片数按报告保留，网格与热盾各圈分块由代码生成，图案不代表制造分缝。四座按图中侧舱门视向，指令长与驾驶员在左，另两席在右。顶部保留对接舱盖和前舱盖，未装入后续对接任务的伸出捕获机构。
- [初步月球科学报告图 3.4、3.5](https://assets.science.nasa.gov/content/dam/science/missions/artemis/artemis-ii-prelimsci-report-/Artemis%20II_Preliminary%20Science%20Report.pdf#page=21)标出四扇前窗、两扇舱门观察窗和机外相机。翼端相机按图编号。报告第 22 页说明月球飞越成像用到 3 号翼端相机和 2 号舱内相机。本模型选取机外设备，未按当时视轴或曝光姿态驱动。
- [ESA 任务说明](https://www.esa.int/Science_Exploration/Human_and_Robotic_Exploration/European_Service_Module_engines_powering_Artemis_II)与[首飞推进系统实绩](https://ntrs.nasa.gov/api/citations/20240003648/downloads/382_BELAIR_ARTEMIS_I_ENGINE_PERFORMANCE_FINAL.pdf#page=1)共同约束尾部一台主机、八台辅助发动机及六组共二十四台姿控推力器。乘员舱另有十二台返回推力器，按[早期控制图](https://ntrs.nasa.gov/api/citations/20100016332/downloads/20100016332.pdf#page=5)表达双套系统和三轴分工，安装角不能当作本次任务实测值。
- [欧洲服务舱结构综述](https://ntrs.nasa.gov/api/citations/20190025235/downloads/20190025235.pdf#page=2)和[热质传递分析图](https://ntrs.nasa.gov/api/citations/20205004791/downloads/ESM_HMT_Presentation_Final.pdf#page=3)提供双 X 形隔板、六纵梁、八散热器、中央氦瓶与外围气水供应关系。四只推进剂箱用半径 0.65 m 的球端圆柱近似，直筒长度按 2,100 L 名义容积反算，实际制造半径未据此认定。中央氦瓶按资料取约 0.41 m 半径。测试检查 14 只容器与相邻构件之间的分离。
## Crew Dragon · Grace 号

选用 [NASA Crew-13 任务](https://www.nasa.gov/missions/station/commercial-crew/what-you-need-to-know-about-nasas-spacex-crew-13-mission/)的进站构型。该乘员舱在 2025 年已执行 Axiom Mission 4。参考 [2026 年 10 月 1 日的入站报道](https://www.nasa.gov/blogs/spacestation/2026/10/01/dragon-docks-bringing-spacex-crew-13-to-station/)和[空间站照片 ISS075-E-0157532](https://images.nasa.gov/details/iss075e0157532)，鼻锥开启，前方对接机构可见。+Y 指向对接端，+Z 指向侧舱门，−Z 是货舱太阳电池侧。每米 0.79 展示单位。

### 校准和动态包络

- [SpaceX](https://www.spacex.com/vehicles/dragon/)列出 8.1 m 高、4 m 直径。使用 [NASA 商业载人计划资料包第 20–21 页](https://www.nasa.gov/wp-content/uploads/2015/10/commercial_crew_press_kit_2.pdf#page=20)的正视图估读轴向站位。按页面高 2,640 像素渲染，鼻尖、鼻锥接缝、舱间接缝和货舱底分别在距页顶约 59、130、405、678 像素处。以舱间接缝为零，闭合时鼻尖 +4.53 m、货舱底 −3.57 m。横向单独以舱体最大直径 4 m 配准。尾翼外缘间约 5.06 m 是图面估读。
- 鼻锥折向 −Z 的约 105° 开度来自照片近似。展开后模型轴向包络约 9.28 m。`setDragonNose(root, fraction)` 在展示坐标中将同一关节绕 X 轴从 0 转至 −105°，0 闭合、1 展开。超出范围的有限值按端点处理，非有限值或没有关节时返回 `false`。该演示不含实机锁止、铰链复合轨迹和时序。
- 关闭与打开时的高度均由全部网格顶点量取。以 0.5° 为间隔，测试把前端对接、机动和航电设备中高于 3.575 m 的顶点转换至鼻锥局部坐标。相对盖口的轴向高度 h 非负时，按半径 r 小于或大于等于 0.884 m 分区，分别检查 r + h 小于 0.970 m 和 1.020 m。此抽样检验针对内衬与加强环，不含铰臂或连续三角面碰撞计算。

### 接口和内部设备

- 对接几何采用 [IDSS 接口定义 E 版，图 3.1.1.1-2、3.2.1-1、3.2.2.1-1 至 -5](https://internationaldockingstandard.com/download/IDSS_IDD_Revision_E.pdf#page=21)。核对 800 mm 最小通径、三片高 200 mm 且间隔 120° 的导向瓣、45° 工作面与十二处锁钩工位。模型将软捕获环面放在硬连接面前 128 mm 作为示意。引用该修订版的接口约束，不推断 Grace 号的具体认证版本和内部驱动构造。
- [NASA 的前舱壁说明](https://www.nasa.gov/blogs/commercialcrew/2022/07/21/nasa-spacex-provide-crew-5-hardware-operations-status/)明确鼻锥下有 4 台 Draco，侧面另有 12 台。另按[逃逸试验资料](https://www.nasa.gov/image-article/crew-dragons-superdraco-engines-fire/)布置四对 SuperDraco。喷口角度和整流罩曲率由公开照片估计。
- [乘员舱操纵台照片，第 3 页](https://www.nasa.gov/wp-content/uploads/2015/05/november_lagniappe_v3.pdf#page=3)用于确认三块触控屏。四把座椅、两具减速伞和四具主伞按任务人数与厂商数量布置。伞包外形、座椅连接、鼻锥内传感器和货舱内侧框架是功能示意。

## CST-100 Starliner · Calypso 号

参考[波音 CFT 飞行日志](https://www.boeing.com/space/starliner/crew-flight-test)，选择 2024 年 6 月 6 日两位乘员进站时的构型。9 月[无人返回地面](https://www.nasa.gov/blogs/spacestation/2024/09/07/starliner-lands-in-new-mexico/)是本次试飞的另一个阶段。+Y 指向对接端，+Z 指向舱门，−Z 一侧收纳再入盖。每米 1.19 展示单位。

- [波音任务手册，第 6–7 页](https://www.boeing.com/content/dam/microsites/static/space/starliner/launch/documents/Starliner_Notebook.pdf#page=6)给出两舱合计 16.5 ft，约 5 m。图中没有明确总高端点，模型按尾端逃逸喷口 −2.260 m 到对接导向瓣顶部 +2.740 m 校准，零点在舱间。15 ft 直径在波音手册中取 4.6 m，在 [NASA 乘员舱说明](https://www.nasa.gov/blogs/commercialcrew/2024/06/01/nasas-boeing-crew-flight-test-hatch-closed-whats-inside-starliner-2/)中取 4.56 m。取后者量取乘员舱外壳。推进设备与环带伸出侧壁，X 和 Z 方向整体宽度约 4.87 m。
- [吊装照片 0064](https://images.nasa.gov/details/KSC-20240416-PH-KLS02_0064)、[舷窗和隔热层近照 0051](https://images.nasa.gov/details/KSC-20240416-PH-KLS02_0051)、[进站照片 ISS071-E-170983](https://images.nasa.gov/details/iss071e170983)及[驻留照片 ISS071-E-193498](https://images.nasa.gov/details/iss071e193498)分别核对舱间脐带、舷窗、再入盖和外部推进组件。半球形上升罩已抛离，圆形再入盖折在一侧。NASA [返回时序表](https://www.nasa.gov/wp-content/uploads/2024/09/nasas-boeing-cft-undocking-and-return-timeline-sept-6.pdf)单列其关闭步骤。对接接口沿用上节 IDSS 参考几何，测试检查开启的盖体与对接通道间隙。
- [制造商规格](https://www.boeing.com/space/starliner)标出 12 台乘员舱 RCS、28 台服务舱 RCS、20 台 OMAC 和 4 台逃逸发动机。[NASA 试飞调查报告第 25、94 页](https://www.nasa.gov/wp-content/uploads/2026/02/nasa-report-with-redactions-021926.pdf#page=25)确认每组外罩七台 RCS、两路歧管，四组合计八台朝后。报告图 3 已遮盖，喷口形状、轴向和空间位置仅按可见轮廓估计。[OFT-2 期间的独立报道](https://spaceflightnow.com/2022/05/19/boeings-starliner-crew-capsule-takes-off-on-long-awaited-test-flight/)描述每组有三台朝后的 OMAC。其余八台按对称假设分到四组前端。每台逃逸发动机中心线离轴约 1.87 m，太阳电池扇区挖出相应让位口。测试用半径 235 mm 的圆头包络逐三角面检查开口附近的服务舱和电池板。不能用此外形计算实际推力矢量或解释试飞故障。
- [马里兰大学课件，第 45 页](https://spacecraft.ssl.umd.edu/academics/697S23/697S23L06.habitability_1ax.pdf#page=45)给出双屏控制台布局。座椅、约束带、手控器和载荷包均为功能示意。[NASA 着陆记录](https://www.nasa.gov/blogs/boeing-crew-flight-test/2024/09/07/starliner-spacecraft-airbags-inflate-for-landing/)确认六个气囊和三具主伞。进站构型保留前后热盾与未展开的回收设备。
