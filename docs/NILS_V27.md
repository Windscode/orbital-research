# 嫦娥六号 NILS　从符合计数到氢负离子估计

复核于 2026-12-27。入口 `#/research?view=nils`。程序与数据只在访问专题时请求。主要读数由浏览器在当前行重算，Python 给出的七行参考值只供独立验收。

## 三个可以直接比较的量

- `#/research?view=nils&energy=46&mass=1` 对应站内情报的 8.5 eV 例子。含表头的原文件第 48 行，即从零编号的 E46，共 8,517 次符合。M01 有 2,619 次，占 30.75%。M63 有 244 次。四分量模型的 H⁻ 最优解在零边界，近似 90% 区间为 0–10.51 次。单个质量道的占比不能解释为物种丰度。
- `#/research?view=nils&energy=25&mass=8` 对应 [Wieser 等，2025，图 6](https://doi.org/10.1038/s43247-025-02399-7)。CSV 标为 189 eV，程序用 188.595624 eV。原始行和 374，剔除 M63 的一次事件后保留 373。v3 条件响应给出电子 336.734、H⁻ 35.583、O⁻ 0.683、偶然符合 0 次。四分量泊松偏差 33.540。固定 H⁻ 为零并重新优化其他分量，偏差增加 41.297。
- `#/research?view=nils&prefix=17` 的图 6 对读实验只改变电子响应前 17 道的相对形状，得到 H⁻ 40.007 次，区间 27.725–54.530 次。它只在对读区生效。主谱图及通量区始终使用 v3 标定。

## 为何照着公开程序算，仍和论文图 6 有差别

[DiVA 公开 PDF 第 6 页](https://www.diva-portal.org/smash/get/diva2:2041006/FULLTEXT01.pdf#page=6)保存了坐标刻度、空心点和响应曲线的矢量路径。程序检测纵轴五个十进对数主刻度，以质量轴 M00 至 M62 的跨度求每道间距。图中 15 个非零观测点还原成整数后，位置和读数都与 v3 的 E25 一致。连续数值与最近整数最大差 0.01112 次。另核对[第二版](https://doi.org/10.5878/npy0-t504)的 E25，M00–M02 为 17、89、63，第三版为 24、111、86。两版不可混用。

电子线在 M08 与 M01 的高度比，图中约为 0.01851，第三版程序约为 0.02490。这个比率消除了电子总数的影响。取图中前 17 个连续顶点的高度分布，保留 v3 在这 17 道的总概率和 M17 以后的全部响应，分别复算。电子曲线在 M17 未保留独立顶点，此后不作插值或外推。

| E25 试验 | H⁻ 计数 | 近似 90% 区间 | 泊松偏差 |
| --- | ---: | ---: | ---: |
| 第三版全部响应 | 35.58 | 23.56–49.85 | 33.54 |
| 电子前 10 道改用图中相对形状 | 39.37 | 27.06–53.92 | 37.01 |
| 电子前 17 道改用图中相对形状 | 40.01 | 27.72–54.53 | 36.73 |
| 论文图 6 图注 | 约 40 | 约 28–54 | 未在图注列出 |

电子响应的这项变化足以使估计靠近论文图注。第三版原样的偏差更小。对读实验既不证明修改后标定更准，也无法判定作者内部使用的具体版本。图中虚线已经过绘图变换，逆向读取有量化误差。仅发布归一化的短段读数、校验值和方法，未复制图版。

## 标定、分箱与拟合

仪器论文 [Canu-Blot 等，2025](https://doi.org/10.1007/s11214-025-01162-w) 图 6–8 与 §4.6 描述选能器、30 mm 飞行时间单元及质量道。三维入口可从 `#/vehicles?model=change-6&part=nils` 进入。公开的 [SND 第三版](https://researchdata.se/en/catalogue/dataset/2024-442/3) 已把时间和视向累加，仅保留 48 个能档和各 64 个质量道。全表 58,510 次，M63 合计 977 次，其余 57,533 次入拟合。

1. 读取 [README](https://api.researchdata.se/dataset/2024-442/3/file/documentation/README.txt) 和 [第三版程序包](https://api.researchdata.se/dataset/2024-442/3/file/documentation/nils_analysis.zip)。脚本核对 SHA-256 后只解析数值常量和无对象的 NumPy 数组，不安装或运行归档中的软件。
2. 在 `calibration.py` 读取 E、ETOF 与效率表。将 3–1,600 ns 上的 5,000 个等距采样点按 `min(63, (floor(t / 1600 × 65536) × ETOF) >> 18)` 分箱。`get_mass_functions.py` 中生效的电子响应先在时间轴上求值，再按质量道求和。氢和氧的响应直接在整数道求值。偶然符合采用均匀响应。
3. 按 `decompose_mass_spectrum.py` 第 265–268 行剔除合并溢出道 M63，再在余下 63 道内逐分量归一化。M63 仍保留于原文件、矩阵和整行占比。质量道随能量改变对应的时间范围，不能把道号读成原子质量单位。
4. 设独立观测为 yⱼ，分量响应 fₖⱼ 归一到 1，模型均值 μⱼ = Σ θₖ fₖⱼ，全部 θₖ ≥ 0。最小化泊松偏差 D = 2 Σ [μⱼ − yⱼ + yⱼ ln(yⱼ / μⱼ)]，其中零计数道贡献 2 μⱼ。浏览器逐分量在非负区间用带区间保护的牛顿法求根，Python 使用 SciPy L-BFGS-B 独立求解。
5. 固定 H⁻ 计数，重新优化其余三个分量。按观测论文式 9 取 D − Dmin ≤ 2.705543454 的范围。此处沿用一个自由度的渐近 χ² 近似，未传播标定及拟合函数的不确定性，低计数和非负边界会影响覆盖率。文中式 8 的灵敏度阈值另需蒙特卡罗估计。未借此推算发现显著性、太阳风入射通量或反向散射产额。

## 三种累积时间口径

程序 `get_fluxes.py` 取高能标称仰角 −70° 至 −5°，得到方向 4、5、6、7、12、13、14、15。八项速度定义几何因子之和为 0.000642429978 cm² sr。按仪器论文式 74 和 77 及 `counts_to_physical.py`，微分数通量 J = C / (2 E η Σ tᵢG₀ᵢ)。E 用 eV，η 为起始与终止探测效率的乘积。系数 2 转换两种几何因子定义，与方向数无关。

| 口径 | 每方向时长 | 八方向合计 | E25 的 J，cm⁻² s⁻¹ sr⁻¹ eV⁻¹ |
| --- | --- | ---: | ---: |
| 程序平均 | 171 × 31.25 ms | 42.75000 s | 2452.32 |
| 逐方向加权 | 各自样本数 × 31.25 ms | 42.84375 s | 2448.05 |
| 按说明均摊 | 43.3 s / 8 | 43.30000 s | 2421.17 |

第二、三行是敏感性对照。包内 `elev_step.npy` 有 2,742 个方向编号，八方向共 1,371 个。逐方向加权假设每项都完整包含该能档。README 标注 172 次扫描及每档 43.3 s，若按 172 × 8 × 31.25 ms 得 43.0 s。缺少逐个能档的有效时长，不能强制统一这几项。仪器论文式 20 仅给出高于 60 eV 的近似角度修正，低能端不作角度外推。

## 可重复检查

把原 [CSV](https://api.researchdata.se/dataset/2024-442/3/file/data/nils_exm_matrix_surface.csv)、README.txt、nils_analysis.zip 以及论文 FULLTEXT01.pdf 放在同一个工作目录。使用 Python 3.12 或以上、NumPy、SciPy 和 PyMuPDF。命令行示例假定两个脚本也置于工作目录。

```sh
python nils_spectrum.py --out recomputed --all
python nils_figure6.py FULLTEXT01.pdf --out recomputed/figure6-v27.json
python nils_spectrum.py --curve recomputed/figure6-v27.json --prefix 17
```

站点代码在 `src/nils/`，复算脚本在 `public/repro/`，表位于 `public/data/change6-nils/`。仓库根目录执行 `node scripts/test-nils-spectrum.mjs` 检查 48 档拟合、3,072 个飞行时间区间、模板归一化、似然区间、来源哈希、对照形状、交互链接和情报读数。复算环境使用 NumPy 2.5.5、SciPy 1.18.1。跨平台二进制的末位可受数学库影响，先比较归一化和数值公差。本站发布文件使用以下字节指纹。

| 文件 | SHA-256 |
| --- | --- |
| nils_exm_matrix_surface.csv | `7c079dab71dace9ac5eae37f1ef4646e4687e291d8fbc8d426cf0cef51bbc0ef` |
| README.txt | `8c57ee806ae4e87c00d8f6e0fb8c4b5a2e7438c1be56fefdcba596d62f3a0a7d` |
| nils_analysis.zip | `85fd9dbefc3016cd79ecdd6afda0072da0e19d34655a118d8455e49971ac3a8e` |
| FULLTEXT01.pdf | `3cf9f07aefc0d00946053c34db793b971ea5486ce19bec6112435ccad2606e5d` |
| response-v27.bin | `23c6570cdcc351f389c19891af75bf8a6a08873731c52868dfffa2cda513158e` |

## 署名与再利用

- Martin Wieser、Aibing Zhang，瑞典空间物理研究所与中国科学院国家空间科学中心，2025，第 3 版，[DOI 10.5878/v4sy-3t95](https://doi.org/10.5878/v4sy-3t95)。原始公开 CSV 保持不变。基于该表的派生数据、拟合结果和图表沿用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)，需署名、标注改动、限非商业用途，改编后以相同许可分享。
- R. Canu-Blot 与 M. Wieser，NILS v3 处理程序（[Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0)）。本站独立实现读取和求解，根据公开常量计算条件响应。原程序包仅提供来源链接。
- Wieser 等，2025，*Direct observations of negative ions on the Lunar surface by Chang'E-6*，图 6，[DOI 10.1038/s43247-025-02399-7](https://doi.org/10.1038/s43247-025-02399-7)，原论文与单独的短段读图数值采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。图形与 SND 计数混合后得到的实验结果按上述非商业同协议共享条件发布。没有转载论文版面、照片或软件安装包。
