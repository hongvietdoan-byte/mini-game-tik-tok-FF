#!/usr/bin/env python3
"""Generate the Cinema frame/silk sweep masks from local artwork.

The source artwork is intentionally local and is not committed. ffmpeg is used
only as a PNG decoder; the mask transforms below are deterministic and the
output PNG encoder uses Python's standard library.

Example (provide the root containing assets-local when generating in a worktree):
  py -3.12 tools/generate_cinema_sweep_masks.py --source-root "E:/Ai/2026/Trend mini game tiktok" --output-root .
"""

from __future__ import annotations

import argparse
import math
import struct
import subprocess
import zlib
from pathlib import Path


STAGE_SIZE = (1080, 1920)
FRAME_POINTS = (
    # Centerline of the gold trim (measured at 1080×1920), rather than the
    # inner aperture edge: top y=332.5, bottom y=946.5, left x=20, right x=1058.5.
    # The 15.5 px chamfers follow the four beveled corners of the frame.
    (36.5, 332.5), (1043.0, 332.5),
    (1058.5, 348.0), (1058.5, 931.0),
    (1043.0, 946.5), (35.5, 946.5),
    (20.0, 931.0), (20.0, 348.0), (36.5, 332.5),
)
FRAME_STROKE_RADIUS = 3.0


def decode_rgba(path: Path, size: tuple[int, int]) -> bytes:
    width, height = size
    result = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(path),
            "-vf", f"scale={width}:{height}:flags=lanczos", "-frames:v", "1",
            "-f", "rawvideo", "-pix_fmt", "rgba", "pipe:1",
        ],
        check=True,
        capture_output=True,
    )
    expected = width * height * 4
    if len(result.stdout) != expected:
        raise ValueError(f"{path}: expected {expected} RGBA bytes, received {len(result.stdout)}")
    return result.stdout


def _chunk(kind: bytes, data: bytes) -> bytes:
    body = kind + data
    return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)


def write_rgba_png(path: Path, size: tuple[int, int], rgba: bytes) -> None:
    width, height = size
    stride = width * 4
    scanlines = b"".join(b"\0" + rgba[y * stride:(y + 1) * stride] for y in range(height))
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + _chunk(b"IHDR", ihdr)
        + _chunk(b"IDAT", zlib.compress(scanlines, level=9))
        + _chunk(b"IEND", b"")
    )


def clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


def smoothstep(low: float, high: float, value: float) -> float:
    t = clamp01((value - low) / (high - low))
    return t * t * (3.0 - 2.0 * t)


def point_segment_distance(px: float, py: float, a: tuple[float, float], b: tuple[float, float]) -> float:
    dx, dy = b[0] - a[0], b[1] - a[1]
    length_squared = dx * dx + dy * dy
    if length_squared == 0:
        return math.hypot(px - a[0], py - a[1])
    t = clamp01(((px - a[0]) * dx + (py - a[1]) * dy) / length_squared)
    return math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy))


def make_frame_mask(master: bytes, source_alpha: bytes) -> bytes:
    width, height = STAGE_SIZE
    result = bytearray(width * height * 4)
    segments = tuple(zip(FRAME_POINTS, FRAME_POINTS[1:]))
    for y in range(height):
        for x in range(width):
            index = (y * width + x) * 4
            alpha_source = source_alpha[index + 3] / 255.0
            if alpha_source == 0:
                continue
            distance = min(point_segment_distance(x + 0.5, y + 0.5, a, b) for a, b in segments)
            geometry = 1.0 - smoothstep(FRAME_STROKE_RADIUS - 1.25, FRAME_STROKE_RADIUS, distance)
            if geometry <= 0:
                continue
            red, green, blue = master[index:index + 3]
            luma = (54 * red + 183 * green + 19 * blue) / 256.0
            warm = clamp01((red - blue - 8) / 150.0)
            visible_gold = max(warm, 0.72 * smoothstep(35.0, 155.0, luma))
            alpha = round(255.0 * alpha_source * geometry * visible_gold)
            if alpha:
                result[index:index + 4] = bytes((255, 255, 255, alpha))
    return bytes(result)


def validate_frame_mask_alignment(frame_mask: bytes) -> None:
    """Keep the sweep centered on the gold trim and away from the aperture."""
    width, _ = STAGE_SIZE

    def alpha_at(x: int, y: int) -> int:
        return frame_mask[(y * width + x) * 4 + 3]

    gold_line_peaks = (
        *((x, 333) for x in (100, 300, 540, 880)),
        *((x, 946) for x in (100, 300, 540, 880)),
        (20, 640), (1058, 640),
        # Midpoints of all four beveled corners.
        (28, 340), (1051, 340), (1051, 939), (28, 939),
    )
    for x, y in gold_line_peaks:
        if alpha_at(x, y) == 0:
            raise ValueError(f"Frame sweep misses the measured gold trim at ({x}, {y})")

    # At least 6 px from the centerline on either side, no sweep alpha may
    # reach the wall or the screen aperture. Pixel centers are used by PNG.
    clear_points = (
        *((x, y) for x in (100, 300, 540, 880) for y in (326, 338)),
        *((x, y) for x in (100, 300, 540, 880) for y in (940, 952)),
        (14, 640), (26, 640), (1052, 640), (1064, 640),
    )
    for x, y in clear_points:
        if alpha_at(x, y) != 0:
            raise ValueError(f"Frame sweep reaches 6 px beyond trim at ({x}, {y})")


def make_silk_mask(source: bytes, size: tuple[int, int]) -> bytes:
    width, height = size
    result = bytearray(width * height * 4)
    for index in range(0, len(source), 4):
        red, green, blue, alpha = source[index:index + 4]
        if alpha == 0:
            continue
        luma = (54 * red + 183 * green + 19 * blue) / 256.0
        # The source keeps a few dark, opaque cleanup patches outside the silk.
        # A soft luminance gate retains the lit ribbon and removes those patches.
        brightness = smoothstep(58.0, 142.0, luma)
        output_alpha = round(alpha * brightness)
        if output_alpha:
            result[index:index + 4] = bytes((255, 255, 255, output_alpha))
    return bytes(result)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output-root", type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()

    asset_dir = Path("assets-local/cinema-ffa/v2-seated50")
    master_path = args.source_root / asset_dir / "background/master-hall-fit-2160.png"
    frame_path = args.source_root / asset_dir / "background/light-frame.png"
    silk_path = args.source_root / asset_dir / "fx/silk-bottom-clean.png"

    master = decode_rgba(master_path, STAGE_SIZE)
    frame_alpha = decode_rgba(frame_path, STAGE_SIZE)
    silk_size = (1080, 248)
    silk = decode_rgba(silk_path, silk_size)

    output_assets = args.output_root / asset_dir
    frame_output = output_assets / "background/light-frame-sweep-mask.png"
    silk_output = output_assets / "fx/silk-bottom-sweep-mask.png"
    frame_mask = make_frame_mask(master, frame_alpha)
    validate_frame_mask_alignment(frame_mask)
    write_rgba_png(frame_output, STAGE_SIZE, frame_mask)
    write_rgba_png(silk_output, silk_size, make_silk_mask(silk, silk_size))
    print(f"generated {frame_output} ({STAGE_SIZE[0]}x{STAGE_SIZE[1]})")
    print(f"generated {silk_output} ({silk_size[0]}x{silk_size[1]})")


if __name__ == "__main__":
    main()
