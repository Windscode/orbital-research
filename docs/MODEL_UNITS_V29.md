# 三维模型的坐标、参考长度和显示大小

打开[旅行者 1 号的主天线](https://windscode.github.io/orbital-research/#/vehicles?model=voyager-1&part=antenna)。沿反射面外缘量得直径 2.013 个坐标单位。此型每米对应 0.55 个单位，故模型采用的直径是 2.013 ÷ 0.55 = 3.66 m。任务简介写约 3.7 m，通信设计资料给出更具体的 3.66 m。这也是为什么换算后的有效数字应跟随资料。

换成另一艘飞行器，查看器会自动调节镜头距离。两面反射镜即使同样占满画框，口径仍可能不同。要量取真实比例，请展开下载区的“模型量尺”，对照完整档案中的同名记录。机构馆藏和外部下载文件另有各自的坐标约定。

## 怎样使用单位记录

[单位表](../research/model-units-v29.json) 以车辆 ID 为键。三维页、文章和[导出器](../scripts/export-models.mjs) 共用[同一个读数函数](../src/modelUnits.ts)。GLB 的默认场景根节点 `extras.coordinateScale` 与旁挂 JSON 的 `coordinateScale` 内容相同。GLB 内还保存相应构型资料和来源。glTF 使用米作为格式层面的场景长度单位，场景中的一个单位对应实物多长，要看本构型如何缩放。

本版 77 型中，15 型直接按米构造，43 型按整机比例缩放，8 型只有局部长度可换算，11 型未确认量尺。更换导出版本时，优先读取该文件内嵌的记录。

| 字段 | 读法 |
| --- | --- |
| `scope = model` | 整机使用统一坐标。若 `unitsPerMetre = 1`，坐标按米构造。其他正值说明构造时已缩放 |
| `scope = reference` | 只在 `local.reference` 所列的长度上使用 `local.unitsPerMetre`。整机的 `unitsPerMetre` 为空 |
| `scope = unknown` | 未确认统一换算。整机的 `unitsPerMetre` 为空，也没有局部换算 |
| `configuration` | 导出时的构型说明，取自该型的三维核验记录 |
| `basis` 与 `builder` | 选取的参考长度和本站实现所在文件。部分生成器还调用共用的坐标变换 |
| `sourceTitle` 与 `sourceUrl` | 可核对尺寸或构型的原始出处。来源不负责本站采用的展示缩放 |
| `limit` | 适用范围、简化与已知例外。表中的空值不能按 1 代入 |

设两个端点经过**完整节点变换**后在同一场景系内为 P、Q。先沿父节点链应用位移、旋转与缩放，再求两点间欧氏距离 d。使用统一坐标时，折算长度为 d ÷ `unitsPerMetre` 米。网页对较长小数只显示约数，计算时可取文件里的数值。

`physicalScaleKnown: false` 保留在每个下载记录上，表示没有对整件飞行器的全部实体尺寸、制造公差和安装位置做物理验证。单位换算只说明坐标怎样构造。热控薄膜、紧固件和传感器细部可能有意加粗或放大，许多位置由图片估计。几何层的 `height` 和 `diameter` 曾用于不同展示逻辑，不能跨型号当作实物尺寸。

## 可从网格复算的对照

- **同一件硬件可以有两种缩放。** 卡西尼组合中的惠更斯沿用 0.55 的整机换算。独立[惠更斯](https://windscode.github.io/orbital-research/#/vehicles?model=huygens&part=front-shield)采用 1.4。独立前盾外径 3.78 个坐标单位，换算为 2.70 m。把两个 GLB 原样叠放会引入比例差。
- **火箭的显示高度相同。** 十型沿用 8 个单位的全箭高度。令 H 为该构型采用的标称高度，生成器使用 8 / H 个坐标单位每米。例如 70 m 的猎鹰 9 与 18 m 的电子号，一个场景单位分别对应 8.75 和 2.25 m。长短整流罩或逃逸系统的差别应在选定构型后核对。
- **输入的单位也会改变。** 阿波罗登月舱图纸以英寸为基准，生成器先乘 0.0254，再乘 0.68。LAGEOS 1 的各距离以毫米输入，除以球半径 300 mm，每米对应 10 / 3 个坐标单位。该星直径 600 mm，归一化球直径为 2。
- **完整包围盒可能包含别的构件。** MAVEN 的光伏翼和端部磁传感器结构共同确定 11.43 m。只取名为 `solar` 的组会漏掉端部，只取整器外框又会算入更长的探针。火星快车的雷达天线也比两翼伸得更远。
- **外缘的定义会改变读数。** LRO 的三块刚性翼板总宽 4.2672 m。若把附在翼板上的示意网格线也包括在内，读数会大约多 16 mm。BepiColombo 的 MTM 板片外缘约 30.1336 m，若计入表层装饰，约为 30.1488 m。这里的毫米差别由模型绘制方式引起，不能解释为装配公差。
- **有些比例只在部件上成立。** [开普勒望远镜](https://windscode.github.io/orbital-research/#/vehicles?model=kepler&part=corrector)的入瞳直径 0.76 个单位对应 0.95 m，主镜 1.12 个单位对应 1.40 m。两个结果都是 0.8 个单位每米，仍不足以把此比例推广到外筒。鹊桥二号的两副天线也只给出口径参照。
- **另有刻意放大的局部。** 朱诺号整机每米采用 0.33 个模型单位，JunoCam 探测器平面与滤色条再放大 12 倍。这个放大有助于分辨色带，不能直接当作相机的真实焦面尺寸。

下载文件保留默认装配。切换任务构型、隐藏零件、剖切、拆分与改变相机只在查看器起作用。若在第三方软件测量，应先确认没有额外导入比例、自动重设模型大小或离散分解位移。

## 怎样检验一把尺能量到哪里

先选一个有资料的尺寸，再用另一个独立尺寸检验。下列试算展示当前网格的适用范围。试算所用的比例不能作为新的整机标定。

**先驱者十号的天线与电源。** 在[现有几何](../src/historicModels.ts)中，反射面口径为 2.74 个单位。沿独立磁强计臂的轴向，从杆根量到末端读作 6.60 − 0.83 = 5.77 个单位。[NASA SP-349](https://ntrs.nasa.gov/api/citations/20190002224/downloads/20190002224.pdf#page=56) 的约 6.6 m 从探测器中心量到传感器，两个起点不同。要检验口径比例能否推广，可改量同位素电源的圆柱外壳，不计六片散热片。模型圆柱半径 0.15 个单位。若按天线的局部换算，直径将是 0.30 m，而 [JPL 的电源说明](https://ntrs.nasa.gov/api/citations/19730011461/downloads/19730011461.pdf#page=63)记载直径约 16.4 cm。因此可以[数清两臂四台电源](https://windscode.github.io/orbital-research/#/vehicles?model=pioneer-10&part=service)，但不能按这个圆柱估算真实散热面积。

**隼鸟二号的翼展与返回舱。** [JAXA 总体图](https://www.isas.jaxa.jp/visit/pdf/jp/JP_Hayabusa2_1_2.pdf#page=9)标出 6 m 展开宽度，[再入舱图](https://www.hayabusa2.jaxa.jp/enjoy/material/press/Hayabusa2_Press_20210305_ver5_en2.pdf#page=19)给出约 400 mm 舱径。[模型](../src/spacecraftModels.ts)的 `solar` 组沿横向占 4.97 个单位，`payload` 内扁圆体直径 0.52 个单位。用翼展反推，舱径会得到 0.52 × 6 ÷ 4.97 ≈ 0.63 m。两者无法共用这把尺。另见[采样喇叭](https://windscode.github.io/orbital-research/#/vehicles?model=hayabusa2&part=instruments)，[样品研究指南](https://data.darts.isas.jaxa.jp/pub/curation/AO/guidebook/guidebook_AO2025.pdf#page=5)中的 1 m 指喇叭长度，不能解释成返回舱直径或喇叭口径。

**TESS 的展开宽度与成像区。** [研制阶段示图 2](https://ntrs.nasa.gov/api/citations/20160007929/downloads/20160007929.pdf#page=7)标出 3.9 m 展宽。若将这个设计值赋给[简化模型](../src/tessModel.ts)含边条的翼展 4.291 个单位，`focal-plane-ccd` 小方块的边长会得到 0.121 × 3.9 ÷ 4.291 ≈ 0.110 m。[TESS 成像文档](https://heasarc.gsfc.nasa.gov/docs/tess/telescope_information.html)给出的单片成像区边长为 2048 × 15 µm = 30.72 mm，另有同样大小的帧存储区。示意方块仅用于识别四片的排布，既不描绘封装也不划出成像区。[测光练习](https://windscode.github.io/orbital-research/#/research?view=tess)中的孔径由像元掩模定义。

**开普勒的镜面、太阳电池与像元。** 若将口径的 0.8 个单位每米用于[四块固定板](../src/scienceFlightModels.ts)，按板面自身的长宽相乘，总面积为 4 × 0.55 × 2.03 ÷ 0.8² ≈ 6.98 m²。即使不扣边框也小于 [JPL 给出的 10.2 m² 电池面积](https://www.jpl.nasa.gov/news/press_kits/Kepler-presskit-2-19-smfile.pdf#page=21)。在焦面上，同样的试算会把 `science-ccd` 方块换算成约 49 × 106 mm。实物单片共有 1044 × 2200 个物理像元，靠近串行寄存器的 20 行被遮光，感光区为 1024 × 2200。按 27 µm 像元间距，感光区约 27.65 × 59.4 mm。参见[仪器手册图 19 及说明](https://ntrs.nasa.gov/api/citations/20170008453/downloads/20170008453.pdf#page=42)。[K2 对读](https://windscode.github.io/orbital-research/#/research?view=k2-drift&lc=108605)使用目标像元表中的坐标，不能从这块示意板换算恒星位置。

## 怎样复核

运行 `node scripts/test-model-units.mjs`。脚本独立检查所有型号的单位表、原始资料链接、文章文字、GLB 元数据、旁挂记录和逐顶点几何。它还替有坐标换算的每型选择至少一段可复测长度，并检查未标定条目没有继承其他型号的换算。对天问一号，将天线顶点相对馈源轴投影，沿轴法面的最长半径求口径。单纯旋转整器不能改变这个值。具体选点见[独立检验脚本](../scripts/test-model-units.mjs)。检查中使用的浮点精度针对模型实现，不能解读为任务资料的误差界。

如果只更新已有模型的单位字段，先独立保存下载目录、文章档案、图版和图版清单。备份根目录下应保持原路径布局，包括 `public/models/`、`public/images/fleet-v26/`、`research/vehicles.json` 和 `research/fleet-renderings-v26.json`。用备份路径替换下列 `<backup>`。

1. `node scripts/verify-unit-migration.mjs <backup> --preview` 在内存中构造更新并核对旧文件。
2. `node scripts/export-models.mjs --units-only` 先预检整个批次，再写入根节点说明、旁挂记录与索引字节数，不重画缩图。
3. `node scripts/verify-unit-migration.mjs <backup>` 核对完整场景 JSON、二进制块和两套图像。除许可的单位字段外，首次更新只允许同步天问一号的旧说明。构型或原始来源发生其他变化时，改走正常导出。
4. `node scripts/test-model-units.mjs` 与 `node scripts/test-model-provenance.mjs` 检查当前构建器和全部来源记录。
5. 确认所有图形数据未变后，才用 `node scripts/test-fleet-portraits.mjs --record all` 刷新**整份 GLB** 的 SHA-256，再次执行第 3 项。若仅处理个别型号，导出时加 `--vehicle <id>`，重录时用 `--record <id>`。

初次迁移先处理已修订的 Landsat 1 及当时其余 76 型。迁移前后 25,571 个节点、24,465 个网格与 24,465 个材质定义一致，143,253,744 字节二进制内容和 154 张 WebP 逐字节相同。该批文件没有嵌入动画。检查涵盖整个场景 JSON，也会捕获动画或材质变化。这个结果仅描述首次单位迁移，后来单独重建的型号必须正常导出和重新制图。

修改网格时，使用 `node scripts/export-models.mjs --vehicle <id>`。正常导出与仅更新单位两条路径共用相同的元数据。检查缩图和重绘的图版，再单独登记该型。若该型另有同尺度图或特写，也要复查对应的测量与图像回归。
