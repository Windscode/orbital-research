# 2021 年 12 月 23 日火星磁场转向

2026-12-27 核对。入口为 `#/research?view=momag`。读到的是论文图表的秒级取样，原始磁强计能提供更高频率的数据。这里比较天问一号 MOMAG 在上游太阳风中的方向与 MAVEN MAG 在火星感应磁层中的方向，无法从两地的记录分离出全部空间梯度或重建三维磁层。

## 先看 165 秒与 244 秒各回答什么

[林仁桐、周静宜、黄狮勇等](https://doi.org/10.1038/s41467-026-76861-1)给出 2021-12-23 23:07:45 UTC 的上游转向时刻。MAVEN 随后进入更易受地壳场影响的区段。从约 23:10:30 起，含地壳场和不含地壳场的模拟有了不同的变化趋势。观测只能给出约 **165 秒的调整时间下限**。[武汉大学团队解读](https://news.whu.edu.cn/info/1015/501507.htm)也明确了这一下限。

若另选稳态参照，可以提出可检验的判据。计算 MAVEN 在 MSE 坐标系中的方位与作者参照值之差。只查转向后相邻有效记录由正变为非正的时刻，排除跳过缺测的连线和 ±180° 折返。两条混合模拟在转向初期还有一次反向穿越。将它计为“恢复”会得到接近 1 秒的误判。第一次向下穿越也不代表此后一直处于稳态。

| 图 2d 参照 | 相邻实测时刻，UTC | 残差，度 | 到整秒 | 含传播修正 |
| --- | --- | --- | ---: | ---: |
| 稳态经验模型 | 23:11:48.486 → 23:11:49.487 | +4.002 → −3.342 | 约 244 s | 约 255 s |
| 不含地壳场的模拟 | 23:11:51.486 → 23:11:52.487 | +0.685 → −3.466 | 约 247 s | 约 258 s |
| 含地壳场的模拟 | 本段未见正向残差回落过零 | — | — | — |

取含过零的后一条记录并按论文报到整秒，不内插虚假的精确零点。表中时间是对作者处理方式的复现。模型和模拟是作者随图提供的曲线，本站没有重新运行三维模型。**两个整秒估计给出了不同假设下的结果，不构成观测误差范围。**

论文讨论部分式（3）按指定的 X 方向和传播路径取差。以火星半径 3390 km、两段距离 2.13 和 0.36 个火星半径、两段质子速度 339 km/s 和 123 km/s 估计

```text
Δt = (2.13 × 3390) / 339 − (0.36 × 3390) / 123 ≈ 11.378 s
```

速度来自更早的 21:20–22:20 和 22:50–23:00 UTC，计算假设环境变化不大。按作者的整秒口径给未修正的 244 和 247 秒各加约 11 秒。勾选修正不会移动原始时刻、曲线或白色光标。论文提及的 168 秒属于 **2021-11-16 氧离子羽流事件**，不用于此处的磁场计时。

## 谁的时钟，谁的方向

### 1. 原始附表与行号

[出版方论文页](https://www.nature.com/articles/s41467-026-76861-1)与 [PMC 收录页](https://pmc.ncbi.nlm.nih.gov/articles/PMC13494003/)均列出 Source Data。脚本读取后者公开的 [1,070,950 字节 ZIP](https://pmc-oa-opendata.s3.amazonaws.com/PMC13494003.1/41467_2026_76861_MOESM3_ESM.zip)。原 ZIP、原表和论文图均不随站点分发。

| ZIP 内路径 `Source Data/` | 读取的内容 | 校核 |
| --- | --- | --- |
| Figure_1a.csv、Figure_1h.csv | 轨道投影及 Y、Z 分量 | 分别验证各表的 ρ 与 √(Y² + Z²) 一致。表中无逐行时标，未据行号插入轨道位置。 |
| Figure_1b.csv、Figure_1c.csv | 更长窗口的三轴分量 | 以时间戳查找图 2 的公共区间，两星各有 781 条逐分量及缺测一致。 |
| Figure_2a.csv、Figure_2b.csv | 天问一号和 MAVEN 的 782 个时间戳与三轴分量 | Unix 秒转换为相对于事件起点的整数毫秒，分别保留两个时轴。 |
| Figure_2c.csv | MSO 方位角及两条模拟角度 | 保留表头供复核，计算器直接使用 2a、2b 的分量。 |
| Figure_2d.csv | MSE 观测、经验模型、含地壳场模拟、无地壳场模拟 | 用重算角度检验观测列，保留三个参照的原时序。 |
| Figure_2e.csv | 观测与三个参照的方位差 | 核对逐点数值、缺口以及首次回落过零的相邻时刻。 |

行号均从数据首行计 1，CSV 表头不计入。2a 从 23:02:00.879 至 23:15:01.879 UTC。2b 从 23:01:59.490 至 23:15:00.485 UTC，2c–e 的时间列均与 2b 相同。2a 第 132–133、159–161、491–493、522–524 行缺三分量，共 11 条。

### 2. MSO 与 MSE

MSO 的 +X 指向太阳。正视 YZ 平面，+Z 向上，+Y 向右。顺时针方位角以度表示，规约到 [0, 360)。设 α 为天问方位、β 为 MAVEN 方位。

```text
α = atan2(By_TW, Bz_TW)
β = atan2(By_MV, Bz_MV)
E = −Vsw × B_TW
```

若太阳风沿 −X，则在 MSO 中 +Z_MSE 与 E 同向，方位为 α − 90°。MAVEN 在 MSE 中的方位为 β − α + 90°。角度残差取 [−180°, 180°) 的有向短弧。By、Bz 同时为零时角度未定义。在轨数据的微小投影会放大方向噪声，示意箭头仅画方向，不把箭长解释成场强。

测试采用另一种算法。用 `(0, −Bz_TW, By_TW)` 的单位向量作为 +Z_MSE，取该方向叉乘 +X 作为 +Y_MSE。将 MAVEN 实测三轴磁场分别投影到两个轴，最后计算 atan2。对 771 组有效记录，两种计算相差不足 2 × 10⁻¹⁰ 度。

### 3. 表头的独立核查

图 2c 的两个观测列依次名为 `CA_MSO_MVN` 和 `CA_MSO_TW1`。按上述定义，第一行天问一号的方位为 297.037777905°，MAVEN 为 287.966115371°。按名字对应的两列恰好相反。用全部 771 行共同有效的记录进行比较，按表头对应的均方根差为 30.73725088°。交叉比较时，天问逐行对应前一列，MAVEN 对应后一列，原始表上最大残差小于 7 × 10⁻¹³ 度。

脚本还试了 Y、Z 两种顺序和各自正负号组合，共八个统一的角度约定。对同一组记录，没有一种能在沿用表头身份时复现这两列。结果保存在 JSON 的 `checks.axisTestRmsDeg_direct_crossed`。这只报告哈希锁定的图 2c CSV 列序现象。[Crossmark](https://crossmark.crossref.org/dialog/?doi=10.1038%2Fs41467-026-76861-1)查询时显示文献为当前版本，Crossref 元数据中也未见更正关联。没有据此断言论文插图、观测归属或物理结论有误。

### 4. 真正按采样时刻配对

先找离每个 MAVEN 时间戳最近的天问时间戳，再检查对应向量是否缺失。首个 MAVEN 时刻早于 2a 窗口的起点，最近天问记录晚 1389 ms。其余 781 条最近记录晚 389–394 ms，第一条天问记录被用到两次，最后一条天问记录未被选中。不插值，不越过缺测寻找别的有效值。两星在空间上不共址，这一步也未估计传播延迟。

在全精度附表中，这种方法复现图 2d 的 771 个有效角和全部 11 个缺口，并复现图 2e 三个残差序列。本站静态阅读了[作者在 Zenodo 发布的 MATLAB 绘图脚本](https://doi.org/10.5281/zenodo.21768250)。其中 `code_Figure_2.m` 绘制预计算变量，未提供完整的原始配对过程。最近时刻法是可复现该文件的一种解，不能由相合断定作者程序采用了同一实现。

切换“相同行号”时，天问样本比同行 MAVEN 晚 1389–1394 ms。保持图 2d 的参照不变，只重配观测，在 767 个共同有效点上 MSE 观测方位的均方根差为 3.09847246°，最大差约 28.8941°。经验参照的首个回落区间变为 +209.487 至 +210.487 秒。这个例子说明过零判据对配对敏感，不能代替完整模型重算。

## 数据编码和重跑

```text
原始 ZIP SHA-256  6be961e9edede985976cdfbe0a2a76344c4eff987a3a6dea58d58f2a6f4242da
本站 JSON SHA-256 bc98f27b774664122d34c85887355bc57c5e9da794f9ed307f852ac894216e9d
```

转换只需 Python 3.10 及以上标准库。脚本验证原 ZIP 的长度、SHA-256、9 张表的列名、行数、时间间隔、缺口和计算结果。各 CSV 的摘要在 JSON 的 `source.csvSha256` 中。输出为 69,593 字节的 UTF-8 JSON。全站只在进入专题后请求此文件。

```sh
python public/repro/momag.py --check public/data/momag/event.json
python public/repro/momag.py --source 41467_2026_76861_MOESM3_ESM.zip --output event.json
node scripts/test-momag.mjs
```

首条命令在线读取 PMC 对象，已有原件时可追加 `--source` 离线复核。第二条从本地原件生成独立副本。第三条独立检验在站数据、计算、时间区间、缺测与 URL 状态。

每个数组开头是天问相对起点的毫秒、三个千分之一 nT 量级的整数分量。其后为 MAVEN 毫秒和三个百分之一 nT 量级的整数，除以 100 后按 IEEE 754 单精度还原，逐分量与附表相差不足 10⁻¹² nT。最后是图 2d 四个角度的百万分之一度整数，空缺保留为 null。网页复算与源角度列之间最大的舍入差约为 5 × 10⁻⁷ 度。这些误差只描述压缩和数值变换，不能解释成真实磁场测量精度。

| 地址 | 复查内容 |
| --- | --- |
| `#/research?view=momag` | MAVEN 第 356 条，23:07:54.488 UTC，天问第 355 条晚 391 ms。MSE 方位约 149.837°。 |
| `#/research?view=momag&row=493` | 上游缺测，MAVEN 的 MSO 方位仍约 261.617°。 |
| `#/research?view=momag&row=591` | 经验曲线过零后的首个样本。 |
| `#/research?view=momag&row=594&ref=nocf&corr=1` | 无地壳场模拟，传播修正后约 258 秒。 |
| `#/research?view=momag&pair=row&row=557` | 仅配对方式改变时的过零差别。 |

## 署名

- Rentong Lin, Jingyi Zhou, Shiyong Huang, Zhigang Yuan, Yuming Wang, Honghong Wu, Kui Jiang, Sibo Xu, Zhuxuan Zou, Zhenpeng Su, Tielong Zhang, Yue Dong, Qiyang Xiong and Huxing Huang (2026). [Induced magnetosphere of Mars responds fast to interplanetary magnetic field rotation](https://doi.org/10.1038/s41467-026-76861-1). *Nature Communications* **17**, 8727，2026-08-19 发表。论文和本文所用的 Source Data © The Author(s) 2026，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本站抽取 12 月事件，核对原始附表，转换时间与分量，量化参照角并重绘。没有转发整包、论文原图或作者代码。
- 感谢天问一号 MOMAG 和 MAVEN MAG 团队。仪器资料见[中国科大团队](https://space.ustc.edu.cn/dreams/tw1_momag/index.php?language=1&sr=1)、[LASP 的 MAG 介绍](https://lasp.colorado.edu/maven/science/instrument-package/mag/)及 [MAVEN MAG L2 目录](https://lasp.colorado.edu/maven/sdc/public/data/sci/mag/l2/)。这里使用论文附表，无需执行团队网站上的序列化文件。
- Yuming Wang 等（2023）[The Mars Orbiter Magnetometer of Tianwen-1: In-flight Performance and First Science Results](https://doi.org/10.26464/epp2023028)。
- Zhuxuan Zou 等（2023）[In-flight Calibration of the Magnetometer on the Mars Orbiter of Tianwen-1](https://doi.org/10.1007/s11431-023-2401-2)。
- Guoqiang Wang 等（2024）[Calibration of the zero offset of the Fluxgate Magnetometer on board the Tianwen-1 orbiter in the Martian Magnetosheath](https://doi.org/10.1029/2023JA031757)。
