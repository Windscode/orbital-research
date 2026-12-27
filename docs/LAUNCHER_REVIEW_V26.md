# 运载火箭装配模型的比例、级间与批次复核

2026-12-26。范围为 `vehicles.json` 中模型种类为 `rocket` 的十型。航天飞机条目只展示轨道器，未纳入带外贮箱的发射组合体。所有长度均用米。使用范围为外形比对、部件定位与教学剖切，不能用来推算装药量、载荷空间、质心或分离安全距离。

## 可重复的修订前测量

旧版十个在线生成模型和十个下载 GLB 的逐点坐标在 0.1 mm 的数值容差内一致。下表保留旧版基线，按影响程度排序。H 为所有可见网格的最高点减最低点，包含喷管唇缘。发动机列从下往上计数，斜线后为并联助推器。固体助推器的一只喷管计为一台。

|构型|原 H / 标称 H|原芯径|发动机|同面相交对数|最需要校正的位置|
|---|---:|---:|---|---:|---|
|Saturn V / Apollo|109.699 / 110.6|10.06|5 + 5 + 1|4|中心与四周 F‑1 出口圆的径向余量各 −0.350，出口多边形穿入约 0.348。SM 顶偏高约 3.05，逃逸塔偏短|
|H3‑24L|62.629 / 63|5.20|2 + 1 / 4×1|0|助推器喷口至顶端 16.611，L 罩 16.60。四枚助推器相对两台 LE‑9 旋转了 45°|
|Falcon Heavy|69.826 / 70|3.70|9 + 1 / 2×9|24|每芯级八对喷口侵入约 18.5 mm。中央芯级有栅格舵却缺少与三芯回收配置配套的支腿|
|Falcon 9|69.826 / 70|3.70|9 + 1|8|同上。黑色级间段比指南图短，真空喷管伸入级间不足|
|Electron|17.867 / 18|1.20|9 + 1 + 1|8|喷口多边形重叠约 3.8 mm。旧图中电源包、整流罩与指南 V8 图示存在差异|
|SLS Block 1|97.662 / 98.3|8.40|4 + 1 / 2×1|0|芯级从 RS‑25 喷口算只有 62.989，级间锥段 7.30。ICPS 与适配段的套合关系不明显|
|Starship V3|122.026 / 124|9.00|33 + 6|0|助推级喷口至分界 70.016。热分离段为闭筒加黑色贴片，前襟翼与头锥分离|
|New Glenn 7×2|96.322 / 98|7.00|7 + 2|0|一级后缘原有四片边条。早期厂商指南区分两片后边条和四片前部活动面|
|长征五号|55.889 / 56.97|5.00|2 + 2 / 4×2|0|最低喷口比设计零位高 1.095，液体助推器上部和侧向连接过于笼统|
|Ariane 64|61.894 / 62|5.40|1 + 1 / 4×1|0|助推器 21.27，主级从 Vulcain 喷口算 31.125。旧头锥未体现向芯级偏置的外形|

旧模型的十个尖端都位于输入总高，最低点都在原点以上。把场景坐标轴改名或把整个模型平移无法消除长度差。喷管唇缘与出口平面在旧网格中相差数毫米到数厘米，故表中 H 与喷口站位不一定直接相加。

## 修订后的核验结果

|模型|实测 H|直筒直径|X 向总宽|喷口总数|检查的网格数|
|---|---:|---:|---:|---:|---:|
|Falcon 9 Block 5|70|3.66|5.20|10|81|
|Falcon Heavy · Arabsat‑6A|70|3.66|12.20|28|192|
|Electron V8|18|1.20|1.23|11|66|
|Ariane 64 · VA267|62|5.40|9.88|6|103|
|SLS Block 1 · Artemis I|98.3|8.40|16.68|7|122|
|Saturn V / Apollo|110.6|10.06|19.20|11|126|
|Starship V3|124|9.00|18.17|39|250|
|New Glenn 7×2|98|7.00|12.28|9|78|
|长征五号基线|56.97|5.00|9.55|12|126|
|H3‑24L|63|5.20|10.78|7|102|

X 向宽度按模型保存姿态投影，包含附件，随绕箭体的观察方向而变。表中 Electron 的外部线槽占用约 3 cm，箭体与罩体直径为 1.20 m。除资料明确给出的 Falcon Heavy 总宽和 Saturn V 尾翼展宽外，不能将整列数值当作厂商实测宽度。

十型共计 140 个喷管、1,246 个网格、249,863 个顶点与 378,540 个三角形。修订前的 44 对共面喷口相交已消除。按下述容差，各网格与对应的箭体均有连接路径，未发现退化三角形。下载 GLB 的顶点与源模型逐点核对通过，合计文件体积从 22,961,164 字节降至 11,576,280 字节。主要节省来自将贮箱筒段与穹顶合并为旋转曲面、合批格栅与筋条，以及取消每段外壳两端重复套用的圆环。

## 逐型约束与出处

- **Saturn V** 使用阿波罗登月型三级组合。按 [NASA SNA‑8‑D‑027 第三卷图 2‑3](https://ntrs.nasa.gov/api/citations/19730060772/downloads/19730060772.pdf#page=24)，将英寸站位按 `(STA + 115.36) × 0.0254` 换到 F‑1 出口基准。S‑IC 顶、S‑II 顶、收径结束、S‑IVB 顶、仪器环顶、服务舱底、指令舱底、塔底及塔尖依次约为 42.072、66.913、72.691、84.783、85.697、94.232、98.347、101.738、110.646。图中喷口 STA −115.36 的负号很淡，整长与 [Apollo 11 新闻包第 113 页](https://science.nasa.gov/wp-content/uploads/2023/09/Apollo_11.pdf#page=113) 的 363 ft 相符。展示总高取一位小数。一级本体直径 396 in，上面级直径 260 in，服务舱直径 154 in。[NASA 喷管试验报告第 6 页和图 2、6](https://ntrs.nasa.gov/api/citations/19670030895/downloads/19670030895.pdf#page=6) 写明 F‑1 原型出口外径 144 in，图 6 的缩比件仅作安装方向参考。[NASA MSFC‑MAN‑503 第 13 页](https://ntrs.nasa.gov/api/citations/19750063889/downloads/19750063889.pdf#page=13) 给出的含翼展宽为 63 ft，即 19.2024。只沿用该型共有外形，质量和涂装不按 SA‑503 移植。无 Skylab 两级配置。
- **H3** 是 24L 方案。按 [JAXA 规格](https://www.rocket.jaxa.jp/rocket/h3/system.html) 与 [TF2 资料第 30 页的系列参数表](https://www.rocket.jaxa.jp/rocket/h3/tf2_special/file/H3TF2_PressKit.pdf#page=30)，L 罩整箭 63、芯径 5.2，一级约 37、二级约 12、四枚 SRB‑3 各约 15，二级的发动机伸入级间。二级液氢在上、液氧在下，见 [JAXA 剖视图](https://www.jaxa.jp/projects/pr/model/files/p_h3_2025.pdf)。[SRB‑3 计划值](https://www.rocket.jaxa.jp/rocket/h3/srb3.html) 给出 14.6 × 2.5，[长罩说明](https://www.rocket.jaxa.jp/rocket/h3/faring.html) 给出 16.4。[JAXA 24 形态底视图](https://www.jaxa.jp/projects/files/youtube/h3f8/jaxa_doc01_20251220.pdf#page=18) 表明一对助推器与 LE‑9 连线共线。不能把 [H3 七号机的 24W 宽罩](https://www.jaxa.jp/projects/files/youtube/h3f6/jaxa_doc01_20260513-a.pdf#page=10) 当成 24L 实飞照片。
- **Falcon 9 与 Falcon Heavy** 按 [SpaceX 2025 年 5 月用户指南图 2‑1、图 2‑2、表 2‑1 和标准罩章节](https://www.spacex.com/assets/media/falcon-users-guide-2025-05-09.pdf#page=17)。两级直径均为 3.66，标准罩 13.2 × 5.2，总高 70。图 2‑1 为比例参考，级间上下端没有单独尺寸标注。侧芯级下部接发动机安装段，上部接中央芯液氧箱前端附近。Heavy 取 [2019 年 4 月 11 日 Arabsat‑6A](https://www.spacex.com/launches/arabsat6a) 三芯均返回的发射姿态，[NASA 发射记录](https://science.nasa.gov/image-article/apod-2019-april-20-falcon-heavy-launch-close-up/) 可核。三个芯级各九台，独立中央上面级一台。侧芯级的鼻锥与中央级间段分开建模。[SpaceX 组合体规格表](https://content.spacex.com/cms-assets/FINAL_Documents%20and%20Updates/SpaceX%20-%20EU%20Prospectus%20%28Approved%20by%20Bafin%29%20-%20June%205%2C%202026.pdf#page=107) 给出 12.2 的总宽，模型以两侧芯级最外环箍为边界，收拢支腿和舵面均在 12.2 内。
- **Electron** 使用 [Rocket Lab V8 指南第 12 至 14 页](https://rocketlabcorp.com/assets/Rocket-Lab-Electron-Payload-User-Guide-8.0.pdf#page=12) 的黑色标准罩与 Kick Stage。总长 18，外径 1.2，整流罩高 2.5，九台海平面 Rutherford 加一台真空型。上面级三个高压电池包中有两个可抛，图示发射状态保留三个。一个 Curie 末级位于载荷安装板下，仍按“两级加 Kick Stage”记账。该指南的封面为 2025 年 9 月 V8，部分页脚沿用早期版号。
- **SLS** 使用 Artemis I 的 Block 1、ICPS 和 Orion。[NASA 2022 参考指南第 8、9 页](https://www.nasa.gov/wp-content/uploads/2022/03/sls_reference_guide_2022_web.pdf#page=8) 同时列出 98.3 总高、64.6 × 8.4 的芯级、两枚 54 × 3.7 的五段式固推、四台 RS‑25、一台 RL10B‑2、8.4 高的 LVSA、13.7 × 5.1 的 ICPS 及 1.5 × 5.5 的 OSA。第 54 至 57 页明确了 LVSA 部分包住 ICPS。[Orion 参考指南第 12 页](https://www.nasa.gov/wp-content/uploads/2023/02/orion-reference-guide-111022.pdf#page=12) 的 67 ft 包含发射中止系统、乘员舱和服务舱。[NASA 的 MSFC 档案](https://www.nasa.gov/foia/nasa-e-libraries/msfc-foia-library/archive/) 中 SLS‑RPT‑087‑02 第 51 页曾说明分离后延伸喷管的过程，旧 PDF 地址现已转到档案目录。[Artemis II 新闻包](https://www.nasa.gov/artemis-ii-press-kit/) 也列出这个动作，仅核对同一类上面级的工作过程。发射姿态优先锁定芯级、适配段、整箭和上部组合体外包络，喷管收拢及嵌入深度仅作示意，不把部件标称长度首尾相加。
- **Starship V3** 取 [SpaceX 设计页](https://www.spacex.com/vehicles/starship?lv=true) 的约 124 × 9 口径，Super Heavy 高约 72、飞船约 52。下级 33 台，飞船含三台海平面型和三台真空型。[SpaceX V3 变更说明](https://www.spacex.com/updates) 说明三面降低安装的栅格舵和一体式热分离区。[2026 年 6 月规格表第 111 页](https://content.spacex.com/cms-assets/FINAL_Documents%20and%20Updates/SpaceX%20-%20EU%20Prospectus%20%28Approved%20by%20Bafin%29%20-%20June%205%2C%202026.pdf#page=111) 另列 124.4。保留两种口径，图上使用分级可相加的取整值，不把任一飞行试验编号绑定到示意舵面和隔热瓦位置。
- **New Glenn** 取 [Blue Origin 的 7×2 双级方案](https://www.blueorigin.com/new-glenn)，以 [NG‑2](https://www.blueorigin.com/news/new-glenn-launches-nasa-escapade-lands-fully-reusable-booster) 发射状态为参考。约 98 高、7 米罩、七台 BE‑4 与两台 BE‑3U，四片活动控制面和六个收拢支撑位置。[Blue Origin 早期指南 Rev C 表 1‑1，第三方存档](https://yellowdragonblog.com/wp-content/uploads/2019/01/new_glenn_payload_users_guide_rev_c.pdf#page=18) 区分四片活动面与两片后部边条。该表的旧总高 96 及旧级长不用于 NG‑2。存档全文直连不稳定，前后翼面数量的证据强度不同，边条形状按示意处理。不引入 9×4、8.7 米罩或附加第三级。
- **长征五号** 锁定 [中国航天科技集团公布的 56.97 基线](https://www.spacechina.com/n25/n146/n238/n12985/c1043765/content.html)。芯一、芯二级直径 5，各两台主发动机，四个 3.35 液体助推器各两台。[国家航天局转载的遥三时期资料](https://www.cnsa.gov.cn/n6758968/n6758973/c6808556/content.html) 给出标准整流罩约 12.2 × 5.2。助推器长度和锥部偏心量没有从长征七号或长征五号 B 移植。后续长整流罩任务单列。
- **Ariane 64** 取 [ArianeGroup VA267 发射包第 4 页](https://www.ariane.group/app/uploads/2026/02/LAUNCH-KIT-VA267-EN_FINAL.pdf#page=4)，主级约 32，上面级约 9，四枚助推器 22 × 3.4，罩 20 × 5.4。[ArianeGroup 对这次发射的说明](https://www.ariane.group/en/news/next-ariane-6-launch-on-12-february-2026-why-you-definitely-should-not-miss-it/) 确认长罩整箭约 62。[厂商部件说明](https://www.ariane.group/en/space-transportation/ariane-6/) 给出两级均为下氢上氧，ULPM 全长为 12。图中将上面级的 9 作为外露部分，把 3 置于级间，再留 1 给适配器。这个分配是展示假设。旧 CNES 页面已转至导航页，档案转引 VA267 发射包的任务起飞质量约 800 t，未将旧构型表的 870 t 用于这次飞行。[VA271 的 P160C 对照](https://www.ariane.group/app/uploads/2026/11/launch-kit-va271-en_final_launch-24-nov.pdf#page=4) 明示固体发动机本体加长，助推器外包络仍为 22 × 3.4，不能靠外径判定批次。VA267 采用 P120C。

## 测量方法

在仓库根目录运行以下三项。第一项允许独立验证未导出的几何，第二项将当前源与下载 GLB 对照，第三项便于程序读取每组数值。可加 `--models=目录` 指定只读的候选 GLB 集。严格模式会在任何已编码约束不通过时返回非零。

```sh
node scripts/audit-launchers.mjs --source-only --strict
node scripts/audit-launchers.mjs --strict
node scripts/audit-launchers.mjs --json
```

1. 在未爆炸、无剖切的装配状态调用 `buildVehicleModel`。逐顶点乘世界矩阵，扣除仅供显示居中的根平移，按标称高度除以 8 换算。Y 轴正向指向箭尖。不能将旋转部件的局部包围盒直接变换后当成真实尺寸。
2. 取芯级直筒的截面，不把环箍、外部管线、栅格舵或尾翼算入筒径。按最近的芯级或助推器轴线归属下级发动机，避免误读 Falcon Heavy 的单芯 9 台和长征五号的芯级 2 台。分离接头两边的结构可以部分套合。
3. 喷管出口取实际网格的共面凸多边形，按分离轴定理检测相交。投影相交超过 0.1 mm 才记入。再沿每个三角形的边检查异面接触，要求喷管与各自安装盘相接，喷口、相邻贮箱和筒壁间没有意外接触。
4. 逐个 GLB 网格按层级遍历顺序核对部件标识、三角形索引、顶点数与变换后位置。同时核对 GLB 内嵌元数据与下载 JSON 中的构型和部件。容差衡量 Float32 导出前后的一致性。5 mm 的建模尺寸阈值和助推器长度 5 cm 的阈值只是在防止显示模型偏离选定值，不能据此声称原始参考资料具备相应测量精度。
5. 用 1 mm 数值容差检查三角形的边与面的相交或邻接。从芯一级的外壳出发查找相连网格，贮箱示意包络和固体分段不作跨部件连接路径。剖面包络上的细环连接到外壁，用于视觉定位。多个同材质的格栅杆可能合为一个网格，整体接触检查不单独认证每根杆的端部。仿真展示未验证发动机摆动、分离安全间隙或热防护能力。

## 同尺陈列与水平截线

[全列视图](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&axis=height) 采用十张正交投影。用 Blender Python 执行 `python scripts/render-fleet.py --series launchers` 和 `python scripts/render-fleet.py --series engines`。正视相机在 +Z，右为 +X，上为 +Y。512 × 2080 的有效高为 2,000 px，最上方和最下方留 40 px。箭尖取各自的档案高度，喷口共用零位。底视图从 −Y 朝 +Y 看，右为 +X，上为 +Z。底视的 640 × 640 画框按每型的外廓单独裁切，不能比较不同型号的直径。

[横切视图](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&axis=height&cut=1) 读取下载区同一对 GLB，不下载其他八型。橙线高度按米计，两幅横切图采用同一横纵比与网格间距，底视方向与上段一致。设三角形顶点为 a、b、c，水平面为 y = h。逐边在低端 ≤ h < 高端时插值得到 X、Z，再连接两个交点。略过共面片与退化线段。对距整厘米站位小于 0.01 mm 的高度顶点还原至该站位，避免单精度换算把出口唇缘分到平面两侧。

截线的 X 最大值与最小值之差为本层的投影总宽，包含助推器与管线。它与整机最大展宽、芯级直筒直径均可不同。以右侧的重型猎鹰为例，12 m 处约宽 12.13 m，最大展宽为 12.2 m。两型的 [60 m 截面](https://windscode.github.io/orbital-research/#/vehicles?exhibit=scale&axis=height&cut=1&level=60) 均宽 5.2 m。零位两型分别有 9、27 个喷口。上面级的真空发动机没有计入零位。

用 `node scripts/test-launcher-scale.mjs` 重新核验图像 Alpha 边缘、模型高度与部件索引。脚本以另一种循环顺序将全体三角形边投影到间隔 0.1 m 的偏置格点，核对 7,709 个高度的 X、Z 双向边界。零位的端点连通图给出 117 个闭环，均为度数为 2 的顶点所连。检查还覆盖 1,260 组分享状态、8,640 次光标取点和 30,696 行导出截线坐标。
