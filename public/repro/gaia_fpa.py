"""复算 Gaia 焦面图的几何基准。使用 Python 3、numpy、scipy、pypdf。

传入 Crowley 等 (2016) A&A 595 A6 的爱丁堡大学存档 PDF。
https://www.pure.ed.ac.uk/ws/portalfiles/portal/29477280/aa28990_16.pdf
仅测量图 1 独立色块的相对中心。图以外的数值另取自
https://dms.cosmos.esa.int/COSMOS/doc_fetch.php?id=358698 §4.2.5、4.3.3
https://arxiv.org/abs/1112.4139 §3.4
https://arxiv.org/abs/1609.04153 §3.3.2
像素取整、边框和绘图比例都会影响结果，不能用作 CCD 标定表。
"""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
import pypdf
from scipy import ndimage


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != "e4c660dde7d713dcfb6b2f9125c7bebeb824fa5cd8fce546cee24da331bec880":
        raise ValueError("请使用含 Edinburgh Research Explorer 封页的版本")
    figure = pypdf.PdfReader(path).pages[2]["/Resources"]["/XObject"]["/Im1"]
    rgb = np.frombuffer(figure.get_data(), np.uint8).reshape(841, 1642, 3)
    # 坐标框上边和左边从图像原点数是第 38、109 行/列。
    # 四像素内的刻线，剔除两端边框。分别拟合两方向的毫米比例。
    along = np.flatnonzero(rgb[42, :, 0] < 128)[1:-1]
    across = np.flatnonzero(rgb[:, 113, 0] < 128)[1:-1]
    scale = np.array([np.polyfit(along, [-400, -200, 0, 200, 400], 1)[0],
                      np.polyfit(across, [200, 100, 0, -100, -200], 1)[0]])
    assert 0.69 < scale[0] < 0.70 and -0.70 < scale[1] < -0.68
    swatches = dict(AF1=(127, 209, 221), AF=(127, 212, 207), SM=(127, 127, 220),
                    BP=(127, 221, 127), RP=(229, 252, 127), RVS=(255, 150, 127),
                    WFS=(229, 229, 229), BAM=(127, 127, 127))
    centres = {}
    for name, colour in swatches.items():
        groups, _ = ndimage.label(np.all(rgb == colour, axis=2))
        points = [((x.start+x.stop-1)/2, (y.start+y.stop-1)/2)
                  for y, x in ndimage.find_objects(groups)
                  if x.stop-x.start >= 45 and y.stop-y.start >= 56]
        centres[name] = np.array(points) * scale
    assert [len(centres[k]) for k in swatches] == [7, 55, 14, 7, 7, 12, 2, 2]

    # AF7_4 的横坐标在图 1 沿扫描方向零点左边。此处换到 DPAC
    # 第 7 版 FPRS 定义的原点，位于 AF7 第 220 与 221 线间。
    af = np.vstack([centres["AF1"], centres["AF"]])
    rows = np.round((af[:, 1]-min(af[:, 1])) / 60).astype(int)
    strips = np.round((af[:, 0]-min(af[:, 0])) / 49).astype(int)
    anchor = af[(strips == 6) & (rows == 3)][0] - [(2250-220)*0.010, 0]
    pitch_al = np.polyfit(strips, af[:, 0], 1)[0]
    pitch_ac = np.polyfit(rows, af[:, 1], 1)[0]
    # 平均同一行的重复读图结果，避免某一行取整偏差成为系统位移。
    anchor[1] = np.mean(af[:, 1] - (rows-3)*pitch_ac)
    anchor[0] = np.mean(af[:, 0] - (strips-6)*pitch_al) - 20.30
    ac_order = np.argsort(-centres["RVS"][:, 1])
    rvs = centres["RVS"][ac_order].reshape(4, 3, 2) - anchor
    rvs = np.array([col[col[:, 0].argsort()] for col in rvs])
    tilt = np.arctan2(*np.diff(rvs, axis=1).mean(axis=(0, 1))[::-1])

    def nearest(x):
        return np.round(x, 3).tolist()
    return {
        "detectors": sum(map(len, centres.values())),
        "mm_per_chart_pixel_AL_AC": nearest(scale),
        "measured_AF7_row4_mm_AL_AC": nearest(af[(strips == 6) & (rows == 3)][0]-anchor),
        "AF_pitch_mm_AL_AC": nearest([pitch_al, pitch_ac]),
        "non_AF_centres_mm_AL_AC": {
            k: nearest(v-anchor) for k, v in centres.items() if not k.startswith("AF")},
        "RVS_central_centre_mm_AL_AC": nearest(rvs.mean(axis=(0, 1))),
        "RVS_pitch_AL_mm": nearest(np.linalg.norm(np.diff(rvs, axis=1), axis=2).mean()),
        "RVS_axis_deg_counterclockwise": nearest(np.degrees(tilt)),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    print(json.dumps(extract(parser.parse_args().pdf), indent=2))
