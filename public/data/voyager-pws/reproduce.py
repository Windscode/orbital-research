"""Rebuild the 2013-04-09 Voyager PWS display from the archived CDF.
Python 3 + cdflib, numpy, Pillow. Run in any directory alongside the files.
The calculated power is relative digitizer power, not an absolute field unit.
"""
import csv
import hashlib
import json
import wave
from pathlib import Path

import cdflib
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
STEM = "vg1_pws_wf_2013-04-09T00_v1.0"
FS = 28800
BINS = np.arange(100, 181)


def main():
    inputs = json.loads((HERE / "sources.json").read_text("utf8"))["files"]
    for item in inputs:
        actual = hashlib.sha256((HERE / item["name"]).read_bytes()).hexdigest()
        if actual != item["sha256"]:
            raise ValueError("Source changed: " + item["name"])
    cdf = cdflib.CDF(HERE / (STEM + ".cdf"))
    values = cdf.varget("Waveform")
    clock = cdflib.cdfepoch.to_datetime(cdf.varget("Epoch"))
    receive = cdflib.cdfepoch.to_datetime(cdf.varget("ERT"))
    assert values.shape == (155, 1600)
    assert np.all(values[:, :16] == 0)
    assert np.all(np.isin(values[:, 16:], np.arange(-15, 16, 2)))
    assert np.all(np.abs(np.diff(clock) - np.timedelta64(300, "ms")) <= np.timedelta64(1, "us"))
    # Zero is outside RAW*2 - 15 for every valid 4-bit code. Strip the
    # observed leading zeros from each buffer, taper the 1584 valid codes,
    # then zero-pad to 1600 for a uniform 18-Hz bin grid.
    signal = values[:, 16:].astype(float)
    tapered = (signal - signal.mean(axis=1, keepdims=True)) * np.hanning(1584)
    transform = np.fft.rfft(tapered, n=1600, axis=1)
    power = np.abs(transform[:, BINS]) ** 2
    average = np.mean(power, axis=0)
    peak = np.max(power)
    # Fixed log display floor, with consistent intensity across all captures.
    db = 10 * np.log10(np.maximum(power / peak, 1e-12))
    t = np.clip(1 + db / 40, 0, 1)
    palette = np.array([[10, 27, 43], [24, 63, 81], [37, 117, 129],
                        [106, 180, 163], [245, 226, 153]], dtype=float)
    rgb = np.stack([np.interp(t, np.linspace(0, 1, len(palette)), palette[:, i])
                    for i in range(3)], axis=-1).round().astype("uint8")
    heat = Image.fromarray(rgb.transpose(1, 0, 2)[::-1])
    heat.resize((930, 486), Image.Resampling.NEAREST).save(HERE / "wave-spectrum.png")
    # Preserve the 300 ms capture cadence. Silence marks time not sampled.
    starts = ((clock - clock[0]) / np.timedelta64(1, "s") * FS).round().astype(int)
    pcm = np.full(starts[-1] + values.shape[1], 128, dtype=np.uint8)
    for position, row in zip(starts, values):
        pcm[position:position + len(row)] = 128 + row.astype(np.int16) * 8
    with wave.open(str(HERE / "captures.wav"), "wb") as audio:
        audio.setparams((1, 1, FS, 0, "NONE", "uncompressed"))
        audio.writeframes(pcm.tobytes())
    def utc(v):
        return np.datetime_as_string(v, unit="us") + "Z"
    derived = {
        "bins": (BINS * FS / 1600).astype(int).tolist(),
        "epochs": [utc(v) for v in clock],
        "receive": [utc(v) for v in receive],
        "power": power.round(5).tolist(), "average": average.tolist()
    }
    (HERE / "spectrum.json").write_text(json.dumps(derived, separators=(",", ":")), "utf8")
    with (HERE / "average-spectrum.csv").open("w", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(["frequency_Hz", "mean_windowed_DFT_power_arbitrary"])
        writer.writerows(zip(derived["bins"], average))
    print("155 captures, 1584 science codes per capture, bin interval 18 Hz")
    for mask in [np.ones(len(BINS), dtype=bool), (BINS*18 >= 2484) & (BINS*18 <= 2628)]:
        print("band peak (Hz):", BINS[mask][np.argmax(average[mask])] * 18)


if __name__ == "__main__":
    main()
