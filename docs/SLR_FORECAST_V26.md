# LAGEOS-1 激光测距与轨道预报复核

专题入口为 `#/research?view=slr-forecast&station=simosato&point=3`。日期固定为 2026 年 12 月 1 日 UTC。原实验和专题都使用一基点号，共用三站的四份原始观测。

## 可以从这些记录得出什么

同一条双程光时观测换用两份不同的预报，单程残差会改变。以日本下里站为例，与观测头相符的 HTS 预报在五个标准点上得到 +6.054、+5.407、+4.687、+3.704、+2.845 m。统一换成较晚的 SGF 33501 后得到 +0.086 至 +0.114 m。两列相减时，实测光时项完全抵消。差异同时包含预报产品和生成时间的变化，这一组数据不能把两种因素分开。

下表是各自弧段内的等权算术均值，符号为观测减计算。多列出的小数用于复算。三站的时段和仰角不同，这些数字不能用来排列测站精度。

|观测文件与标准点数|测站给出的标识|本次选用的主预报|H5 逐项结论|主预报均值 / m|SGF 33501 均值 / m|
|---|---|---|---|---:|---:|
|[下里 SISL 7838 · 5 点](https://edc.dgfi.tum.de/en/data/npt2/1186419/)|`1 26 112900 HTS 33301`|[HTS 33301](https://edc.dgfi.tum.de/en/data/cpf2/466061/)|5 项相符|+4.53939|+0.10039|
|[筑波 TKBL 7306 · 6 点](https://edc.dgfi.tum.de/en/data/npt2/1186399/)|`1 26 120112 dgf 33402`|[DGF 33402](https://edc.dgfi.tum.de/en/data/cpf2/466282/)|起点为 113000，仅作候选|+0.07236|+0.17345|
|[格林贝尔特 GODL 7105 · 11 点](https://edc.dgfi.tum.de/en/data/npt2/1186330/)|`1 26 112900 SGF 08341`|[SGF 33401](https://edc.dgfi.tum.de/en/data/cpf2/466105/)|序号为 33401，仅作候选|−0.07580|−0.05951|

[CRD 2.01 §1.5](https://ilrs.gsfc.nasa.gov/docs/2026/crd_v2.01e5.pdf) 规定核对类型、年份、起始月日时、提供方及序号。起点取 CPF H2，生成时间另取 H1。序号按 H1 的日序号乘 100 再加子序号，格式化为五位。只对提供方忽略大小写，不擅改 08341 或把 120112 改成生成时间。HTS 的五项吻合支持识别测站所引原报，但无法排除测站实时使用的局部修正。

[SGF 33501](https://edc.dgfi.tum.de/en/data/cpf2/466319/) 于 12 月 1 日 02 时 UTC 生成，H2 自 11 月 30 日 00 时起，覆盖三站且在三次观测前已生成。只把它用作共同替代预报。HTS 33301、DGF 33402、SGF 33401 分别于 11 月 29 日 12 时、11 月 30 日 15 时、11 月 30 日 02 时生成。SGF 的 EDC 来件文件名用生成日期，公开归档名用较早一天的起始日期。四个记录页上各抽取 59 行 H1 / H2 / H5 / H9 / 10，以字段序列核对，均见于相应完整原件。计算用[完整 CPF 归档](https://edc.dgfi.tum.de/pub/slr/cpf_predicts_v2/2026/lageos1/)，不以记录页的首尾节选插值。

## 第 3 个标准点的计算

下里标准点原件第 19 行记录地面发射历元 46013.5587118 秒，即 12:46:53.5587118 UTC。双程光时 0.048637824673 s 已含台站系统延迟改正。CRD H4 表示大气和质心尚未改正，双程码为 2，记录 11 的事件码为地面发射。取 (c=299792458) m/s。

|运算|单程米|
|---|---:|
|观测光时乘 c/2|7290626.505246|
|发射瞬间站至预报质心的斜距|7290645.016825|
|观测减上述瞬时斜距|−18.511579|
|由瞬时斜距换到双程几何均值|+26.930575|
|扣除光学大气延迟|−3.981393|
|扣除单极引力延迟|−0.007316|
|加回台站对应的反射器至质心改正|+0.245300|
|扣除 −11.0 mm 的台站偏差|+0.011000|
|按未舍入值合计 O − C|+4.686588|

[CPF 2.00](https://ilrs.gsfc.nasa.gov/docs/2026/cpf_2.00h-3.pdf) 的 H2 表明四份轨迹均给出地心、地固、卫星质心的 XYZ。使用记录 10 的米制坐标，插值时刻位于第 5、6 项之间。Python 采用直接的 10 点拉格朗日公式。TypeScript 在等距节点上采用重心形式，节点恰好命中时直接读取。DGF 的间距为 60 秒，其余为 300 秒。

将发射时刻固定为 t，在反射时刻的地固轴上统一表示两个地面端点。卫星位置取 s(t + u)，地面发射端用 Rz(−ωu)g，接收端用 Rz(+ωv)g，ω 取 7.292115 × 10⁻⁵ rad/s。u、v 为上行和下行秒数。这样已经包含光传播期间的地球转动。台站在约 50 ms 内的局部位移忽略。站心天顶向量随地面端一起旋转。

每程距离 l、光学大气改正 A、引力改正 G 与质心改正 D 给出新的 (l + A + G − D)/c。两程均从瞬时斜距除以光速起算，迭代五次。地球单极引力改正采用 2GM/c² × ln[(r₁ + r₂ + l)/(r₁ + r₂ − l)]，GM 取 3.986004418 × 10¹⁴ m³/s，r₁、r₂ 为端点地心距。参考 [IERS 2010 第 11 章](https://iers-conventions.obspm.fr/content/chapter11/tn36_c11.pdf)。最后按单程符号扣除站偏差 B，得到 c × (观测双程秒数 − u − v) / 2 − B。

本点上行约 24.318921 ms，下行 24.318873 ms。单用相邻两点线性插值会使 O − C 改变约 +30.484 km。由 10 点换成 8 点则只变 +3.46 mm。两种计算都没有引入独立的精密轨道，不能以插值阶数的差估计轨道绝对误差。

## 测站、气象和质心

|站与生效历元|SLRF2020 解|地面标志至光学参考点 XYZ / m|目标改正 / mm|DHF 51 偏差 / mm|
|---|---|---|---:|---:|
|SISL 78383603 · 16:096:29558|A04|0，0，0|245.3|−11.0|
|TKBL 73069301 · 24:001:00000|A02|0，0，0|255.2|−13.3|
|GODL 71050725 · 20:236:07858|A02|+0.5252，−2.3878，+1.9695|246.0|−3.5|

- [SLRF2020 2026-02-05](https://ilrs.gsfc.nasa.gov/docs/2026/SLRF2020_POS+VEL_2026.02.05.snx) 的 SOLUTION/EPOCHS 选取生效段，SOLUTION/ESTIMATE 的 STAX / Y / Z 和 VELX / Y / Z 从 2015 年元旦按 365.25 天一年外推。筑波的 A02 为震后分段，三轴速度所列标准差均为 0.5 m/年。不把这些占位量当作精密速度或据此计算置信区间。
- [ILRS 光学参考点定义](https://ilrs.gsfc.nasa.gov/network/site_information/index.html) 与 [XYZ 偏心表](https://edc.dgfi.tum.de/media/docs/slrecc.260527.ILRS.xyz.snx) 用八位站号、系统号和占用号匹配。当日格林贝尔特偏心向量长约 3.139 m，省略它会使第 3 点的 O − C 改变 −1.696 m。使用 GRS80 椭球求高程和当地天顶。
- 依 [IERS 2010 第 7 章](https://iers-conventions.obspm.fr/content/chapter7/tn36_c7.pdf)，固体潮只取第一步日月二、三阶同相弹性项，保留瞬时潮中的永久项以配合无潮框架。[ERFA](https://github.com/liberfa/erfa/tree/master/src) 的 epv00、moon98、c2t06a 生成每个事件的日月地固向量，压缩至整数米。TT 取 UTC + 69.184 秒，太阳位置以 TT 近似 TDB，UT1 近似 UTC，极移为零。
- 大气输入为 CRD 20 的 hPa、K、相对湿度百分数。发射时刻线性插值，端点外沿用最近记录。格林贝尔特最后一个标准点超出气象时段约 0.00046 s，下里末次单发超出约 0.319 s。采用 [CIPM-2007 附录 A1](https://www.nist.gov/system/files/documents/calibrations/CIPM-2007.pdf) 的水面饱和水汽压近似，低于零度处仍按过冷水面处理。[Mendes–Pavlis 2004](https://ilrs.gsfc.nasa.gov/docs/2004/2004GL020308.pdf) 给出 532 nm 光学天顶群延迟，[FCULa](https://ilrs.gsfc.nasa.gov/docs/2001GL014394.pdf) 映射至各程仰角。另以 [Orekit 的 IERS 算例](https://www.orekit.org/site-orekit-latest/xref-test/org/orekit/models/earth/troposphere/MendesPavlisModelTest.html) 复核 38° 的 3.136995 m。
- [2026-05-27 DHF](https://ilrs.gsfc.nasa.gov/docs/2026/ILRS_Data_Handling_File_20260527.snx) 的 MODEL/RANGE_BIAS 取 L51 后两位 51，R 项从单程观测中扣除。对当日三站未另施时偏。筑波另列 E / NSP，表示应估计偏差，本例未拟合。
- 质心数值来自 [IGN 2026-01-12 模型](https://datos-geodesia.ign.es/SLR/centre_of_mass_models/models/com6.260112.tar.gz) 的 `com/com_lg1.dat`，按日期、站号与波长读取。CPF H5 是近似偏移，未重复使用。DHF 提及的 [2023-11-28 旧包](https://datos-geodesia.ign.es/SLR/centre_of_mass_models/models/com.231128.tar.gz) 中，另两站数值相同。旧包的日志和 systems.dat 提及筑波，但当版 LAGEOS-1 表没有 7306。采用 [EDC 现列模型](https://edc.dgfi.tum.de/en/ilrs-ac/)，不宣称重现 ILRS 正式解。模型出处为 [Rodríguez、Otsubo 与 Appleby，2019](https://doi.org/10.1007/s00190-019-01315-0)。

尚未覆盖完整地球定向、潮汐频率项、海潮和气压负荷、震后形变、台站时钟与光学设备的残余偏差。每个标准点只约束视线方向的组合量，无法同时分解这些误差与卫星三维轨道误差。

## 89 次单发如何核对

[下里单发原件](https://edc.dgfi.tum.de/en/data/frd2/1169452/) 与标准点有相同的 H2、H5、波长和历元类型。按照 [ILRS 的标准点规定](https://ilrs.gsfc.nasa.gov/data_and_products/data/npt/np_algo_amendment2012.html) 及本文件的 120 秒组宽，以 UTC 零点为基准，按左闭右开窗口分组。五组计数和各标准点的发射历元均能逐条对应。

|窗口起点 UTC|条数|减均值 RMS / mm|拟合斜率 / (mm/s)|去局部直线 RMS / mm|站方组内 RMS / mm|
|---|---:|---:|---:|---:|---:|
|12:42:00|2|114.50|未拟合|未拟合|20.99|
|12:44:00|4|190.38|−5.91|4.79|19.94|
|12:46:00|18|103.46|−6.98|17.47|18.59|
|12:48:00|29|230.83|−8.16|14.93|18.29|
|12:50:00|36|195.24|−8.21|20.80|20.69|

对 HTS 单发 O − C 和日内时刻各自减去组内均值，得 y 和 x。拟合斜率为 Σxy/Σx²。去趋势散布为平方和 Σ(y − 斜率 × x)² 除以 N 再开方，用于描述现有样本。第一窗只有两个点，拟合直线会用完两个自由度，因此省略。站方 RMS 则取记录 11 的第 8 列，以皮秒乘 c/2 换至毫米。站方筛选、趋势函数与分母口径没有在这批原件中完全公开，局部拟合只供对照。

## 可重复性与复查

在仓库根目录执行以下命令。第一条无需 Python，第二条只用标准库，第三至第四条从完整原件提取。完整复算测试使用 Python 3.14 与 pyerfa 2.0.1.5。

```text
node scripts/test-slr-forecast.mjs
python public/repro/slr_forecast.py --light --check
python -m pip install pyerfa
python public/repro/slr_forecast.py --cache slr-cache --check
```

单独下载脚本和 `forecast.json` 后，可在同一目录运行 `python slr_forecast.py --light --data forecast.json --out rebuilt`。仅下载脚本也能在安装 pyerfa 后执行 `python slr_forecast.py --cache slr-cache --out from-source`。

- `public/data/slr-forecast/forecast.json` 保留源文件链接、校验值、头段、时标、行号、原始光时字符串、气象、台站与日月向量及居中插值所需的 XYZ 段。四份 CPF 分别保留 14、21、16、65 行。输入约 30 KB，结果 CSV 按需下载。
- `public/data/slr-forecast/events.csv` 共 111 行数据。按 station、crd_type、point 对应单一事件。11 为标准点，10 为单发。变体列为变体 O − C 减基线 O − C。表中最后两列留空表示该行不拟合。
- 脚本完整模式对 13 个原件校验 SHA-256。CRD 从同仓库的实验档案或 EDC 数据段取出，换行统一为 LF。其余文件按原始字节验证。两份 IGN 压缩包仅解析指定表，不解包到磁盘或执行其中的程序。
- 逐条比较 Python 的直接拉格朗日法与 TypeScript 的重心插值法。检查每个标准点与单发的两种预报、各改正项、双程光时、五种敏感性试算、组内拟合和链接点号。2 × 10⁻⁷ m 是计算交叉检查的绝对容限，不能解释为观测精度。

资料由 ILRS 测站、预报中心、EUROLAS 数据中心、IGN 和所列研究人员提供。页面的近似计算与图表由本站生成。
