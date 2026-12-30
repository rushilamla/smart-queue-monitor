"""Build a one-minute WebM with offline speech and matching English captions."""

import json, wave, subprocess, re
from pathlib import Path
from imageio_ffmpeg import get_ffmpeg_exe

ff = get_ffmpeg_exe()
raw = ".local/tour-raw.webm"


def info(path):
    return subprocess.run([ff, "-i", path], stderr=subprocess.PIPE, text=True).stderr


def time(t):
    ms = round(t * 1000)
    return f"00:{ms//60000:02}:{ms//1000%60:02}.{ms%1000:03}"


script = json.loads(Path("tests/narration.json").read_text())
captions = ["WEBVTT", ""]
cmd = [ff, "-loglevel", "error", "-y"]
filters = []
for i, lines in enumerate(script):
    file = f".local/speech{i}.wav"
    with wave.open(file) as audio:
        secs = audio.getnframes() / audio.getframerate()
    speed = max(0.94, secs / 9.55)
    print(i, round(secs, 1), round(speed, 2))
    cmd += ["-i", file]
    filters.append(
        f"[{i}:a]atempo={speed:.4f},apad,atrim=duration=10,asetpts=PTS-STARTPTS[a{i}]"
    )
    start = i * 10
    for line in lines:
        end = start + 10 * len(line) / sum(map(len, lines))
        captions.extend([time(start) + " --> " + time(end), line, ""])
        start = end

Path("web-model/tour.vtt").write_text("\n".join(captions), encoding="utf8")
duration = re.search(r"Duration: (\d+):(\d+):([.0-9]+)", info(raw))
assert duration
h, m, s = map(float, duration.groups())
offset = h * 3600 + m * 60 + s - 60.5
assert 0 <= offset < 20
cmd += ["-ss", str(offset), "-i", raw]
filters.append(
    "".join(f"[a{i}]" for i in range(6))
    + "concat=n=6:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=8[a]"
)
target = "web-model/walkthrough.webm"
subprocess.run(
    cmd
    + [
        "-filter_complex",
        ";".join(filters),
        "-map",
        "6:v",
        "-map",
        "[a]",
        "-t",
        "60",
        "-c:v",
        "libvpx-vp9",
        "-deadline",
        "realtime",
        "-cpu-used",
        "5",
        "-crf",
        "25",
        "-b:v",
        "0",
        "-c:a",
        "libopus",
        "-b:a",
        "80k",
        target,
    ],
    check=True,
)
print(
    [
        line.strip()
        for line in info(target).splitlines()
        if "Duration:" in line or "Stream #" in line
    ]
)
