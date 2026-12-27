# 两包温度记录能排除哪些热导

[打开实验](https://windscode.github.io/orbital-research/#/project?section=thermal-inference) · [核对接收队列](https://windscode.github.io/orbital-research/#/project?section=reception&show=a&step=360&record=4) · [阅读三步推导](https://windscode.github.io/orbital-research/#/research?guide=inverse) · [独立 Python 程序](../public/repro/thermal_inference.py)

这次试验提出两个可分开检查的问题。第一，能否凭一组被舍入的温度确定热导和加热功率？第二，即使测温时刻用错，能否找到符合所有读数的参数？

## 在浏览器里试五次

默认地面站天线高 8 m，仰角门限 6°，净速率 128 kbit/s。保持这些条件不变。

| 读数与选择 | 可以保留的热导 G，单位 W/K | 观察 |
| --- | --- | --- |
| [第 4 包，A 端，0.5 K](https://windscode.github.io/orbital-research/#/project?section=thermal-inference&packets=4) | 0.10–8.00 | 13 s 读得 317.0 K。调整功率后，每档热导都能符合这个读数。 |
| [再加入第 6 包](https://windscode.github.io/orbital-research/#/project?section=thermal-inference&packets=46) | 1.44–3.68 与 5.35–8.00 | 第 21 秒 A 端为 320.5 K。试选 2、4、6 W/K，只有中间那次不成立。 |
| [第 4、6 包，同时读 A 和 B](https://windscode.github.io/orbital-research/#/project?section=thermal-inference&packets=46&sensor=AB) | 1.92–2.12 | B 端两个读数为 304.0 和 308.5 K，较大的热导分支消失。 |
| [全部收齐记录，两路，0.1 K](https://windscode.github.io/orbital-research/#/project?section=thermal-inference&packets=all&sensor=AB&q=0.1) | 2.00 | 只剩一个网格点。功率仍可从约 79.96274 到 80.06317 W 变化。 |
| [只用第 4 包，两路，0.5 K，误用收齐时刻](https://windscode.github.io/orbital-research/#/project?section=thermal-inference&packets=4&sensor=AB&at=received) | 0.88–1.03 | 同一包按采样时刻给出 1.85–2.20。两个不相交的范围都能各自解释温度。 |

![两份温度记录的中心线与两段公共区间](../public/images/thermal-inference/branches.svg)

图中橙色实线与白色虚线分别表示在某一档热导下，让 13 秒、21 秒的 A 端温度等于**示值中心**所需的功率。每条中心线都有由温度分度决定的宽度。青色区域是两条带的交集。它分两支。低热导支有 225 档，功率上下限约为 75.6192 和 91.7987 W。高热导支有 266 档，功率上下限约为 99.2315 和 107.3013 W。每个点还须满足本档的功率区间。这两个外包范围内部不能任意搭配 G 和 P。

两支的成因可由极限情形理解。热导很大时，两端接近同温，平均温升主要由累计加热决定。热导较小时，A 会独自保留更多能量，停止加热后仍需时间分给 B。改变热导会同时影响加热期的温差和关机后的衰减速度。对只取这两个时刻的 A 端，两个效应可以相互补偿。若同时量到 B 端，平均温升就能直接约束输入功率。

## 前向模型

A、B 初温均为 300 K，各有热容 C = 50 J/K。A 端在最初 18 秒以 80 W 加热。两端之间按 G = 2 W/K 线性传热。没有外部热损失。用 u = min(t,18 s) 表示截至 t 的加热时间。

~~~text
C · dT_A/dt = P(t) − G (T_A − T_B)
C · dT_B/dt =        G (T_A − T_B)
(T_A + T_B)/2 − 300 K = Pu / (2C)
T_A − T_B = P/(2G) · [1 − exp(−2Gu/C)] · exp[−2G(t−u)/C]
~~~

相加得到平均温升，相减得到温差的一阶方程。浏览器用 expm1 计算加热初期的小差量。停止加热时两节点储能共增加 1,440 J，之后温差按 12.5 秒时间常数衰减。[两节点解析计算](../src/inference/thermal.ts)与[后向欧拉步进实验](https://windscode.github.io/orbital-research/#/project?section=architecture-study&stage=heat)采用相同热容和标称热导。这里另加 18 秒时的停机事件，不能拿持续加热 30 秒的末值直接核对。

## 回传和时标

复用[地面接收的合成剖面、有限队列和建链规则](../src/relay/ground.ts)。0 至 36 秒内有八次计划采样。每份记录为 48,000 B。假设两个温度值包含在完整记录内，不做残包解码。

| 包 | 采样 s | 收齐 s | 收齐减采样 s | A 与 B 的地面读数 K，分度 0.5 K |
| --- | ---: | ---: | ---: | --- |
| 1 | 1 | 13.1 | 12.1 | 301.5 / 300.0 |
| 2 | 5 | 16.1 | 11.1 | 307.5 / 300.5 |
| 3 | 9 | 19.1 | 10.1 | 312.5 / 302.0 |
| 4 | 13 | 22.1 | 9.1 | 317.0 / 304.0 |
| 5 | 17 | 25.1 | 8.1 | 321.0 / 306.0 |
| 6 | 21 | 28.1 | 7.1 | 320.5 / 308.5 |
| 7 | 25 | 31.1 | 6.1 | 319.0 / 310.0 |
| 8 | 29 | — | — | 只收到 25,600 B，温度留空 |

在第 4 包的错时刻试验中，温升之和约为 21 K。这意味着累计输入约 1,050 J。按 13 秒估计功率约 80.8 W，按 22.1 秒解释时加热已经停止，只能除以 18 秒，得到约 58.3 W。此时要保留约 13 K 的温差，较小的热导反而更合适。用更多记录可以暴露这个矛盾。选择第 4 和第 6 包的 A 端，误用收齐时刻时，最好的最大偏差仍约 1.8589 K，大于 0.25 K。

导出的 CSV 每包一行。时间从试验起点算起，空单元格表示未收齐、未选用或没有可用读数。两路温度即便没有全部用于此次拟合，也保留已收齐的原读数。参考文件中另有发射端八次读数，用于验证合成过程。网页不会把第八次参考温度补入残包。改变站高、码率或发射机供电会重新计算收齐时间和可用记录。供电开关仅指发射机。

## 区间如何求出

固定一档 G，使用单位功率计算第 i 个温升响应 fᵢ，单位 K/W。所有采样均晚于 0，fᵢ 为正。温度示值减初温为 dᵢ，分度为 q。采用闭区间保守处理半格端点。

~~~text
(dᵢ − q/2)/fᵢ ≤ P ≤ (dᵢ + q/2)/fᵢ
~~~

把所有区间再与 [40,120] W 取交。G 从 0.10 到 8.00 W/K 每次增加 0.01。791 档均独立判定，分支端点只对当前网格有效。未证明相邻可行点之间处处可行。8.00 是人为设定的上限。

把 q/2 一般化为误差限 e，可以求出使所有区间刚有交点的最小 e。在实轴上，有限个闭区间两两相交就有公共交集。要求任意一个下界都不超过任意一个上界，有

~~~text
e(G) = max {
  0,
  maxᵢ (dᵢ − 120 fᵢ),
  maxᵢ (40 fᵢ − dᵢ),
  maxᵢⱼ |dᵢ fⱼ − dⱼ fᵢ| / (fᵢ + fⱼ)
}
~~~

在具体某档停下时，图中的橙点与温度曲线使用令最大绝对偏差最小的功率。旁边显示的是全网格中使读数落在半格内的所有解，不随试选热导而缩小。只有一份读数时，多组参数可获得相同的零偏差。自动定位保留最先遇到的一组。数值显示经过舍入，判定使用舍入前的值。

## 如何复算

在仓库根目录执行以下命令。Python 只需标准库，网页测试使用仓库锁定的 Node.js 依赖。

~~~bash
python public/repro/thermal_inference.py --check public/data/thermal-inference/control.json
node scripts/test-thermal-inference.mjs
~~~

[Python 程序](../public/repro/thermal_inference.py)以 0.01 秒步长独立积分两节点方程，停机时截断加热段，并通过误差限二分检查可行性。[控制表](../public/data/thermal-inference/control.json)含 18 个参考时刻，60 种组合中共有 18 种无解，全部发生在错误时标下。仍有 12 种用错时刻的组合能拟合。[网页回归](../scripts/test-thermal-inference.mjs)检验 47,460 个参数判定、逐个功率端点、守恒与衰减、150 个链接往返、残包空值及 10 种页面渲染。图版可用 `node scripts/render-thermal-plate.mjs --write` 重新生成。

### 工程适用范围

[个人项目核对范围](../research/project-inference-review-v29.json)涵盖热网络交换与接收记录。网站独立构造此次反演，未运行 UE，没有使用私有输入或实飞数据。两节点模型中等效热导与材料本身的导热系数不同。实际接触压力和连接细节会改变传热，还需考虑材料热容、辐射、建模误差、偏置与传感器自身的时间常数。分度区间只描述这一种舍入过程，不能作统计置信区间或飞行鉴定。

- [ECSS 热数学模型定义](https://ecss.nl/item/?glossary_id=145)说明热容节点与导热、辐射网络的表示方法。
- [NASA Small Spacecraft Thermal Control §7.2.3](https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/)讨论接触导热与螺栓连接。本文的 G 没有取自该指南的具体接头。
- [JCGM 100:2008 F.2.2.1](https://www.bipm.org/documents/20126/2071204/JCGM_100_2008_E.pdf/cb0ef43f-baa5-11cf-3f85-4dcd86f77bd6#page=76)介绍数字示值的分辨力及不确定度。这里只取半格界，未引入分布。
