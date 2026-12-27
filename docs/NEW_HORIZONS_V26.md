# 新视野号的飞掠构型

复核日期为 2026 年 12 月 26 日。模型按 [Fountain 等的设计图与装配照片](https://pds-smallbodies.astro.umd.edu/holdings/pds4-nh_documents-v3.0/mission/documents/spacecraft_ssr.pdf#page=5)和[NASA 发射手册的负 X 设备面](https://www.nasa.gov/wp-content/uploads/2015/03/139889main_presskit12_05.pdf#page=23)安排机体。默认 LORRI 与 SWAP 保护盖已打开。原点在第三级连接环底面中心，局部长度单位为米。显示变换为 (x,y,z) → 0.55 (z,y,−x)，整机视图另有居中平移。

## 机体与指向

[发射资料](https://www.nasa.gov/wp-content/uploads/2015/03/139889main_presskit12_05.pdf#page=5)给出主结构长 2.1 m、最大宽度 2.7 m、厚 0.7 m，另列从底部连接件到天线顶端高 2.2 m。两层甲板相隔 0.7 m，天线组的最上端位于 y = 2.2 m。机身折角、侧面凸出物和支架按图示重建，未把 2.7 m 当成伸出同位素电源之后的整机总长。单台电源沿 +X，+Y 上的高增益面与中增益面直径分别为 2.1 m 和 0.30 m，另一副低增益天线向 −Y。REX 共用无线电设备。

[飞行坐标核 v220](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/fk/nh_v220.tf)对部分视轴引入发射后的星敏感器校准。读每台仪器的视场向量，再将它旋到 NH_SPACECRAFT 系。不得假定每台相机均朝仪器正 Z。LORRI 实际取 −Z。下表的单位向量在显示变换前，取六位小数。

| 视场与 NAIF 号 | X | Y | Z |
|---|---:|---:|---:|
| [LORRI 1×1 · −98301](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_lorri_v201.ti) | −0.999981 | 0.005431 | −0.003038 |
| [Alice 气辉 · −98101](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_alice_v200.ti) | −0.999973 | 0.006084 | 0.004229 |
| [Alice 太阳掩星 · −98100](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_alice_v200.ti) | 0.004183 | 0.999990 | 0.001601 |
| [Ralph MVIC 帧转移 · −98203](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_ralph_v100u.ti) | −0.999915 | 0.012958 | −0.001301 |
| [Ralph LEISA · −98201](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_ralph_v100u.ti) | −0.999833 | 0.018155 | −0.001874 |
| [REX · −98500](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_rex_v100.ti) | 0.005184 | 0.999987 | −0.000224 |

在相同坐标核与仪器核载入后可用以下表达式复查。这些视场相对机体固定，历元取零即可。观察冥王星的惯性方向另需该帧的真实摄影时刻和姿态核。

```python
import spiceypy as sp

for i in [-98301, -98101, -98100, -98203, -98201, -98500]:
    shape, frame, axis, n, bounds = sp.getfov(i, 128)
    print(i, sp.pxform(frame, "NH_SPACECRAFT", 0) @ axis)
```

LORRI 相对 −X 偏 0.35657°，REX 相对 +Y 偏 0.29727°。前者比整幅 LORRI 视场宽度还大。星敏感器的两个视轴取各自坐标矩阵第三列，夹角 89.92681°。比较同一目标的多台仪器影像，不能按名义机体方向直接重合。

## 拆看与边界

- [LORRI 光学组件实物](https://pds-smallbodies.astro.umd.edu/holdings/pds4-nh_documents-v3.0/lorri/documents/lorri_ssr.pdf#page=6)显示前端副镜、支承与带中心孔的主镜。口径 208 mm，设计有效焦距 2,630 mm。导览中单独移开挡光筒可看到主镜之后的三片场平透镜和焦平面。具体光学曲率与间距均为示意。
- [载荷综述](https://pds-smallbodies.astro.umd.edu/holdings/pds4-nh_documents-v3.0/mission/documents/payload_ssr.pdf#page=11)说明两套紫外入射光路和 Ralph 的共用望远镜。为清晰起见只把 MVIC 帧转移视场画成 Ralph 的代表方向。另一个入口用于太阳照明标定。实际扫描需转动飞船。
- [SWAP 仪器核](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_swap_v200.ti)中 −Z 侧的筒形分析器有 276° 的入口方位范围，中心朝 +Y 附近。[PEPSSI 仪器核](https://naif.jpl.nasa.gov/pub/naif/pds/data/nh-j_p_ss-spice-6-v1.0/nhsp_1000/data/ik/nh_pepssi_v110.ti)的六个扇区为 −98402 至 −98407，中心方向相邻 27°。实物窗口和挡板的大小按照片简化，视场宽度应由核文件读出。
- [学生尘埃计数器照片及说明](https://pds-smallbodies.astro.umd.edu/holdings/nh-p-sdc-3-pluto-v2.0/document/sdc_ssr.pdf#page=4)给出两排各六片迎尘传感膜及两片受保护的参考膜。单片外形 14.2 × 6.5 cm，考虑边框，实际灵敏面积总计约 0.1 m²。参考膜用于估计噪声。
- [推进系统图及相邻两页](https://pds-smallbodies.astro.umd.edu/holdings/pds4-nh_documents-v3.0/mission/documents/spacecraft_ssr.pdf#page=10)给出 8 组安装点、12 个 0.8 N 级小推力器与 4 个 4.4 N 级喷口。较大喷口中两只轴向、两只在 YZ 平面倾斜 45° 以绕开天线。对称时轴向合力分别为 8.8 N 和 2 × 4.4 cos 45° ≈ 6.22 N，实际推力随压力而变。喷管指向为排气方向，推力相反。小喷口方位只对应图示，不据此求精确力矩。

执行 `node scripts/test-new-horizons.mjs` 可复查 GLB、13 个部件与导览、两副反射面、仪器轴线、探测膜、角度及喷口组合。射线检查只验证所列中心线与其他组件的关系，未模拟三维喷流、杂散光和完整视场。冥王星曝光、运动与图像坐标见 [LORRI 盘面复算](PLUTO_LORRI_V26.md)。
