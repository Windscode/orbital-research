# 用链接复核工程实例

在工具与数据的「工程实例」中，调整读数后选择「复制试算链接」。没有试算控件的实例也能用「复制实例链接」分享当前步骤。浏览器未授权写入剪贴板时，页面会显示并选中一条可手动复制的地址。

## 从卡西尼的一列开始

打开 [第 512 行、第 511 列的未标定读数](https://windscode.github.io/orbital-research/#/resources?bench=jpl-vicar&step=operation&row=512&col=511&mode=dn&raw=1)。在画面上按左右方向键逐列移动，上下键切换取样行，Home 和 End 到首末列，回车或空格在 DN 和 I/F 间切换。取样行选择框和列滑块也可独立操作。全图可见，能逐列复核的剖面只有第 256、512 和 768 行。点选画面会吸附到最近的剖面。

本例使用卡西尼 ISS 广角相机的 `W1866600688_1`。图像按归档行列顺序排列，第一行在上方。行列从 1 开始，完整 IMG 文件内的字节偏移从 0 开始。这里的行列属于相机影像，不能直接当作行星表面经纬度。

| 文件 | VICAR 内标与读法 | 当前像元 |
| --- | --- | --- |
| [原片](../public/data/software-v25/W1866600688_1.IMG) | 文本头 3144 B，二进制头 1 条，每条 1048 B。每行跳过 24 B 前缀，取无符号单字节 | 540254 B，`FF`，255 DN |
| [标定片](../public/data/software-v25/W1866600688_1_CALIB.IMG) | 文本头 4096 B，二进制头 1 条，每条 4096 B。无行前缀，取 RIEEE 小端 32 位浮点 | 2103288 B，`D7 DC 9A 3E`，约 0.3024661243 I/F |

计算偏移的通式为 `LBLSIZE + (NLB + 行号 − 1) × RECSIZE + NBB + (列号 − 1) × 每样本字节数`。影像均为单波段、无压缩的 BSQ 文件。单字节 DN 无字节序问题。原片外标给出 TABLE 转换，单凭 255 不能判定探测器饱和。

[标定片的 PDS3 外标](../public/data/software-v25/W1866600688_1_CALIB.LBL)给出 `^IMAGE` 第 2 条和 `FILE_RECORDS=1025`。实际长度为 4,202,496 B，即 1026 条。采用 VICAR 内标 `NLB=1`，第一行从第 3 条开始，恰好读出 1024 行。页面显示的 I/F 保留[剖面表](../public/data/software-v25/cassini-frame.json)的九位小数，避免再次舍入改变末位。小数位数不代表测量精度。

展开核对面板不会自动下载两份 IMG。点击「读取两份 IMG 核对」才读取约 5.28 MB 原件。程序解析文件内标并检查尺寸，随后从当前偏移读取原始字节。DN 要求相同，I/F 与表值的绝对差必须不超过 5.01 × 10⁻¹⁰。核验限于当前像元。切换读数可以继续使用本页已读入的原件。网络中断后可手动重试，复算另见 [read_observations.py](../public/data/software-v25/read_observations.py)。

## 试算地址

入口为 `#/resources?bench=实例编号`。所有实例均支持 `step=operation` 和 `step=check`，默认输入步骤省略。复制链接会显式写出各项数值和模式。前四组还支持 `raw=1`，展开公开原件说明或文件文本。关闭展开项时省略该参数。

| 实例编号 | 参数和允许范围 | 默认读数 |
| --- | --- | --- |
| `jpl-vicar`、`rms-opus` | `row` 为 256、512、768，`col` 为 1–1024，`mode` 为 dn 或 iof | 512 行，512 列，iof |
| `gaia-archive`、`cds-aladin`、`stilts` | `record` 为 1–756，`cut` 为 0.5、1、2 mas/yr | 第 500 条，1 mas/yr |
| `pynastran` | `thickness` 为 1–5 mm，步长 0.1 mm | 2 mm |
| `rebound-nbody` | `periods` 为 1、5、10、25、50，单位为 2π | 50 |
| `spiceypy`、`cosmographia`、`lroc-quickmap`、`moon-data-cn` | `sample` 为月轨段起点后 0–7200 s。仅 spiceypy 另有 `contact`，0、1、2 依次为首条亮边、圆心、完整圆面 | 3600 s，圆心 |
| `jmars`、`mars-ode` | `scene` 为 0–4，`x` 为 0–240，`y` 为 0–180 | 第 1 景，(120, 90) |
| `ilrs-edc` | 下里站标准点 `point` 为 1–5 | 第 1 窗 |
| `nasa-ion` | `capacity` 为 0–600 MB，步长 5 MB | 300 MB |
| `ansys-stk` | `mast` 为 2–60 m，步长 2 m | 8 m |
| `comsol-multiphysics` | `cycles` 为 1–12 圈 | 6 圈 |

[星表第 1 条](https://windscode.github.io/orbital-research/#/resources?bench=gaia-archive&record=1&cut=0.5&raw=1)对应[固定的 Gaia DR3 查询结果](../public/data/software-v25/gaia-m67-dr3.csv)第 2 行。首行为字段名。改变自行圈选半径不重排记录。0.5 mas/yr 时应有 459 条落入圈内。赤经、赤纬为 ICRS 坐标。交叉匹配请按文本读取 `source_id`，避免 18 位编号被浮点数截断。地址记录的是这份归档的序号，更新归档时必须保留对应顺序或迁移旧编号。

THEMIS 的横纵坐标是本站公共投影格网上从 0 开始的索引，向东和向南递增。各景原件的行列从 1 开始，按[投影映射](../src/themis/brightness.ts)另算。切换过境日期保留格网位置。

## 返回与隐私

站内修改参数使用 `history.replaceState`，拖动不会插入一串浏览历史。打开软件档案再返回、刷新或使用浏览器前进后退时，按当前地址恢复公开读数。站内切换实例保留目录的任务、搜索、筛选和对照上下文，并清除旧实例的步骤与读数。越界、重复或不合规的参数只让对应字段回到默认值。

「复制」从站点路径重新构造地址。分享内容只取实例编号、步骤及该实例允许的公开参数，排除目录搜索、筛选、临时输入、文件名、阅读队列、笔记、弹层和历史状态。直接复制浏览器地址栏可能包含站内搜索条件。分享前请使用实例内的复制按钮。

## 维护与复核

运行 `node scripts/test-workbench-links.mjs`。脚本离线检查实例切换、非法值、归档返回、键盘定位、原件偏移、全部剖面与星表记录。运行 `node scripts/test-industry-software-v25.mjs` 和 `node scripts/test-software-cases.mjs` 可复查文件摘要、外标与教学样件。网址取值范围集中在 [benchAddress.ts](../src/field/benchAddress.ts)，VICAR 文件解析见 [vicar.ts](../src/field/vicar.ts)。
