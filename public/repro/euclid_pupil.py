"""独立复算 Euclid 集光面积和两套焦面的取样口径。

直接运行 python euclid_pupil.py 即可复核标称量，仅依赖 Python 3。
可选传入任务论文 PDF，读图 10 的矢量路径估计 NISP 排列节距。
这一项另需 pypdf，使用以下大学存档中的带封面版本。
https://backend.orbit.dtu.dk/ws/portalfiles/portal/403851864/aa50810-24.pdf

几何投影依照 Scaramella 等 2022 第 4 页
https://cris.unibo.it/retrieve/handle/11585/903571/7ea2ce30-7b5a-4880-bafb-dcec89e2bb1c/Euclid_preparation.pdf
VIS 参数取 Cropper 等 2025 表 2
https://doi.org/10.1051/0004-6361/202450996
NISP 参数取 Jahnke 等 2025 第 2 节及 Mellier 等 2025 第 3.5 节
https://doi.org/10.1051/0004-6361/202450786
https://doi.org/10.1051/0004-6361/202450810
镜坯直径取 2016 ICSO 第 VII 节表 II
https://www.mersen.com/sites/default/files/files_imported/gs-sic-primary-mirror-euclid-telescope-icso-2016-mersen.pdf

这些是统计几何量。它们没有计入光学损耗、像差、读出掩膜或曝光时间。
"""

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
from statistics import mean


def published_metrics():
    stop = 0.1975
    radius = 0.600
    projected_support = 3 * 0.44 * 0.012
    aperture = math.pi * (radius**2 - stop**2) - projected_support
    # 故意用偏心通孔替换净遮挡项，检查两种直径误用时的偏差。
    difference = math.pi * (stop**2 - (0.36729 / 2)**2)
    vis_count = 36 * 4096 * 4132
    vis_fill = vis_count * 0.012**2 / (302.7 * 336.6)
    nisp_side = 2048 - 2 * 4
    assert round(aperture, 4) == 0.9926
    assert round(vis_fill, 3) == 0.861
    assert nisp_side == 2040
    return {
        "geometric_area_m2": aperture,
        "using_bore_instead_of_stop_overestimate_m2": difference,
        "vis_science_pixels": vis_count,
        "vis_geometric_fill": vis_fill,
        "vis_arcsec_per_pixel_at_120_57_um_per_arcsec": 12 / 120.57,
        "nisp_science_pixels": 16 * nisp_side**2,
        "nisp_reference_pixels": 16 * (2048**2 - nisp_side**2),
        "nisp_science_side_mm": nisp_side * 0.018,
    }


def projected_spacing(filename):
    """图中的天空投影受场畸变影响，只用于估计示意阵列的节距。"""
    import pypdf
    digest = hashlib.sha256(filename.read_bytes()).hexdigest()
    if digest != "a3172de09e10bcdd3ac12c0fae579ca111592437c5303bf9fa93c5b29e5d9103":
        raise ValueError("版本与带 DTU 封面的图 10 不一致，请核对出处及文件")
    page = pypdf.PdfReader(filename).pages[21]
    image = page["/Resources"]["/XObject"]["/Im12"]
    figure = image["/Resources"]["/XObject"]["/Fm0"].get_data().decode("latin1")
    coord = r"([\d.]+) ([\d.]+)"
    polygons = re.findall(coord + " m" + 3 * (" " + coord + " l"), figure)
    # 图中最先绘制的是标成红色的 16 个 NISP 感光区四边形。
    centres, edges = [], []
    for numbers in polygons[:16]:
        iterator = map(float, numbers)
        corners = list(zip(iterator, iterator))
        centres.append(tuple(map(mean, zip(*corners))))
        for a, b in zip(corners, corners[1:] + corners[:1]):
            edges.append(math.dist(a, b))
    assert len(centres) == 16 and min(edges) > 120 and max(edges) < 125
    centres.sort(key=lambda p: p[1])
    rows = [sorted(centres[i:i + 4]) for i in range(0, 16, 4)]
    scale = 2040 * 0.018 / mean(edges)

    def pitch(lines):
        return [scale * mean(math.dist(row[i], row[i + 1]) for row in lines)
                for i in range(3)]

    return {
        "overview_sha256": digest,
        "approx_horizontal_pitch_mm": pitch(rows),
        "approx_vertical_pitch_mm": pitch(list(zip(*rows))),
        "interpretation": "按图估计的等效平面间距，不能当作低温装调实测值。",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("overview_pdf", nargs="?", type=Path)
    args = parser.parse_args()
    result = published_metrics()
    if args.overview_pdf:
        result["figure_10"] = projected_spacing(args.overview_pdf)
    print(json.dumps(result, indent=2, ensure_ascii=False))
