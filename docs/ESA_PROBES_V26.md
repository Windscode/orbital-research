# 罗塞塔号与金星快车的结构和指向复核

复核日期 2026-12-26。两型均为本站独立绘制的教学模型。长度在各自机体坐标系下按米构造，导出的 GLB 仍为归一化展示，每米对应 0.55 个展示单位。整体居中后原点会移动。角度和向量保留的位数供复算比对，不能当作测量精度。

## 如何复算

[脚本](../public/repro/esa_probe_frames.py) 列出 ESA SPICE 的 14 个文件名、长度和 SHA-256。首次从 [ESA 数据目录](https://spiftp.esac.esa.int/data/SPICE/) 下载约 83 MB，脚本逐个校验本地缓存，遇到与记录不符的文件就停止。仓库只存放[抽取的参考点与方向](../research/esa-probe-frames-v26.json)。更换内核版本须重新核对几何、历元和参考系。

```sh
python -m pip install spiceypy==8.4.0 numpy==2.5.5
python public/repro/esa_probe_frames.py --cache kernels --download --check research/esa-probe-frames-v26.json
node scripts/test-esa-probes.mjs
```

已有缓存可省略 `--download`。需要另存逐点结果时加 `--output checked.json`。Node 测试无需联网，逐一检查 24 组装配、来源、导出的 GLB 变换与顶点和两型标尺。检查翼角点时从每块板的几何中面取四角，再通过机体组的逆世界变换还原结构坐标。

两型都令机体 +Y 指向正侧太阳翼，+Z 对应科学载荷方向。为从展示坐标 +Y 正视翼面，设太阳翼正面在机体 XZ 平面中从 +X 转向 +Z 的角度为 α。绕机体旋转后的展示坐标依次为 `(Y, X cosα + Z sinα, X sinα − Z cosα)`，再作统一缩放和平移。两个任务的零位法向均为机体 +X。局部驱动轴的正向不同，不能直接在两型之间复制转角符号。

## 罗塞塔号

取 2014-11-12 08:30:00 UTC，即[菲莱释放](https://blogs.esa.int/rosetta/2014/11/13/philaes-landing-through-rosettas-eye/)前约五分钟。采用 [ROS_V38.TF](https://spiftp.esac.esa.int/data/SPICE/ROSETTA/kernels/fk/ROS_V38.TF)、[ROS_STRUCT_V8.BSP](https://spiftp.esac.esa.int/data/SPICE/ROSETTA/kernels/spk/ROS_STRUCT_V8.BSP) 和 [太阳翼 CK](https://spiftp.esac.esa.int/data/SPICE/ROSETTA/kernels/ck/ROS_SA_2014_V0048.BC)。位置以 `ROS_SPACECRAFT` 为坐标系，观察者 −226000 为发射接口处的结构参考点，几何校正用 `NONE`。SPICE 的千米乘 1000 后得到米。

### 尺寸的两个口径

[ESA 概览](https://www.esa.int/Science_Exploration/Space_Science/Rosetta/The_Rosetta_orbiter)给出约 32 m 翼展和 2.8 × 2.1 × 2.0 m 平台。结构核的箱体角点横向为 ±1.05 和 ±1.00 m，轴向 z 从 0.08 到 2.655 m，即箱体面间距 2.575 m。模型按这些平面做外壳，外置仪器、隔热层、接口环单列。

| 结构点 | 编号 | X / m | Y / m | Z / m |
| --- | ---: | ---: | ---: | ---: |
| +Y 翼 C2 | −226012 | −0.8204122191 | 16.287 | 1.9944719082 |
| −Y 翼 C3 | −226023 | −0.8204122191 | −16.287 | 1.9944719082 |
| +Y 翼 C3 | −226013 | 0.8204122191 | 16.287 | 0.4549280918 |
| −Y 翼 C2 | −226022 | 0.8204122191 | −16.287 | 0.4549280918 |

两翼的编号绕行方向相反。沿同一侧母线，C2 对 C3，间距为 32.574 m，换算到展示模型为 17.9157。两端都取 C2 会多跨板宽 2.25 m，算得对角线约 32.652 m。每翼根部 Y 为 ±1.927 m，外缘与根部间距 14.36 m。矩形包络面积约 32.31 m²，包含板缝和边框。每翼五块板，表面电池格只是纹理示意。

两翼法向均为 (0.6842416962, 0, 0.7292553059)。以各翼零位的局部 +Y 为旋转正轴，正侧指向机体 −Y，负侧指向机体 +Y。两翼局部转角依次为 +46.824° 和 −46.824°。另由[高增益天线 CK](https://spiftp.esac.esa.int/data/SPICE/ROSETTA/kernels/ck/ROS_HGA_2014_V0045.BC)得到 `ROS_HGA` 的 +Z 轴 (0.389105565, 0.418868664, 0.820454692)，2.2 m 口面中心约在 (3.317031, 0.062830, −0.355921) m。结构点 −226070 是转轴处参考点，不能拿它替代口面中心 −226075。

### 拆开后可以核查的关系

- [坐标技术说明第 9.2 节](https://spiftp.esac.esa.int/data/ANCDR/ROSETTA/doc/RO-DSS-TN-1081.PDF#page=32)给出推进器布置。按 12 对冗余喷口表现，其中 16 个斜置、8 个轴向，喷嘴尺寸和安装点作了简化。主箱体内两个贮箱和承力杆的间隙不供装配检查。
- [OSIRIS 团队论文](https://psaftp.esac.esa.int/pub/mirror/INTERNATIONAL-ROSETTA-MISSION/OSINAC/RO-X-OSINAC-3-CR2-CRUISE2-V1.4/DOCUMENT/OSIRIS_SSR/OSIRIS_SSR.PDF#page=5)图 1、8、14 对照 −X 安装面和两种遮光罩，广角相机可数出 17 片消光叶片。用结构核入瞳的横向坐标约束镜筒位置，未按入瞳 Z 值推断外壳长度。[MIRO 手册](https://psaftp.esac.esa.int/pub/mirror/INTERNATIONAL-ROSETTA-MISSION/MIRO/RO-C-MIRO-3-ESC4-67P-V3.0/DOCUMENT/USER_MANUAL.PDF#page=23)给出 30 cm 主镜。载荷盖、光路和附属箱体省略内部细节。
- [RPC-LAP 论文](https://psaftp.esac.esa.int/pub/mirror/INTERNATIONAL-ROSETTA-MISSION/RPCMIP/RO-C-RPCMIP-RPCLAP-5-ESC3-V1.0/DOCUMENT/ERIKSSON2007A.PDF#page=8)描述两根伸杆和直径 5 cm 球形探头。按 [伸杆 CK](https://spiftp.esac.esa.int/data/SPICE/ROSETTA/kernels/ck/ROS_LBOOM_V0.BC) 与结构核，两球心距离 4.930891 m。一侧共架四个 MIP 电极，另一侧共架两个磁强计。论文表 II 的 LAP2 横坐标符号与结构核有出入。若取正 2.48 m，仅 X 分量相对 −1.221 m 铰点就超过 3.7 m，明显大于约 1.62 m 杆长，采用结构核的 −2.484157 m。
- [分离前姿态核](https://spiftp.esac.esa.int/data/SPICE/ROSETTA/kernels/ck/LATT_ROS2LDR_PRESEP_V1_0.BC)给出菲莱 +Z 在母船机体系的方向 (−0.043619005, 0, 0.999048238)。[着陆器位置核](https://spiftp.esac.esa.int/data/SPICE/ROSETTA/kernels/spk/LORB_ROS_SC_PRESEP_V1_0.BSP)的观察者是 −226，不能把 (−0.869, 0, 1.326) m 直接加到 −226000 的结构点。保留局部姿态和七个 CIVA-P 镜头的局部位置及朝向，安装间隙和折叠支腿采用示意。切换分离后隐藏整个 `philae` 组，留下 `payload` 组的[分离支座](https://link.springer.com/article/10.1007/s11214-006-9138-2)，其余几何仍在参考历元。

## 金星快车

### 安装面、名义波束和校正轴

按 [VEX_V11.TF](https://spiftp.esac.esa.int/data/SPICE/VENUS-EXPRESS/kernels/fk/VEX_V11.TF) 的 High Gain Antennas 节，`VEX_HGA1` 与 `VEX_HGA2` 的 +Z 为指向参考轴。取 `VEX_SPACECRAFT` 为共同坐标系。下表单位向量中的 +Z 分量同号。

| 天线 | 机体安装面 | 名义轴 | 固定安装偏差校正后的轴 |
| --- | --- | --- | --- |
| HGA1，直径 1.3 m | +X | (+0.9961946981, 0, +0.0871557427) | (+0.9961307414, −0.0024340013, +0.0878499958) |
| HGA2，直径 0.3 m | +Z | (−0.9961946981, 0, +0.0871557427) | (−0.9960672733, +0.0022625181, +0.0885712595) |

主天线由 +X 朝 +Z 偏 5°，辅助天线由 −X 朝 +Z 偏 5°。名义轴点积为 `−cos²(5°) + sin²(5°) = −0.984807753012`，夹角 170°。若仅看安装面的法向会误判成 90°。

坐标核的 `TKFRAME` 用 1、2、3 轴顺序，角度分别为 (−1.58705, −84.95813, +1.58091)° 和 (+1.46328, +84.91692, +1.45753)°。以 `pxform(天线框架, 'VEX_SPACECRAFT', et)` 的第三列作比较，点积 −0.984437753612，夹角 169.878646252°。测试另用 Three.js 主动旋转矩阵按 `Rx(−a) Ry(−b) Rz(−c)` 作用于 (0, 0, 1) 复算，两者相符。

模型用名义轴安排反射面和馈源。主天线背架接在 +X 侧，偏馈的 HGA2 支架从 +Z 甲板伸出。反射面口沿位置、深度与馈源偏置仅用于说明结构。坐标核明确缺少相配的天线仪器核。用这些轴无法独立标定波束峰值、增益方向图或无线电掩星时的链路损失。

### 保留和舍弃的尺寸

- [ESA 运行资料](https://www.esa.int/Enabling_Support/Operations/Venus_Express_operations)给出 8 m 翼展，对应 4.4 展示单位。机体采用[ESA 规格表](https://www.esa.int/Science_Exploration/Space_Science/Venus_Express/The_spacecraft)的 1.5 × 1.8 × 1.4 m。[系统设计报告](https://sci.esa.int/documents/34571/36233/1567256526094-SivacWeb.pdf)另有 1.7 × 1.7 × 1.4 m 概略值。隔热层和外接设备不计入矩形箱体。
- [VEX_STRUCT_V01.BSP](https://spiftp.esac.esa.int/data/SPICE/VENUS-EXPRESS/kernels/spk/VEX_STRUCT_V01.BSP)将部分位置列为草案。2008-06-21 00:00 UTC，以 −248000 为观察者，−248002 到 −248003 的原生距离为 1.86 **千米**，而两翼架参考点的 Y 值为 ±0.0009289 千米。整体乘或除一千都无法同时解释这两组点。仅存下这组反例，不按它定尺寸。
- 按系统设计报告图 9 和 ESA 规格表，每翼两块板，每板两个分区，四块板按合计约 5.7 m²、短向取 1.4 m 排布。全机标出 1056 个电池面元，间以反射条。报告中的每翼 2.6 m² 电池面积与整板面积及反射条占比难以直接对齐。模型分区内以 3 列 × 44 行表达数量，不用其图形面积推导发电功率、接线或热流。
- 太阳翼零位局部 +Y 轴向外。正翼 −36°、负翼 +36°，法向都从机体 +X 朝 +Z 转 36°。该角度专供查看，没有用某圈飞行的太阳翼姿态拟合。磁强计方向取上述历元的[伸杆 CK](https://spiftp.esac.esa.int/data/SPICE/VENUS-EXPRESS/kernels/ck/VEX_BOOM_V01.BC) 作核对，由[仪器团队说明](https://psaftp.esac.esa.int/pub/mirror/VENUS-EXPRESS/MAG/VEX-V-Y-MAG-4-EXT2-V1.0/DOCUMENT/ZHANGAL-MAG-ESA-SP1295.PDF#page=3)给出的 1 m 杆长区分外端探头和近机体探头。
- [系统设计报告](https://sci.esa.int/documents/34571/36233/1567256526094-SivacWeb.pdf)图 2、3 对照 +X 热面和 −X 冷面，双星敏感器名义视轴相隔 30°。内部保留双推进剂贮箱、四个反作用轮和三组电池。+Z 一侧区分 [VMC 四个光学通道共用探测器](https://elib.dlr.de/51323/)、[VIRTIS](https://psaftp.esac.esa.int/pub/mirror/VENUS-EXPRESS/VIRTIS/VEX-V-VIRTIS-2-3-EXT2-V2.0/DOCUMENT/VIRTIS_M_CALIBRATION.PDF#page=13) 和 SPICAV/SOIR。 [PFS 扫描机构受阻](https://www.esa.int/articles/about-us/directorates/science/venus-express/flying-over-the-cloudy-world-science-updates-from-venus-express)，只保留其机械位置和散热面。[ASPERA-4](https://psaftp.esac.esa.int/pub/mirror/VENUS-EXPRESS/ASPERA4/VEX-SUN-ASPERA4-4-SWM-V1.0/DOCUMENT/VEX_ASP_IRF_EAICD_V2_0.PDF#page=12) 主扫描组件和 IMA 分开布置。各仪器开口外形和支架距离仅示意相对关系。
