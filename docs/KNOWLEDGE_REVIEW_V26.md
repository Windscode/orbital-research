# 知识笔记科学审校记录 · v26

2026-12-26（UTC）　[笔记正文](../research/learning.json) · [离线复算](../scripts/test-knowledge-analysis.mjs)

本轮逐篇检查 71 篇笔记、413 段正文。摘要改写为可检验的工程问题，小标题标出物理量、方法或观测事件。沿用原有 ID、先修关系和关联关系。下文按数据文件的顺序列出每篇的核对结果、证据边界和引文。检索反引号里的 ID 可直接定位。

## 怎样复查

1. 按条目列出的原文核对版本、表号、时标、单位和限定条件。扫描件优先按印刷页码查找。公开资料能支持具体构型或历史事件时才归于该型号。另设的工作点、扰动和理想边界均按教学条件解读。
2. 在仓库根目录运行 `node scripts/test-knowledge-analysis.mjs`。该脚本离线核对引文归属、重复段落、章节对应和若干计算，并直接读取 MRO、GOES、旅行者、TESS、EIT、卡西尼、Gaia、LRO、LAGEOS 等数据。个别条目只检查关键字段或史料标记。脚本通过不等于复现了任务处理软件，也不能代替复核原文。
3. 另可运行 `node scripts/test-engineering-figures.mjs`、`node scripts/test-lesson-figures.mjs` 和 `node scripts/test-lro-pass.mjs`，对照图解的求解与数值范围。FITS、GeoTIFF、CRD 原件分别另见 `test-tess-photometry`、`test-soho-recovery`、`test-landsat-windows`、`test-laser-ranging` 等同目录脚本。

## 引文访问和来源取舍

原稿有 241 处引文、209 个不同地址。核查时逐一尝试打开，另用 HTTP GET 读取前 8 KiB，记录返回码、类型和可辨认的标题。对首次读取异常的 21 项去掉范围请求再试。修订后为 271 处引文、233 个不同地址。保留 196 个原地址，加入 37 个新地址。新地址也逐项试读。

本次直接访问中，106 个地址返回 HTTP 200，110 个返回 206，13 个返回 403，2 个返回 503，2 个未收到有效响应。206 仅表示返回了请求的部分内容。200 也可能只取得需要脚本加载的入口。以下名单将网络结果与实际读到的证据分开记录，访问限制不据以判定原始出版物失效。

- 八个旧地址复查仍为 404。OpenMDAO 四项改用 3.46.0 版文档，MIT 2.160 第五讲和 ESA 地面运行资料改用官方入口，NASA 硬件在环栏目改为猎户座试验报告，TRN 附件改用 NTRS 记录。PANGU 主页返回 500，改引 ESA 对该软件的技术介绍。另有四项调整版本，两项 Basilisk、FMI 3.0.2 和 CCSDS 502.0-B-3 勘误版。
- 直接请求被拒时，MathWorks、OpenCV、Khronos、USGS、JPL 的页面另由公开网页核查。Wiley 的两篇论文用于地磁和大气模型背景。Gao 的 M67 论文按出版方页面对照，Celik 等的 DOI 仅保留为补充出处，网格计算用 NASA 表值。
- 503 中，Sentinel‑6A 原文另从公开出版页面核到表 9。CNES 返回维护页，未用其接口推导旧版 MSIS 输入。Ansys 课件请求超时，热辐射公式另查 MIT、Howell 和 COMSOL。NRL 目录连接未完成，EIT 数值按保存的五份 FITS 复核。
- 有些入口只能支持有限结论。LLIS 799 仅能核对索引。RSS 指南直接请求的结果因客户端而异，表值与单位按本站保存的原表和 PDS 标签核实。CRD、LRO 及地空转写的判据同样尽量落到文件字段或页码。鹊桥二号两篇论文只采用公开摘要能支持的结论。
- 版本号按本次打开的页面或文件记录。开发版、滚动文档、历史报告和当前任务通知的适用时间不同。脚本不在线探测出版社，后续若文件换版需重新核对相关字段。

## 数学、数值计算与时标

### 01　向量空间、矩阵分解与条件数　`[vectors-matrices]`

用 1° 投影几何独立复算 114.59 m 偏差。卡方临界值 5.991 限于两个可辨识参数、已知协方差和相应高斯线性假设。

- [MIT OCW · Singular Value Decomposition](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/pages/positive-definite-matrices-and-applications/singular-value-decomposition/)
- [NumPy 2.5 · numpy.linalg.svd 的返回顺序与矩阵形状](https://numpy.org/doc/stable/reference/generated/numpy.linalg.svd.html)
- [NIST · 卡方分布临界值](https://www.itl.nist.gov/div898/handbook/eda/section3/eda3674.htm)

### 02　状态方程、刚性与时间尺度　`[differential-equations]`

区分状态与最小实现。给定 1 ms 一阶执行器，显式欧拉法要求 0 < h < 2 ms 才能衰减，等号对应等幅振荡。

- [MIT OCW · Differential Equations and exp(At)](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/pages/least-squares-determinants-and-eigenvalues/differential-equations-and-exp-at/)
- [MIT 18.330 · Introduction to Numerical Analysis](https://math.mit.edu/icg/resources/notes330.pdf)
- [SciPy 1.18 · solve_ivp，刚性方程与显式、隐式求解器的选择](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html)

### 03　随机变量、协方差与过程噪声　`[probability-processes]`

复算 60 s 的角误差 0.887622° 和十步合并方差 1.812692469×10⁻⁵。分清连续白噪声、单边谱与区间平均。

- [ETH Zürich ASL · Kalibr IMU Noise Model：δ 相关定义、离散缩放、白噪声与偏置随机游走](https://github.com/ethz-asl/kalibr/wiki/IMU-Noise-Model)
- [MIT 16.322 · Lecture 13：连续白噪声、整形滤波与联合高斯](https://ocw.mit.edu/courses/16-322-stochastic-estimation-and-control-fall-2004/5f2bd43a1b7e20c0135a1974c8ece85d_lecture13.pdf)
- [MIT 16.322 · Lecture 23：协方差传播与平稳整形滤波器初值](https://ocw.mit.edu/courses/16-322-stochastic-estimation-and-control-fall-2004/48d542a8047bccf2243cf32a393f8143_lecture23.pdf)

### 04　数值积分、事件定位与收敛　`[numerical-integration]`

按 SciPy 1.18 solve_ivp 的逐步符号检测解释漏根。g(t) 在 0.4 s 与 0.6 s 各有一个根，增密 t_eval 无法强制缩步。

- [SciPy 1.18 · solve_ivp 的 events、max_step、t_eval 与误差控制](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html)
- [MIT 18.330 · Introduction to Numerical Analysis](https://math.mit.edu/icg/resources/notes330.pdf)

### 05　约束优化、变量尺度与梯度校验　`[numerical-optimization]`

按 OpenMDAO 的总导数定义构造恒流加热例。固定热阻和线性电阻系数，校验 25 K、62.5 K/A 及局部可解条件。

- [OpenMDAO 3.46.0 · Scaling Variables](https://openmdao.github.io/OpenMDAO/3.46.0/theory_manual/scaling.html)
- [OpenMDAO 3.46.0 · How Total Derivatives are Computed](https://openmdao.github.io/OpenMDAO/3.46.0/theory_manual/total_derivs_theory.html)
- [OpenMDAO 3.46.0 · Checking Total Derivatives，未缩放导数和有限差分](https://openmdao.github.io/OpenMDAO/3.46.0/features/core_features/working_with_derivatives/check_total_derivatives.html)

### 06　参考坐标系、时间尺度与状态变换　`[frames-and-time]`

核对 NAIF 位置与六维状态变换的差异。半径 6378137 m 乘角速度得 465.1010849 m/s，SOFA 算法仍须输入对应历元的 EOP。

- [NAIF SPICE · Reference Frames](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/frames.html)
- [IAU SOFA · Tools for Earth Attitude，ANSI C cookbook](https://www.iausofa.org/s/sofa_pn_c.pdf)
- [IAU SOFA · Time Scale and Calendar Tools，ANSI C cookbook](https://www.iausofa.org/s/sofa_ts_c.pdf)

## 轨道与任务设计

### 07　两体轨道与开普勒传播　`[orbit-propagation]`

按教学常数复算近地点 400 km、远地点 400 或 2000 km 的速度与周期。开普勒方程此处限椭圆，回推目标为初始历元。

- [NAIF SPICE · Conic Elements to State](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/conics_c.html)
- [MIT 16.346 · The Two Body Problem](https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/6bf51b7353a4a3b2ec4c4819091e57c2_lec_01.pdf)

### 08　轨道摄动与力模型选择　`[perturbed-orbits]`

区分总球谐场与扣除零阶后的增量。JPL 月球引力参数配 NASA 平均距离仅作同线量级估算，计算两端直接引力与差值。

- [Tudat 1.1.0.dev0 · 加速度模型及参数](https://docs.tudat.space/en/latest/user-guide/state-propagation/propagation-setup/translational/available-acceleration-models.html)
- [Tudat 1.0.0 · 第三体相对加速度](https://docs.tudat.space/en/latest/user-guide/state-propagation/propagation-setup/translational/third-body-acceleration.html)
- [JPL Solar System Dynamics · 月球的标准引力参数](https://ssd.jpl.nasa.gov/astro_par.html)
- [NASA Science · 平均地月距离](https://science.nasa.gov/moon/facts/)

### 09　轨道确定：测量权重、测距偏置与残差　`[orbit-determination]`

核对 Orekit 13.1.3 残差符号与基础权重，复查五行最小二乘。Sentinel‑6A 论文 §5.5、图 9 与表 9 区分检核残差、径向均值和高度精度。

- [NASA · Basics of Space Flight: Navigation](https://science.nasa.gov/learn/basics-of-space-flight/chapter13-1/)
- [Tudat 1.1.0.dev0 · 执行参数估计](https://docs.tudat.space/en/latest/user-guide/state-estimation/estimation-settings.html)
- [Gilbert Strang / MIT · Multivariate Gaussian and Weighted Least Squares, §12.3](https://math.mit.edu/~gs/linearalgebra/ila5/linearalgebra5_12-3.pdf)
- [Orekit 13.1.3 · AbstractBatchLSModel.java, lines 394–399 / 423–428](https://github.com/CS-SI/Orekit/blob/13.1.3/src/main/java/org/orekit/estimation/leastsquares/AbstractBatchLSModel.java)
- [Montenbruck 等 · Sentinel‑6A 星载 GPS/Galileo 定轨与地面激光检核（表 9）](https://link.springer.com/article/10.1007/s00190-021-01563-z#Tab9)（直接请求 503）

### 10　轨道转移与 Lambert 边值问题　`[interplanetary-transfers]`

以 JPL 教案的日心圆轨道半径复算 258.3 d，NASA InSight 日期相隔 205 d。区别日期差与精确飞行时长，说明 Lambert 方向与分支约定。

- [MIT 16.346 · Optimum Orbital Transfer](https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/7d1da2ed4c4b8b541f4751bece4dd9ec_lec_07.pdf)
- [MIT 16.346 · Lambert’s Theorem](https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/325aba5c735d9f622fb7116985b5ab19_lec_09.pdf)
- [NASA JPL Education · 地火发射窗口与霍曼转移](https://www.jpl.nasa.gov/edu/resources/lesson-plan/lets-go-to-mars-calculating-launch-windows/)（直接请求 403）
- [NASA Science · InSight 发射和着陆记录](https://science.nasa.gov/mission/insight/)

### 11　Hill 坐标系与相对轨道动力学　`[relative-motion]`

补齐 400 km 算例的地球常数与旋转项。保留图解中 22.25 m 位置差，修正从零间距放大十倍的无效试验。

- [MIT 16.346 · Clohessy–Wiltshire Relative Motion](https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/e4f0632a9f1c98f7e9b25492e1a30eb1_lec_26.pdf)
- [MIT 16.346 · The State Transition Matrix](https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/a88bf1b4e2238cd921b395993a22bb28_lec_19.pdf)
- [NASA NAIF · sxform：含速度的六维状态变换](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/sxform_c.html)

### 12　圆型限制性三体与平动点轨道　`[cr3bp-libration]`

按 JPL Periodic Orbits API 文档 1.0 地月 L₁ 北支首行实算 13.84457 d 和 1.43232 km/s。固定引用示例行，避免把在线查询顺序当作标识。

- [MIT 16.346 · The Restricted Problem of Three Bodies](https://ocw.mit.edu/courses/16-346-astrodynamics-fall-2008/f164cb9365094045a220083963757725_lec_25.pdf)
- [NASA JPL · Three-Body Periodic Orbits API](https://ssd-api.jpl.nasa.gov/doc/periodic_orbits.html)
- [NASA Science · What are Lagrange Points?](https://science.nasa.gov/solar-system/resources/faq/what-are-lagrange-points/)

### 13　任务阶段、资源约束与运行计划　`[mission-architecture]`

NASA 2026 年 6 月报道给出 321 天休眠和约 8 小时 52 分单程传播。相同距离下的往返估算不含地面处理，另列假想成像缓存约束。

- [NASA · Basics of Space Flight: Trajectories](https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/)
- [JPL · Horizons System Manual](https://ssd.jpl.nasa.gov/horizons/manual.html)
- [NASA Science · 新视野号 2026 年唤醒确认与单程光行时](https://science.nasa.gov/missions/new-horizons/nasas-new-horizons-spacecraft-wakes-from-hibernation-in-good-health/)

## 刚体、控制与导航

### 14　六自由度刚体与变质量动力学　`[six-dof]`

对读 RocketPy 1.14.0 的 v1 方程与 NASA Apollo 11 报告表 A-I。逐格复查扫描件的两舱质量、轴向质心与 Iyy，组合质心 961.64 in。

- [RocketPy 1.14.0 · 自 1.0 起采用的六自由度运动方程](https://docs.rocketpy.org/en/latest/technical/equations_of_motion_v1.html)
- [NASA NTRS · 受控卫星运动方程的数值解研究](https://ntrs.nasa.gov/api/citations/19730024029/downloads/19730024029.pdf)
- [NASA · Apollo 11 Mission Report，表 A-I，A-11 页](https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf)

### 15　旋转矩阵、四元数与姿态运动学　`[attitude-kinematics]`

按 Hamilton、机体到惯性映射复算 120° 最小转角和显式欧拉一步的 13.707948° 相位差。补写零角速度增量，避免公式在零处分母为零。

- [JPL NAIF · Rotation Required Reading：Quaternion arithmetic、Quaternion multiplication](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/rotation.html)
- [Sommer 等 · Why and How to Avoid the Flipped Quaternion Multiplication（2018，v2，约定及转换）](https://arxiv.org/abs/1801.07478v2)
- [NASA Markley · Attitude Error Representations for Kalman Filtering（全局姿态与局部误差）](https://ntrs.nasa.gov/api/citations/20020060647/downloads/20020060647.pdf)

### 16　姿态控制、执行器约束与动量管理　`[attitude-control]`

复算三段运动、动量耗尽及磁力矩符号。按 Basilisk 2.13.0 核对 maxMomentum 与 useMaxTorque，NASA GNC 页面最后更新日为 2026-05-18。

- [NASA Small Spacecraft SoA · 5.2.2 飞轮与 5.2.3 磁力矩器（页面更新 2026-05-18）](https://www.nasa.gov/smallsat-institute/sst-soa/guidance-navigation-and-control/)
- [Basilisk 2.13.0 · scenarioAttitudeFeedbackRW 的 maxMomentum 与 useMaxTorque](https://avslab.github.io/basilisk/examples/scenarioAttitudeFeedbackRW.html)
- [Basilisk · Reaction Wheel State Effector 技术说明：Balanced Wheels 与动量守恒](https://hanspeterschaub.info/basilisk/_downloads/17eeb82a3f1a8e0b8617c8b8284303ed/Basilisk-REACTIONWHEELSTATEEFFECTOR-20170816.pdf)

### 17　卡尔曼滤波与估计一致性　`[state-estimation]`

复查连续白加速度与区间恒定加速度的离散差异、十秒纯预测和逐时刻检验的独立性。MIT 第五讲改用官方课程资源页。

- [MIT OCW 2.160 · Lecture 5，卡尔曼滤波课程资料页](https://ocw.mit.edu/courses/2-160-identification-estimation-and-learning-spring-2006/resources/lecture_5/)
- [NASA Markley · Attitude Error Representations for Kalman Filtering](https://ntrs.nasa.gov/api/citations/20020060647/downloads/20020060647.pdf)
- [JPL IPN PR 42-233 · Square-Root Formulas for Kalman Filter, Information Filter, and RTS Smoother](https://ipnpr.jpl.nasa.gov/progress_report/42-233/42-233A-orig.pdf)
- [NASA TM-20220007267 · Reconstruction of the Apollo 11 Moon Landing Final Descent Trajectory，§4 与附录 A](https://ntrs.nasa.gov/api/citations/20220007267/downloads/NASA-TM-20220007267.pdf)
- [Särkkä & Solin · Applied Stochastic Differential Equations，§6.2 / 例 6.3（作者原书）](https://users.aalto.fi/~asolin/sde-book/sde-book.pdf)
- [Chen et al. · Weak in the NEES?，§II 的独立试验与逐时刻一致性检验](https://arxiv.org/pdf/1807.08855)
- [NIST/SEMATECH · Chi-Square Distribution，定义、累计分布与分位数](https://www.itl.nist.gov/div898/handbook/eda/section3/eda3666.htm)

### 18　可观测性与参数可辨识性　`[observability]`

重建白化矩阵，复算窄视线条件数 8356.96。加入独立 0.1 m 偏置标定后 x、y 形式标准差约为 0.549 m 和 19.01 m。

- [MIT 16.30 · State-Space Systems and Linearization](https://ocw.mit.edu/courses/16-30-feedback-control-systems-fall-2010/1bfc976fcead1982d90c5057511e5ef7_MIT16_30F10_lec05.pdf)
- [MIT 16.30 · Estimators and Observability](https://ocw.mit.edu/courses/16-30-feedback-control-systems-fall-2010/f6de7a51bb043db1d6d3cc7c362b7393_MIT16_30F10_lec14.pdf)
- [Gilbert Strang / MIT · Multivariate Gaussian and Weighted Least Squares, §12.3](https://math.mit.edu/~gs/linearalgebra/ila5/linearalgebra5_12-3.pdf)

### 19　导航传感器与测量误差模型　`[sensors-navigation]`

核对 GFZ Level‑1 手册 §3.3.4 与 2019 ACT §1、§3 D.1–D.6 的移植日期、轴变换和角加速度置零约定。补充这一版产品处理链，避免外推到其他版本。

- [MathWorks Aerospace Blockset · Three-axis Accelerometer：Algorithms 与安装站位定义（页面 R2026b）](https://www.mathworks.com/help/aeroblks/threeaxisaccelerometer.html)（直接请求 403）
- [ETH Zürich ASL · Kalibr IMU Noise Model：采样、白噪声与偏置随机游走](https://github.com/ethz-asl/kalibr/wiki/IMU-Noise-Model)
- [NASA/JPL · Basics of Space Flight: Navigation](https://science.nasa.gov/learn/basics-of-space-flight/chapter13-1/)
- [GRACE-FO Science Data System · Level-1 数据产品手册，ACC 与 ACT（2019-09-11）](https://isdc-data.gfz.de/grace-fo/DOCUMENTS/Level-1/GRACE-FO_L1_Data_Product_User_Handbook_20190911.pdf#page=20)
- [GRACE-FO Science Data System · 2019 版加速度计校准产品，§1、§3–4](https://isdc-data.gfz.de/grace-fo/DOCUMENTS/Level-1/GRACE-FO_ACT_Product_Description_20190520.pdf#page=3)

## 气动、推进和结构

### 20　气动系数、参考量与数据库插值　`[aero-database]`

查 MER 论文图 3 和正文第 6 页。低马赫数段用 Viking 飞行资料拟合的底压修正，静态与动态数据分开。另以假设载荷复算换点符号。

- [NASA Glenn · Drag Equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/)
- [NASA Glenn · Drag Coefficient](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-coefficient/)
- [NASA NTRS · Static Aerodynamics of the Mars Exploration Rover Entry Capsule](https://ntrs.nasa.gov/api/citations/20050051579/downloads/20050051579.pdf)

### 21　CFD 验证与离散误差评估　`[cfd-verification]`

对照 NPARC 五位表值及 VERIFY 输出，保留 GCI 的舍入差与互为倒数的比值定义。Celik 等论文 DOI 受限时，数值以 NASA 教程为准。

- [NASA NPARC · Verification Assessment](https://www.grc.nasa.gov/www/wind/valid/tutorial/verassess.html)
- [NASA NPARC · Examining Spatial Grid Convergence](https://www.grc.nasa.gov/www/wind/valid/tutorial/spatconv.html)
- [NASA NPARC · Uncertainty and Error in CFD](https://www.grc.nasa.gov/www/wind/valid/tutorial/errors.html)
- [Celik et al. (2008) · Procedure for Estimation and Reporting of Uncertainty Due to Discretization in CFD Applications](https://doi.org/10.1115/1.2960953)（直接请求 403）

### 22　稀薄气体与 DSMC 方法　`[rarefied-flow]`

查 Lipscomb 等表 1–2，以 300 sccm 冷氙流复算第一只电离规 25.9/6.1 ≈ 4.25。区分实验设施、无放电气流与在轨羽流。用 MER 第 4、8 页核对长度基准和计算缺口。

- [Lipscomb 等 · 真空舱压力模拟与不确定度分析，H9 冷流试验表 1–2](https://ntrs.nasa.gov/api/citations/20230017820/downloads/Lipscomb_SciTech_2024.pdf?attachment=true)
- [NASA NTRS · MER 进入舱气动数据库，第 4 页的克努森数与第 8 页的过渡区](https://ntrs.nasa.gov/api/citations/20050051579/downloads/20050051579.pdf)

### 23　再入弹道、气动载荷与热流　`[entry-descent]`

据 Carroll 等 §III 和表 1 取 10⁻² kg/m³ 的两档速度。1.687 为固定系数立方律计算值，不能署为论文 CFD 结果。核查组分为摩尔分数、热壁上限 3000 K。

- [NASA NTRS · Stagnation Point Convective Heating Correlations for H₂/He Entry](https://ntrs.nasa.gov/api/citations/20220018610/downloads/AIAA_Aviation_2022_Paper-6.pdf)
- [NASA Ames · Aerothermodynamics Branch](https://www.nasa.gov/ames/entry-systems-and-technology-division/aerothermodynamics-branch/)
- [NASA NTRS · Mars Exploration Rover Entry Capsule Aerodynamics](https://ntrs.nasa.gov/api/citations/20050051579/downloads/20050051579.pdf)

### 24　火箭推力、比冲与质量流率　`[propulsion-models]`

按 Apollo 11 任务报告表 A-I 复核返地机动前后两行。相差 10173.0 lb，即约 4614.4 kg，不能据此确定瞬时流率。补充理想火箭方程的方向条件。

- [NASA Glenn · Specific Impulse](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/specific-impulse/)
- [NASA Glenn · Ideal Rocket Equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/)
- [NASA · Apollo 11 Mission Report，表 A-I，A-11 页](https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf)

### 25　化学平衡与火箭理论性能　`[chemical-equilibrium]`

核对 NASA CEA 3.3.4 文档示例 8 的液相初温、氧燃比和输出单位。换算质量分数只使用输入，不声称运行软件或获得实测性能。

- [NASA Glenn · Chemical Equilibrium with Applications](https://www.nasa.gov/glenn/research/chemical-equilibrium-with-applications/)
- [NASA CEARUN · Introduction and Thermochemical Problem Types](https://cearun.grc.nasa.gov/intro.html)
- [NASA CEA 3.3.4 · RP-1311 示例 8 的输入与输出代码](https://nasa.github.io/cea/examples/rocket/example8.html)

### 26　电推进性能与低推力任务约束　`[electric-propulsion]`

逐格核 NASA/TM—2010-216920 表 1–2 的 6.8、6.0 与 0.5 kW 工况。按 60% 开机算例重算冲量与用电，区分 NEXT 与 NEXT‑C 试验。

- [NASA/TM—2010-216920 · Application of the NEXT Ion Thruster Lifetime Assessment to Thruster Throttling，表 1–2（正文页 2–3；PDF 页 6–7）](https://ntrs.nasa.gov/api/citations/20110000535/downloads/20110000535.pdf)
- [NASA Glenn · Specific Impulse（推力、流率与比冲定义）](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/specific-impulse/)
- [NASA · A Summary of the NEXT-C Flight Thruster Proto-flight Testing（2021，区分 NEXT-C 的具体型号与试验）](https://ntrs.nasa.gov/api/citations/20210018563/downloads/NEXT-C%20AIAA%20Paper%202021%20FINAL.pdf)

### 27　结构有限元、边界条件与网格收敛　`[finite-elements]`

复算截面二次矩、挠度、应变能和 18.75 MPa 名义应力。给出三次位移函数说明单个 Hermite 梁单元能精确表示的范围。

- [MIT · Finite Element Procedures for Solids and Structures, Linear Analysis](https://ocw.mit.edu/courses/res-2-002-finite-element-procedures-for-solids-and-structures-spring-2010/dab1968e6c87110aeb83d0f4e17d75d5_MITRES2_002S10_linear.pdf)
- [NASA · Structures, Materials, and Mechanisms](https://www.nasa.gov/smallsat-institute/sst-soa/structures-materials-and-mechanisms/)
- [MIT Unified Engineering · Materials and Structures, Problem Set 12 Solutions](https://live.ocw.mit.edu/courses/16-001-unified-engineering-materials-and-structures-fall-2021/mit16_001_f21_pset12_sol.pdf)

### 28　结构模态、阻尼与受迫响应　`[structural-dynamics]`

复查双自由度系统的静响应与谐响应。区分在无阻尼固有频率处的受迫响应和有阻尼系统的位移峰值，保留图解基准。

- [MIT 2.003SC · Lecture 22：Finding Natural Frequencies and Mode Shapes of a 2 DOF System](https://ocw.mit.edu/courses/2-003sc-engineering-dynamics-fall-2011/resources/lecture-22-finding-natural-frequencies/)
- [MIT 2.003SC · Lecture 23：Vibration by Mode Superposition](https://ocw.mit.edu/courses/2-003sc-engineering-dynamics-fall-2011/resources/lecture-23-vibration-by-mode-superposition/)
- [COMSOL · Mode Superposition：Deriving the Modal Equations、Modal Load、Stresses and Strains、Moving Foundations](https://www.comsol.com/multiphysics/mode-superposition)
- [COMSOL 6.3 · Random Vibration Theory（线性输出与交叉谱）](https://doc.comsol.com/6.3/doc/com.comsol.help.sme/sme_ug_theory.06.055.html)

## 热控、电源、链路与空间环境

### 29　热平衡、导热网络与轨道热环境　`[thermal-control]`

复算 37.5 s 温差时间常数和 272.46 K 辐射稳态。明确环境净辐射与吸收项不可重复，零输入时改用绝对能量残差。补充 MIT 公开讲义。

- [NASA · Small Spacecraft Thermal Control](https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/)
- [Ansys 2025 R1 · 辐射求解、环境边界与视因子诊断](https://ansyshelp.ansys.com/public/Views/Secured/corp/v251/en/ans_the/Hlp_G_THE4_7.html)
- [Ansys · View Factors 教学材料](https://innovationspace.ansys.com/courses/wp-content/uploads/sites/5/2020/05/Lesson-2-View-factors.pdf)（直接请求未完成）
- [MIT 10.302 · Radiation Exchange，视因子互易和封闭腔求和关系](https://web.mit.edu/10.302/www/Fall1999/review2.pdf#page=2)

### 30　航天器电源与时变能量预算　`[power-systems]`

补算 56 W 案例第四圈约第 29.46 分钟触及下限。Basilisk 2.13.0 源码中初始和容量同为 10 × 3600 J，跟随文档更新标识。

- [NASA · Small Spacecraft Power Subsystems：太阳阵退化、电池功率与寿命因素](https://www.nasa.gov/smallsat-institute/sst-soa/power-subsystems/)
- [AVS Lab Basilisk 2.13.0 · scenarioPowerDemo 源码中的电池单位](https://avslab.github.io/basilisk/_modules/scenarioPowerDemo.html)

### 31　射频链路预算与数据下传　`[communications-link]`

对照 JPL DSN 810-005 103 Rev. F 表 3。限定 8425 MHz、匹配极化、峰值仰角、无大气、馈源喇叭口面。更正公式中遗漏的发射馈线项。

- [NASA · Small Spacecraft Communications](https://www.nasa.gov/smallsat-institute/sst-soa/soa-communications/)
- [JPL DSN 810-005 · 34-m HEF Subnet，103 Rev. F，表 3、图 3（2026-04-01）](https://deepspace.jpl.nasa.gov/dsndocs/810-005/103/103F.pdf)

### 32　空间辐射、充电与环境效应　`[space-environment]`

查 NOAA 与 GFZ 量纲，对照站内 GOES‑18 2024-05-14 原始派生表第 1011 分钟、60 个样本、标志 0。限定为分钟均值，未由该值推算器件剂量。

- [NOAA SWPC · G、S、R 分级的观测对象和阈值](https://www.swpc.noaa.gov/noaa-scales-explanation)
- [NOAA NCEI · GOES-R EXIS 科学产品](https://www.ncei.noaa.gov/products/goes-r-extreme-ultraviolet-xray-irradiance)
- [GFZ · Kp、ap、Ap 与定值 API](https://kp.gfz.de/en/data)
- [NASA Goddard · Space Radiation and Effects on Electronics](https://lws-set.gsfc.nasa.gov/space_radiation.html)
- [ESA SPENVIS · Spacecraft Charging Background](https://spenvis.oma.be/help/background/charging/charging.html)
- [Matzka、Stolle、Yamazaki、Bronkalla 与 Morschhauser（2021）· The Geomagnetic Kp Index and Derived Indices of Geomagnetic Activity](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2020SW002641)（直接请求 403）

## 系统、验证和运行

### 33　需求分解、接口管理与验证规划　`[systems-engineering]`

核本地项目回放的两帧、每帧 36 项。按 NASA 手册 §5.3 与 §5.4 分开检查归档一致性和实物用途。另用相互抵消的热量演示端点差的局限。

- [NASA Systems Engineering Handbook · Fundamentals](https://www.nasa.gov/reference/2-0-fundamentals-of-systems-engineering/)
- [NASA Systems Engineering Handbook · Appendices and Requirement Checklists](https://www.nasa.gov/reference/system-engineering-handbook-appendix/)
- [NASA 手册 5.3 · Product Verification](https://www.nasa.gov/reference/5-3-product-verification/)
- [NASA 手册 5.4 · Product Validation](https://www.nasa.gov/reference/5-4-product-validation/)

### 34　模型验证、确认与适用范围　`[verification-uncertainty]`

对照 NASA-STD-7009B（2024-03-05，标准页标为有效）。用 H9 表 1、表 2 设计保留工况，预测 7 μTorr 为假定值，未引用为作者模拟结果。

- [NASA-STD-7009B · Standard for Models and Simulations](https://standards.nasa.gov/sites/default/files/standards/NASA/B/1/NASA-STD-7009B-Final-3-5-2024.pdf)
- [NASA NPARC · Verification Assessment](https://www.grc.nasa.gov/www/wind/valid/tutorial/verassess.html)
- [NASA NPARC · Uncertainty and Error in CFD](https://www.grc.nasa.gov/www/wind/valid/tutorial/errors.html)
- [Lipscomb 等 · H9 真空舱图 2、两种抽气配置与电离规精度](https://ntrs.nasa.gov/api/citations/20230017820/downloads/Lipscomb_SciTech_2024.pdf?attachment=true)

### 35　不确定性传播、抽样与敏感性分析　`[uncertainty-quantification]`

补齐联合高斯与已知正定协方差的前提，修正配对试验必降方差的暗示。对照 Stardust 背体热辐射研究的 388 个输入及四个主导量。

- [NASA NTRS · Uncertainty and Sensitivity Analysis of Afterbody Radiative Heating](https://ntrs.nasa.gov/api/citations/20160007762/downloads/20160007762.pdf?attachment=true)
- [NASA NPARC · Uncertainty and Error in CFD](https://www.grc.nasa.gov/www/wind/valid/tutorial/errors.html)
- [NASA-STD-7009B · Models and Simulations](https://standards.nasa.gov/sites/default/files/standards/NASA/B/1/NASA-STD-7009B-Final-3-5-2024.pdf)
- [NIST/SEMATECH · Chi-Square Distribution，联合高斯误差的平方和与分位数](https://www.itl.nist.gov/div898/handbook/eda/section3/eda3666.htm)
- [NIST/SEMATECH · Confidence intervals，精确二项区间与单侧区间](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm)
- [Chen et al. · Weak in the NEES?，§II 的 Monte Carlo 一致性检验](https://arxiv.org/pdf/1807.08855)

### 36　数据来源、处理记录与版本管理　`[data-provenance]`

核 MRO 本地归档的目标 −74、中心 499、TDB、ICRF、300 s 间隔、289 行和 gm_de440.tpc。首行二体比能按保存精度复算 −5.858828 km²/s²。

- [NASA PDS · PDS4 Training, Product Labels and Archive Organization](https://pds.nasa.gov/datastandards/training/)
- [NASA-STD-7009B · Model Inputs, Documentation and Supporting Data](https://standards.nasa.gov/sites/default/files/standards/NASA/B/1/NASA-STD-7009B-Final-3-5-2024.pdf)
- [JPL Horizons · Manual, Cartesian state vector tables](https://ssd.jpl.nasa.gov/horizons/manual.html)
- [JPL Horizons API · Query parameters and output](https://ssd-api.jpl.nasa.gov/doc/horizons.html)

### 37　仿真调度、状态同步与确定性回放　`[simulation-software]`

查 NASA cFS SCH 的主帧时基和可配置时隙。闭开区间计数可区分把末端算两次和同刻消费旧样本两类问题。

- [NASA cFS · Scheduler Application](https://github.com/nasa/sch)
- [MIT 16.30 · Digital Control and Sampling](https://ocw.mit.edu/courses/16-30-feedback-control-systems-fall-2010/25129dabd19249e15c1df8034335aafa_MIT16_30F10_lec20.pdf)
- [NASA GSFC · Core Flight System Architecture](https://etd.gsfc.nasa.gov/capabilities/capabilities-listing/cfs/)

### 38　多物理场耦合与接口守恒　`[multiphysics-coupling]`

用 OpenMDAO 3.46.0 版本页替代旧入口，复算 Sellar 正根与一次串行交换后的残差。限制接口热量和为零的条件。

- [OpenMDAO 3.46.0 · Sellar 两个耦合学科与非线性求解器](https://openmdao.github.io/OpenMDAO/3.46.0/basic_user_guide/multidisciplinary_optimization/sellar.html)
- [OpenMDAO 3.46.0 · OpenMDAO Solvers 及耦合残差](https://openmdao.github.io/OpenMDAO/3.46.0/theory_manual/solver_api.html)

### 39　故障检测、隔离与恢复状态机　`[fdir]`

NASA 2025-04-09 通报明确两次事件分别在第 71 次近木点前约一小时、后 45 分钟。辐射仅作初步线索。区分相关残差与独立误报概率。

- [NASA 软件工程手册 D 版 · 9.07 Fault Detection and Response](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695798/9.07+Fault+Detection+and+Response)
- [NASA cFS Health and Safety · 官方 README 与功能范围](https://github.com/nasa/HS)
- [NASA · Juno Safe Mode Events, 2025-04-04（发布于04-09）](https://science.nasa.gov/missions/juno/nasas-juno-back-to-normal-operations-after-entering-safe-mode/)
- [USGS · Landsat 7 扫描缺口和后续产品](https://pubs.usgs.gov/fs/2005/3130/FS-2005-3130.pdf)

### 40　从载波到科学数据：地面测控怎样确认任务结果　`[ground-operations]`

对读 NASA 连续更新与 LEISA 最后片段 05:48 EDT 接收记录。把待发队列和本地保留量分开计数，避免发一次就自动释放已保留副本。ESA 改用 ESOC 新入口。

- [NASA/JPL · 旅行者 2 号通信中断与恢复，2023 年 7–8 月连续更新](https://www.nasa.gov/missions/voyager-program/voyager-2/nasa-mission-update-voyager-2-communications-pause/)
- [NASA / 新视野号团队 · 冥王星飞掠最后一段数据抵达地面，2016 年 10 月](https://www.nasa.gov/general/new-horizons-returns-last-bits-of-2015-flyby-data-to-earth/)
- [ESA ESOC · Ground segment: preparing for launch，任务模拟器与端到端验证](https://www.esa.int/articles/about-us/meet-us/sites-and-establishments/esa-esoc/ground-segment-preparing-for-launch)
- [ESA · Telemetry & Telecommand](https://www.esa.int/Enabling_Support/Space_Engineering_Technology/Onboard_Computers_and_Data_Handling/Telemetry_Telecommand)
- [NASA SWEHB · 9.04 Command Receipt Acknowledgement](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695795/9.04+Command+Receipt+Acknowledgement)

## 耦合动力学、仿真与试验

### 41　空间目标交会筛查与碰撞概率　`[conjunction-risk]`

据 CARA 手册附录 M.4 构造三档各向同性教学例，复算圆域积分。将交叉协方差置零的充分条件改为不相关，独立是更强的条件。

- [NASA · Conjunction Assessment and Collision Avoidance Best Practices Handbook, Rev 1（2023，附录M/N）](https://www.nasa.gov/wp-content/uploads/2024/01/oce-51-nasa-spacecraft-conjunction-assessment.pdf)
- [NASA CARA · Step 2 Close Approach Risk Assessment](https://www.nasa.gov/cara/step-2-close-approach-risk-assessment/)
- [NASA CARA Analysis Tools · 公开算法、测试数据与 Git LFS 说明](https://github.com/nasa/CARA_Analysis_Tools)

### 42　推进剂晃动与等效动力学模型　`[liquid-sloshing]`

对照 SwRI 2024 推导的定轴向加速度、小扰动、忽略表面张力假设和 ESA 牵引试验。按两相密度差计算 Bo，教学物性不代表任务工质。

- [Southwest Research Institute · Mechanical Analogs for Fluid Slosh Dynamics（2024，原始推导）](https://www2.swri.org/www2/fluid-slosh/SLOSH_Model_Derivations.pdf)
- [NASA · SPHERES-Slosh 实验设计与微重力验证动机（2013）](https://www.nasa.gov/missions/station/slosh-experiment-designed-to-improve-rocket-safety-efficiency/)
- [ESA · How Much Does Liquid Wobble When Moving in Space?（2020，研究结果）](https://www.esa.int/Enabling_Support/Space_Engineering_Technology/Shaping_the_Future/How_much_does_liquid_wobble_when_moving_in_space)

### 43　柔性多体与姿轨耦合动力学　`[flexible-multibody]`

按 Basilisk 2.13.0 铰接刚体测试方程复算对称双板例。引用稳定文档替代开发分支，明确单轴、板系对角惯量及质心轴线条件。

- [Basilisk 2.13.0 · Hinged Rigid Body State Effector，假设及对称双板测试](https://avslab.github.io/basilisk/Documentation/simulation/dynamics/HingedRigidBodies/hingedRigidBodyStateEffector.html)
- [Bascom & Schaub · Modular Dynamic Modeling of Hinged Solar Panel Deployments（2022，作者论文）](https://hanspeterschaub.info/Papers/Bascom2022.pdf)
- [Basilisk 2.13.0 · Writing Dynamic and State Effectors](https://avslab.github.io/basilisk/Learn/makingModules/writingEffectors.html)

### 44　动力下降轨迹与着陆约束　`[powered-descent]`

核 Szmuk 与 Açıkmeşe 的最短时间目标、2013-09-20 Xombie 飞行和 2014-01-22 页面更新。Apollo 11 重建图 7 的 0.1341–2.2038 s 是估计采样间隔。

- [Szmuk & Açıkmeşe · Successive Convexification for 6-DoF Mars Rocket Powered Landing with Free-Final-Time（2018，作者论文）](https://arxiv.org/abs/1802.03827)
- [NASA JPL · G-FOLD / Masten Xombie 飞行试验（2013事件，2014更新）](https://www.jpl.nasa.gov/news/jpl-masten-testing-new-precision-landing-software/)（直接请求 403）
- [NASA TM-20220007267 · 阿波罗11号末段轨迹重建与滤波附录（2022）](https://ntrs.nasa.gov/api/citations/20220007267/downloads/NASA-TM-20220007267.pdf)

### 45　FMI 协同仿真与通信步长　`[fmi-cosimulation]`

对照 FMI 3.0.2 的 fmi3DoStep、提前返回及状态恢复标志。算出双热容平行交换的离散递推，区分单体状态解和协同仿真误差。

- [Modelica Association · FMI 3.0.2 正式规范（2024-11-27），协同仿真及 fmi3DoStep](https://fmi-standard.org/docs/3.0.2/)
- [FMPy · 导入器与官方示例](https://github.com/CATIA-Systems/FMPy)
- [Modelica Association · Co-Simulation API 源文件（main 分支，仅对读）](https://github.com/modelica/fmi-standard/blob/main/docs/4_2_co-simulation_api.adoc)

### 46　实时仿真与硬件在环测试　`[real-time-hil]`

替换返回 404 的 NASA 栏目，改引 NTRS 20250000737 第 10 页和结论。20–25 ms 属于 HOTH 刺激链路，不是飞行性能。周期判据限定串行且截止期等于周期。

- [NASA GSFC · Goddard Dynamic Simulator](https://etd.gsfc.nasa.gov/capabilities/capabilities-listing/goddard-dynamic-simulator-gds/)
- [dSPACE · SCALEXIO 实时仿真平台](https://www.dspace.com/en/ltd/home/products/hw/simulator_hardware/scalexio.cfm)
- [NASA NTRS · Orion Hardware In The Loop OIMU Stimulation Latency，AAS 25-151，第 10 页及结论](https://ntrs.nasa.gov/citations/20250000737)

### 47　地形相对导航与图像匹配　`[terrain-relative-navigation]`

JPL 着陆资料与 NTRS 20230006986 飞后记录分开。修正 PANGU 的机构署名和 TRN 基础资料地址。5 m 是目标到落点总误差，非视觉子系统精度。

- [NASA JPL · Mars 2020 Terrain Relative Navigation](https://robotics.jpl.nasa.gov/what-we-do/flight-projects/mars-2020-rover/terrain-relative-navigation/)
- [NASA NTRS · Terrain Relative Navigation Basics，20210010726](https://ntrs.nasa.gov/citations/20210010726)
- [ESA · 邓迪大学开发的 PANGU 行星场景仿真及对照试验](https://www.esa.int/Enabling_Support/Space_Engineering_Technology/Asteroid_landing_systems_given_trial_by_software)
- [USGS · ISIS 图像与相机几何处理](https://isis.astrogeology.usgs.gov/)
- [NASA JPL · 毅力号着陆前任务手册，LVS 的定位目标](https://www.jpl.nasa.gov/news/press_kits/mars_2020/landing/mission/)（直接请求 403）
- [NASA/JPL · Mars 2020 Lander Vision System Flight Performance，着陆结果与要求](https://ntrs.nasa.gov/citations/20230006986)

### 48　轨迹优化的直接打靶与配点　`[trajectory-transcription]`

按文中双积分器自推带界的凸二次最优化。验证最大位移 12.5 m、切换时刻 0.563508 与 4.436492 s、最小代价 9.672044 m²/s³。未运行 Dymos 或 CasADi。

- [Dymos · Transcriptions](https://openmdao.github.io/dymos/getting_started/transcriptions.html)
- [CasADi · Optimal Control 官方文档](https://web.casadi.org/docs/)
- [acados · 数值最优控制文档](https://docs.acados.org/)

### 49　推进剂供给网络与压力瞬态　`[feed-system-transients]`

核 Majumdar 有限体积原文及 NASA 论文集的贮箱图 2。另选 NESC 压力瞬态资料支撑 Joukowsky 关系，区分速度突变估算与设计峰值。

- [NASA MSFC · GFSSP 说明、应用及获取条件](https://www.nasa.gov/gfssp/)
- [Majumdar · A Finite Volume Procedure for Thermo-Fluid System Analysis in a Flow Network](https://ntrs.nasa.gov/api/citations/20190002120/downloads/20190002120.pdf)
- [Bandyopadhyay 与 Majumdar · 低温贮箱多节点增压模型，NASA/TM—2019–220139，图 2](https://ntrs.nasa.gov/api/citations/20200000048/downloads/20200000048.pdf)
- [NASA NESC · Treatment of Transient Pressure Events，Joukowsky 关系和有效波速](https://ntrs.nasa.gov/citations/20220000641)

### 50　辐射输运、屏蔽与剂量统计　`[radiation-transport]`

查 Geant4 开发文档 Rev11.5 和 NIST CODATA 能量单位。按明示的假定沉积值复算硅剂量。未推断人体有效剂量或实际器件失效率。

- [Geant4 · 官方用户与物理文档](https://geant4.web.cern.ch/docs/)
- [Geant4 · Production Threshold versus Tracking Cut，所读开发文档 Rev11.5](https://geant4.web.cern.ch/documentation/dev/bfad_html/ForApplicationDevelopers/TrackingAndPhysics/thresholdVScut.html)
- [NASA JSC · Radiation 环境与器件效应](https://www.nasa.gov/reference/jsc-radiation/)
- [NASA · Radiation Analysis and Shielding Design](https://ddtrb.larc.nasa.gov/radiation/)
- [NIST · CODATA 2022 能量单位换算表，电子伏与焦耳](https://physics.nist.gov/cuu/pdf/factors_2022.pdf#page=1)

## 几何、模型和数据交换

### 51　从公开图像重建飞行器外形　`[geometry-reconstruction]`

NASA TIROS‑1 正文给出直径 42 in、高 19 in。420 与 190 px 为正投影演示。按 glTF 2.0 的节点全局变换核单位，NAIF DSK 限定在形状数据语义。

- [OpenCV 5.0 · Camera Calibration，相机内参与标定约定](https://docs.opencv.org/5.0/main_modules/calib.html)（直接请求 403）
- [Khronos · glTF 2.0，线性距离单位和节点全局变换](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)（直接请求 403）
- [NASA 3D Resources](https://science.nasa.gov/3d-resources/)
- [NAIF DSK Required Reading：形状、坐标系与覆盖范围](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/dsk.html)
- [NASA Science · TIROS‑1 构型、直径及高度](https://science.nasa.gov/mission/tiros/)

### 52　组合体的质量、质心与惯量　`[mass-properties]`

对读 NASA/TM-20220013375 式 3.7、MIT 平行轴定理与 Apollo 11 表 A-I。按公布到 0.1 in 的质心重构 Iyy，保留约 27.5 slug·ft² 差值，不擅自拟合。

- [NASA/TM-20220013375 · 操纵品质设计要求，式 (3.7) 的惯性积符号约定](https://ntrs.nasa.gov/api/citations/20220013375/downloads/20220013375.pdf?attachment=true)
- [OCCT 8.0.2 · BRepGProp::VolumeProperties 的积分量与单位密度](https://occt3d.com/dev/doc/refman/html/class_b_rep_g_prop.html)
- [MIT OCW：Parallel Axis Theorem](https://ocw.mit.edu/courses/2-003sc-engineering-dynamics-fall-2011/resources/parallel-axis-theorem/)
- [NASA · Apollo 11 Mission Report，表 A-I，A-11 页](https://www.nasa.gov/wp-content/uploads/static/apollo50th/pdf/A11_MissionReport.pdf)

### 53　模型网格何时适合计算　`[mesh-validity]`

对照 CGAL 6.2.1、OCCT 8.0.2 和 glTF 2.0。枚举八顶点十二三角形的共享索引拓扑。闭合边计数无法排除自交和方向错误。

- [CGAL 6.2.1 · Polygon Mesh Processing，网格修复与自交判定](https://doc.cgal.org/latest/Polygon_mesh_processing/index.html)
- [OCCT 8.0.2 · BRepGProp::VolumeProperties 的闭合壳与输入条件](https://occt3d.com/dev/doc/refman/html/class_b_rep_g_prop.html)
- [Khronos · glTF 2.0，节点变换及三角形绕序](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)（直接请求 403）
- [ParaView 6.2.0 · Filtering Data，剖切与数据筛选](https://docs.paraview.org/en/latest/UsersGuide/filteringData.html)
- [NASA-STD-7009B · 模型与仿真的使用范围及验证](https://standards.nasa.gov/standard/nasa/nasa-std-7009)

### 54　球谐引力、系数约定与阶次选择　`[spherical-harmonic-gravity]`

核 SHTOOLS 4π 归一化、经纬度接口为度、球坐标输出与可选 omega。合成 J₂=0.001，赤道地心距 7000 km 处附加加速度约 −0.0101304 m/s²。

- [GFZ ICGEM · 模型、归一化、参考半径与下载说明](https://icgem.gfz.de/faq)
- [SHTOOLS · MakeGravGridPoint 的输出基底与离心项](https://shtools.github.io/SHTOOLS/makegravgridpoint.html)
- [SHTOOLS · Gravity and Magnetics routines](https://shtools.github.io/SHTOOLS/gravity-magnetics.html)

### 55　热层密度、空间天气与轨道阻力　`[thermosphere-drag]`

核 UCAR gtd7 的 SW(9)=−1 分支。按 GFZ 2024-05-08 至 11 的 ap、Ap 和 04-01 至 06-20 的 F10.7obs 重建七项数组与 81 日均值。说明这是事后回算。

- [NASA CCMC · NRLMSIS 2.0 输入、输出与模型性质](https://ccmc.gsfc.nasa.gov/models/NRLMSIS~2.0/)
- [CU SWx TREC · pymsis 输入示例与数据引用要求](https://github.com/SWxTREC/pymsis)
- [CNES PATRIUS 4.18 · NRLMSISE20 接口资料（维护中，计算按 UCAR 所列的 00 版约定）](https://patrius.cnes.fr/images/upload/JavaDocs/V4.18/fr/cnes/sirius/patrius/forces/atmospheres/MSIS/MSIS2020/NRLMSISE20.html)（直接请求 503）
- [UCAR / CESM · NRLMSISE-00 实现中 gtd7 的输入注释](https://docs.cesm.ucar.edu/models/cesm2/config/old/cesmBbrowser/html_code/cam/msise00.F90.html)
- [GFZ · 获取 ap、Ap 和三小时 Kp](https://kp.gfz.de/en/data)
- [Emmert 等（2021）· NRLMSIS 2.0 的经验模型和资料来源](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2020ea001321)（直接请求 403）
- [GFZ · Kp、ap、Ap、SN 与 F10.7 逐日原表（读取 2024 年 4 至 6 月）](https://kp.gfz.de/fileadmin/files_for_gfz_cms/Kp_ap_Ap_SN_F107_since_1932.txt)
- [Matzka、Stolle、Yamazaki、Bronkalla 与 Morschhauser（2021）· The Geomagnetic Kp Index and Derived Indices of Geomagnetic Activity](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2020SW002641)（直接请求 403）

### 56　轨道数据交换与传播语义　`[orbit-data-messages]`

对照 CCSDS 502.0-B-3 表 4-2、4-3、§5.2.4.4–7，区分允许重叠样本与禁止重叠的可用区间。勘误日期目录写 6 月，链接 PDF 修订表写 9 月，按文件号固定。MIDAS 1.8.0 接口页可读。

- [CCSDS 502.0-B-3 · Orbit Data Messages，含 Technical Corrigendum 1，表 4-2、4-3 与 §5.2.4](https://ccsds.org/wp-content/uploads/gravity_forms/5-448e85c647331d9cbaf66c096458bdd5/2026/10/502x0b3e2tc11.pdf?gv-iframe=true)
- [NAIF SPICE · 完整状态变换与参考系约定](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/frames.html)
- [ESA MIDAS 1.8.0 · midas.util.ccsds，write_oem 与 write_trajectory_oem 接口](https://midas.io.esa.int/midas/api_reference/generated/midas.util.ccsds.html)
- [CCSDS 蓝皮书目录 · Orbit Data Messages，编号 502.0-B-3](https://ccsds.org/publications/bluebooks/entry/3073/)

## 可见性、辐射与风险

### 57　轨道食、照明比例与事件定位　`[eclipse-illumination]`

据 NAIF gfoclt 搜索条件补一般 β 的圆柱几何，复算 β=68° 时约 72.16 s。区分无食、相切与有正持续时间的食。

- [NAIF CSPICE · gfoclt 遮挡类型、搜索步长和时间语义](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/gfoclt_c.html)
- [NAIF · Geometry Finder Required Reading](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/gf.html)
- [NASA · Small Spacecraft Thermal Control 的轨道热输入](https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/)

### 58　视因子、辐射度与遮挡热交换　`[radiative-view-factors]`

按 Howell C-41 核对异径圆盘的两向系数。用 MIT 互易与求和式、COMSOL 环境份额复核开放系统边界。给出平均温度的辐射偏差。

- [Ansys 2025 R1 · Radiosity Solver 与视因子诊断](https://ansyshelp.ansys.com/public/Views/Secured/corp/v251/en/ans_the/Hlp_G_THE4_7.html)
- [Ansys · View Factors 教学材料](https://innovationspace.ansys.com/courses/wp-content/uploads/sites/5/2020/05/Lesson-2-View-factors.pdf)（直接请求未完成）
- [NASA · 热控边界与表面光学参数](https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/)
- [Howell · 同轴不等半径圆盘 C-41](https://www.thermalradiation.net/sectionc/C-41.html)
- [MIT 10.302 · Radiation Exchange，视因子互易和封闭腔求和关系](https://web.mit.edu/10.302/www/Fall1999/review2.pdf#page=2)
- [COMSOL 6.4 · View Factor Evaluation，环境边界与遮挡](https://doc.comsol.com/6.4/doc/com.comsol.help.heat/heat_ug_theory.07.056.html)

### 59　故障树、冗余依赖与概率边界　`[fault-tree-reliability]`

按条件独立重算共享电源案例，0.0020998 与错误边际乘积之比约 14.63。NASA LLIS 799 仅检得索引，技术论据取自 NASA 手册与 ECSS 草案。

- [NASA · Fault Tree Handbook with Aerospace Applications，Version 1.1](https://s3vi.ndc.nasa.gov/ssri-kb/static/resources/Fault%20Tree%20Handbook_NASA.pdf)
- [ECSS 数字可靠性手册草案 v0.4.5 · 共因失效建模](https://nrpmhandbook.reliability.space/en/stable/system/handbook/reliability_prediction/modelling_common_cause_failure.html)
- [NASA LLIS 799 · Redundancy Switching Analysis（索引核验，正文未获取）](https://llis.nasa.gov/lesson/799)

## 观测和飞行原始记录

### 60　遥感影像的缺测、质量位与有效覆盖　`[earth-observation-quality]`

查 USGS LSDS‑1618 v4 表 5‑5 的 Landsat 4–7 位定义，避免套用 8–9 位表。核东窗像元 (192,192)、原始整数与两窗填充计数。

- [USGS · Collection 2 质量波段索引，4–7 位表另见产品指南](https://www.usgs.gov/landsat-missions/landsat-collection-2-quality-assessment-bands)（直接请求 403）
- [USGS · 扫描线校正器失效与补缝实例](https://pubs.usgs.gov/fs/2005/3130/FS-2005-3130.pdf)
- [USGS · Collection 2 地表反射率](https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-reflectance)（直接请求 403）
- [原景目录 · 波段、投影及获取时刻](https://planetarycomputer.microsoft.com/api/stac/v1/collections/landsat-c2-l2/items/LE07_L2SP_122044_20061220_02_T1)
- [Rasterio 1.4.4 · 按像素窗口读取和输出变换](https://rasterio.readthedocs.io/en/stable/topics/windowed-rw.html)
- [USGS · Landsat 4–7 Collection 2 Level 2 Science Product Guide，v4 表 5‑5](https://d9-wret.s3.us-west-2.amazonaws.com/assets/palladium/production/s3fs-public/media/files/LSDS-1618_Landsat-4-7_C2-L2-ScienceProductGuide-v4.pdf#page=20)

### 61　任务记录里的三个时刻：事件、接收与发言　`[event-time-reconstruction]`

比对表 5-I、通话印刷页 314、MIT 首页及 NASA 任务年表。用本地 Horizons 同时刻两行复算 4.86 s，用 PDS 起始时标复算 1.219 s。补旅行者 12 月两次通报。

- [NASA · Apollo 11 Mission Report，表 5-I 与 §16.2.5](https://ntrs.nasa.gov/citations/19700008096)
- [NASA · Technical Air-to-Ground Voice Transmission，印刷页 311–316](https://www.nasa.gov/wp-content/uploads/2026/01/as11-tec.pdf)
- [MIT 仪器实验室 · AG#370-69，1969 年 8 月 4 日，第 1–3 页](https://www.ibiblio.org/apollo/Documents/CherryApollo11Exegesis.pdf)
- [NASA 任务团队 · 11 月 18 日的载波和遥测情况](https://science.nasa.gov/blogs/voyager/2026/11/18/voyager-1-engineers-analyze-data-issue-ready-to-confirm-light-day/)
- [NASA · 贝努采样前后两次曝光及相机说明](https://www.nasa.gov/solar-system/osiris-rex-tags-surface-of-asteroid-bennu/)
- [PDS · OSIRIS-REx 的 OCAMS 标定产品](https://pds.nasa.gov/ds-view/pds/viewCollection.jsp?identifier=urn:nasa:pds:orex.ocams:data_calibrated)
- [JPL Horizons · 观测者时刻、矢量与单程光行时](https://ssd.jpl.nasa.gov/horizons/manual.html)
- [NASA · 阿波罗 11 号任务年表，102:42:18 的程序告警](https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/Apollo_11i_Timeline.htm)
- [NASA · 2026 年 12 月 10 日，旅行者 1 号恢复工程数据](https://science.nasa.gov/blogs/voyager/2026/12/10/nasas-voyager-1-sending-data-to-earth-again/)
- [NASA · 2026 年 12 月 22 日，科学数据指令与地球接收日期](https://science.nasa.gov/blogs/voyager/2026/12/22/nasas-voyager-1-returns-science-data-to-earth-again/)

### 62　怎样从目标像元重建恒星光变曲线　`[aperture-photometry]`

核对 Sector 2 的 SPOC 孔径位、223 帧数据、质量筛选和两窗中位数。论文定时与本地窗口估计分开。Lightkurve 仅对照全帧裁片。

- [NASA · TESS 科学产品](https://heasarc.gsfc.nasa.gov/docs/tess/data-products.html)
- [Shporer 等 · WASP-18b 相位曲线](https://dspace.mit.edu/entities/publication/3cf265cb-667a-4bb9-bc40-0edc8ee1f6f7)
- [Lightkurve · 从全帧裁片提取测光曲线](https://lightkurve.github.io/lightkurve/tutorials/2-creating-light-curves/2-1-cutting-out-tpfs.html)

### 63　地面模拟器与实际飞行构型的复核　`[flight-configuration]`

联合报告、任务日志和 LASCO 10 月 13 日暗场记录交叉核对。以归档 42089365 的三个零块补充检验，未给零值指认成因。

- [联合调查委员会最终报告 · 第 5、6 节](https://soho.nascom.nasa.gov/operations/Recovery/docs/SOHO_final_report.html)
- [任务方事件表](https://soho.nascom.nasa.gov/about/Recovery/docs/table.html)
- [SOHO 恢复值班日记](https://soho.nascom.nasa.gov/operations/Recovery/recovery_diary.html)
- [MMS-F · 平台热模型与两个工况](https://soho.nascom.nasa.gov/operations/Recovery/PLM_temps/)
- [LASCO 恢复调试逐日记录](https://umbra.nascom.nasa.gov/lasco/observations/status/Daily_Status/recommis_oct_1998.html)
- [NRL · 10 月 13 日 EIT 归档目录](https://lasco-www.nrl.navy.mil/lz/level_05/981013/c4/)（直接请求未完成）

### 64　土星环掩星的接收功率与噪声门限　`[radio-occultation]`

比对 X43、S43 出掩产品列 6、7、9、10、11、13。以 125000 km 处功率重算正入射光学厚度，以 107000 km 处双门限限制解释。

- [NASA PDS · 卡西尼 RSS 径向剖面与产品说明](https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=CO-SR-RSS-4%2F5-OCC-V2.0)
- [PDS Ring-Moon Systems Node · RSS 原始表的列、采样与质量说明](https://pds-rings.seti.org/holdings/volumes/CORSS_8xxx/CORSS_8001/document/archived_rss_ring_profiles_2018.pdf)
- [NASA / JPL · 2005 年 5 月 3 日的土星环无线电实验](https://science.nasa.gov/resource/radio-occultation-unraveling-saturns-rings/)

### 65　同一颗星在两份 Gaia 星表里怎样对应　`[catalogue-crossmatch]`

重读本地 DR3 查询与 756 行 CSV，复核 745 个有效自行及三圈计数。DR4 邻近表仅核列名、单位与标志。Gao 2018 提供成员分析背景，未用于验证 DR3 计数。

- [NASA/IPAC IRSA · Gaia 各版归档与数据说明](https://irsa.ipac.caltech.edu/Missions/gaia.html)
- [Gaia@AIP · DR4 与 DR3 的邻近源表字段](https://gaia.aip.de/metadata/gaiadr4/dr3_neighbourhood/)
- [Gao 2018 · M67 成员研究，作筛选方法对照](https://doi.org/10.3847/1538-4357/aae8dd)（直接请求 403）

## 月球几何、中继、测距与执行器

### 66　太阳已经升起，地球还在月亮背后　`[lunar-limb]`

按 MOON_ME_DE421、NONE 和 1737.4 km 球面复核两次中心再现及有限圆盘接触。补有限目标判据，保留地形和站心限制。

- [NAIF · gfoclt，掩星类型、步长及时间容差](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/gfoclt_c.html)
- [NAIF · SPK 内核与几何状态的定义](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/spk.html)
- [PDS · LRO 重建轨道的原始标签](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2026166_2026258_v01.lbl)
- [NASA SVS · 月面高程及纹理来源](https://svs.gsfc.nasa.gov/4720/)

### 67　从两帧星历恢复中间的轨道　`[state-interpolation]`

复核 Hermite 基函数、h 的单位、X 中点与 240 个中点的三维差。补 7201 个整秒格点上速度偏差峰值，与 SciPy 1.18.0 的值和导数约束相符。

- [NAIF · SPK 内核与几何状态的定义](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/spk.html)
- [PDS · LRO 重建轨道的原始标签](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2026166_2026258_v01.lbl)
- [SciPy 1.18.0 · CubicHermiteSpline，端点函数值和一阶导数](https://docs.scipy.org/doc/scipy/reference/generated/scipy.interpolate.CubicHermiteSpline.html)

### 68　两段链路之间，数据要等多久　`[relay-storage]`

对照鹊桥二号论文摘要，区分星内处理和对地回传。按 6 min 教学下行窗口、十进制 MB 复算缓存与溢出。RFC 9171 §6.1.1 仅作状态报告术语。

- [国家航天局 · 鹊桥二号与月面任务的中继通信](https://www.cnsa.gov.cn/n6758823/n6758838/c10488507/content.html)
- [《深空探测学报》· 鹊桥二号综合数据处理与传输，摘要中的两类速率](https://jdse.bit.edu.cn/sktcxb/cn/article/doi/10.3724/j.issn.2096-9287.2026.20250043)
- [CCSDS 734.3-B-1 · 按接触计划路由](https://ccsds.org/Pubs/734x3b1.pdf)
- [RFC 9171 · Bundle Protocol Version 7](https://www.rfc-editor.org/rfc/rfc9171.html)
- [NASA · 断续连接与存储转发](https://www.nasa.gov/communicating-with-missions/delay-disruption-tolerant-networking/)

### 69　一条激光标准点记录，究竟量到了哪里　`[laser-epochs]`

对照 CRD 2.01 第 16–18 页和下里两份原件，复核事件码 2、差 99 ps、去趋势后 RMS 140 ps。未凭记录倒推出台站拟合模型。

- [ILRS · CRD 2.01 文件头与第 16–18 页的 10、11 记录](https://ilrs.gsfc.nasa.gov/docs/2019/crd_v2.01.pdf#page=17)
- [EUROLAS 数据中心 · 下里标准点](https://edc.dgfi.tum.de/en/data/npt2/1186419/)
- [EUROLAS 数据中心 · 下里逐发数据](https://edc.dgfi.tum.de/en/data/frd2/1169452/)
- [ILRS · 质心改正的站点依赖](https://ilrs.gsfc.nasa.gov/missions/satellite_missions/current_missions/lag1_com.html)

### 70　四只反作用轮少了一只，还能指向地球吗　`[wheel-authority]`

JPL 在 2012 年记录换用斜置备轮，NASA 于 2026 年回顾旧轮失效写 2013 年。保留两种记录的动作与用语。教学轴向和力矩限值不归给奥德赛。

- [NASA · 火星奥德赛号任务结束与推进剂估计](https://science.nasa.gov/blogs/mars/2026/12/08/nasas-2001-mars-odyssey-ceases-operations-perseverance-returns-to-science/)
- [NASA · 小型航天器制导、导航与控制，反作用轮及动量管理](https://www.nasa.gov/smallsat-institute/sst-soa/guidance-navigation-and-control/)
- [JPL · 奥德赛号发射配置与姿态控制组件](https://www.jpl.nasa.gov/news/press_kits/odysseyarrival.pdf#page=30)
- [JPL · 2012 年 6 月 27 日，奥德赛号启用斜置备轮后恢复服务](https://www.jpl.nasa.gov/news/longest-lived-mars-orbiter-is-back-in-service/)（直接请求 403）

### 71　整圈发电有余，为什么还会掉电　`[energy-envelope]`

对照 Chin 等第 27 页的 10.7 m²、1850 W、80 Ah。复算两小时样本的 642.70 Wh 下限及 +5 km 时 650.95 Wh，未推断现役电池容量或遥测。

- [Chin 等 · LRO 载荷与初始能量预算，第 27 页](https://science.nasa.gov/wp-content/uploads/2024/01/lro-space-science-paper.pdf#page=27)
- [PDS · LRO 重建轨道的原始标签](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2026166_2026258_v01.lbl)
- [NASA · 小型航天器技术现状，第 3 章电源系统](https://nasa.gov/wp-content/uploads/2026/05/soa-2026.pdf#page=45)
- [《深空探测学报》· 鹊桥二号的长地影、天线遮挡和配电保护，供工程对照](https://jdse.bit.edu.cn/sktcxb/article/doi/10.3724/j.issn.2096-9287.2026.20250127?viewType=HTML)
