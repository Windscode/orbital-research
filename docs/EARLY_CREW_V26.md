# 早期载人飞船 · 构型与尺寸复核

与[现代型号复核](./MODERN_CREW_V26.md)共用逐点测量与 GLB 验证。执行 `node scripts/test-crew-models.mjs`。未另列尺寸的仪表、喷口轴线、舱门或支架均按公开参考图近似。每型使用各自的展示比例，测量时先换回米。

## Gemini VIII · 双子座 8 号

选取 [1966 年 3 月 16 日接近阿金纳目标 5003](https://www.nasa.gov/mission/gemini-viii/)的飞船。发射头罩和火箭端接合环已分离，定位杆已伸出。+Y 朝前，+Z 是手册 TY，+X 是 RX。从机头看、舱门向上时 RX 在左。每米折合 1.23 展示单位。

### 结构基准面

麦克唐纳[《SEDR 300 第二卷》图 2-3、2-4](https://www.ibiblio.org/apollo/Documents/GeminiManualVol2.pdf#page=21)列明交会型飞船站位，图中的 Z 坐标以英寸计。在显示坐标中，Y = (Z − 103.44) × 0.0254 m。手册版本晚于本次飞行，特定装载和任务差异另以 [MSC-G-R-66-4 任务报告](https://apollojournals.org/alsj/43455667-Gemini-Program-Mission-Report-Gemini-Viii.pdf#page=45)为准。

| 部位 | Z 站位或数值 | 量取说明 |
| --- | --- | --- |
| 火箭接合面 | 13.44 in | 直径 120 in。按手册第 2-19 页的 1.5 in 分离带取在轨端点 14.94 in |
| 设备段 | 14.94 → 66.74 in | 圆锥外形沿用手册适配段两端 120 与 88.30 in 的线性渐变 |
| 制动段 | 66.74 → 103.44 in | 四台固体制动火箭分置十字梁四区，三条拉带跨过与乘员舱相接的环面 |
| 乘员舱 | 103.44 → 173.97 in | 热盾直径 90 in，按手册 2-14 页球面半径 144 in 建浅球冠 |
| 再入姿控段 | 173.97 → 191.97 in | 外径 38.66 in，内设两套独立的 RCS |
| 交会回收段 | 191.97 → 233.97 in | 前缘直径 32.30 in，顶部伸出定位杆。目标端的导向锥和锁钩不在飞船上 |

手册分别给出发射基准长 226.84 in 和在轨基准长 219.03 in，后者相当于 5.563362 m。天线伸出量按同卷图 13-2 估读，计入后模型长约 5.82 m。[任务新闻资料第 71 页](https://ntrs.nasa.gov/api/citations/19660026037/downloads/19660026037.pdf#page=71)另列概略值 18 ft 5 in，未标明同一组端点。[双子座 1 号报告第 19 页](https://ntrs.nasa.gov/api/citations/19670095753/downloads/19670095753.pdf#page=19)中的 226.67 in 属另一飞行器。

### 任务专用设备

- [报告图 3.1-5、3.1-6](https://apollojournals.org/alsj/43455667-Gemini-Program-Mission-Report-Gemini-Viii.pdf#page=64)区分后部十六台在轨姿控机动推力器与前部两环各八台返回姿控推力器。发生异常的是 OAMS 8 号。图中单列其工位，不根据失控录像反推喷流或电气故障。详见 [NASA 回顾](https://www.nasa.gov/missions/gemini/gemini-viii/geminis-first-docking-turns-to-wild-ride-in-orbit/)及报告第 5 节。
- 按[报告表 3.1-I 和图 3.1-9、3.1-10](https://apollojournals.org/alsj/43455667-Gemini-Program-Mission-Report-Gemini-Viii.pdf#page=68)布置握杆、系绳环、粘扣片和背包封盖。[新闻资料第 42–43 页](https://ntrs.nasa.gov/api/citations/19660026037/downloads/19660026037.pdf#page=42)给出支持背包 26 × 21 × 17 in。出舱计划未执行，模型保持收纳。
- 手册第 2-14 页区分带凸筋的 René 41 合金护板和鼻部的平滑铍护板。按第 13 节区分三处接合座、交会雷达的三收一发、伞舱和定位杆。座椅与面板按报告图 3.1-8 复原功能位置。燃料电池按两组各三堆布置，另据报告 §3.1.2.7 加入 OAMS 储备燃料箱。测试逐三角面检查 15 个近球形或圆头圆柱形容器的几何净空，不据此推算容量。


## Mercury-Atlas 6 · Friendship 7

[约翰·格伦于 1962 年 2 月 20 日绕地球飞行三圈](https://www.nasa.gov/mission/mercury-atlas-6-friendship-7/)。取入轨后、制动前的观察状态。+Y 朝天线罩，与座椅前视方向一致。+Z 为 TY，+X 为航天员右侧 RX。速度方向需要轨道和姿态数据另外确定。每米折合 1.79 展示单位。

### 轴向校准

麦克唐纳[《SEDR 104-3》图 1-3、1-4](https://reentrygame.com/officialManuals/MercuryFamiliarizationManual20May1962.pdf#page=11)为三圈轨道构型的结构依据。取锥体下缘站位 104.50 为轴向零点，Y = (Z − 104.50) × 0.0254 m。采用 1962 年 5 月修订版的通用结构。实际飞行中的例外以 [NASA 任务记录](https://www.nasa.gov/missions/project-mercury/mercury-atlas-6/)和[格伦本人报告](https://ntrs.nasa.gov/api/citations/19620007576/downloads/19620007576.pdf)为准。

| 部分 | 站位与尺寸 | 核查口径 |
| --- | --- | --- |
| 制动包末端 | Z77.50 | 以固定带中心连接件末端量取 |
| 乘员舱锥段 | Z104.50 → Z161.71 | 宽端直径 74.50 in。带有曲面外窗，进出舱门在右侧 |
| 回收舱 | Z161.71 → Z184.57 | 直径 32 in。主伞、备用伞在右侧，回收设备在左侧 |
| 天线罩 | Z184.57 → Z209.07 | 介质窗宽 8 in。罩端设置减速伞、翻板、地平扫描器和中心柱 |
| 在轨基准长度 | 131.57 in | 约 3.342 m。中心柱超出端面约 0.10 m 为估计，含凸件包络约 3.442 m |

[NASA 简述](https://www.nasa.gov/image-article/mercury-spacecraft/)另列舱体约 2 m、塔长约 5.8 m，未标注相同端点。锥段加回收舱的站位差为 80.07 in，约 2.03 m。完整在轨飞船另外包含制动包和天线罩。逃逸塔已抛离。

### 可复核的差异

- 按 [NASA 气动热研究附录 B](https://ntrs.nasa.gov/api/citations/19670020040/downloads/19670020040.pdf#page=27)采用 80 in 球半径的钝端，在主几何曲面上逐点检验。缓冲裙收在热盾和舱体之间。MA-6 飞行中出现热盾固定夹信号异常，任务决定保留制动包进入再入阶段。后来确认是错误信号，模型没有把热盾画成已经脱离。
- [手册图 7-1、8-1](https://reentrygame.com/officialManuals/MercuryFamiliarizationManual20May1962.pdf#page=220)区分三台已用于分离的顺向小火箭、三台带金属喷管罩的固体制动火箭和三条包带。保护罩会在制动点火时打开。制动包当时尚未点火，切换内部显示可看见喷管。
- [格伦报告第 6–7 页](https://ntrs.nasa.gov/api/citations/19620007576/downloads/19620007576.pdf#page=6)明确两套独立姿控供应共 18 个喷口。按手册图 4-13 及第 4-31、4-32 节，12 个属自动系统、6 个属手动系统。回收舱每 90° 一组，负责俯仰或偏航。滚转喷口在热盾边缘。半环贮箱轮廓、接管和喷口方向按图近似，氦瓶按 265 in³ 理想球容积取半径。
- [潜望镜见手册第 12 节](https://reentrygame.com/officialManuals/MercuryFamiliarizationManual20May1962.pdf#page=355)。按图 1-3 取 Z138.80、侧投影相对横向 14.5°，验证物镜筒轴线。伸出长度、座椅弯曲形状和仪表布置由装配图估读，未模拟实际观测视场或姿态。
