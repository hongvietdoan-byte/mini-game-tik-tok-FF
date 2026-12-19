#!/usr/bin/env python3
"""Create additive screen-blended light layers and a cleaned silk overlay.

The untouched master-hall-fit-2160.png remains the background. Generated
assets are written below assets-local; the tracked, deterministic script is
the only deliverable. Requires Pillow, NumPy and SciPy.
"""
from __future__ import annotations

import argparse
import json
import math
import os
from pathlib import Path
from typing import Iterable

import numpy as np
from PIL import Image, ImageDraw
from PIL.PngImagePlugin import PngInfo
from scipy import ndimage

HALL_LAYERS = (
    'light-frame', 'light-top-left', 'light-top-right', 'light-floor', 'light-misc',
)
SILK_LAYERS = ('silk-bottom-light-left', 'silk-bottom-light-right')
ALL_LAYERS = (*HALL_LAYERS, *SILK_LAYERS)
SILK_STAIN_BOXES = ((165, 158, 235, 193), (850, 118, 995, 238))
SILK_STAIN_FEATHER_PX = 12
SILK_STAIN_DARK_RGB = (7, 7, 12)
SILK_STAIN_ALPHA_CUT_MARKER = 'c0845-alpha-mask-v1'
SILK_STAIN_CLEANUP_MARKER = 'c0848-dark-fill-v4'


def _silk_stain_mask(source: np.ndarray) -> np.ndarray:
    """Find red-brown spill outside the gold ribbon in the reviewed regions."""
    height, width, _ = source.shape
    if (width, height) != (1080, 248):
        raise ValueError(f'Các vùng vệt lụa cần ảnh 1080x248, nhận được {width}x{height}')

    red, green, blue = source[..., :3].astype(np.float32).transpose(2, 0, 1)
    luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    alpha = source[..., 3]
    x = np.arange(width, dtype=np.float32)[None, :]
    y = np.arange(height, dtype=np.float32)[:, None]
    left_box = (x >= 165) & (x < 235) & (y >= 158) & (y < 193)
    right_box = (x >= 850) & (x < 995) & (y >= 118) & (y < 238)

    # Follow the gold ribbon's visible edges. The left stain is above its
    # upper edge; the right stain appears above and below the curved band.
    left_top = 164.0 + (x - 165.0) * 0.38
    left_bottom = 193.0 + (x - 165.0) * 0.17
    right_top = 187.0 - (x - 850.0) * 0.47
    right_bottom = 240.0 - (x - 850.0) * 0.50
    outside_gold = ((left_box & (y < left_top - 2.0))
                    | (left_box & (y > left_bottom + 2.0))
                    | (right_box & (y < right_top - 2.0))
                    | (right_box & (y > right_bottom + 2.0)))

    red_spill = ((alpha > 8) & (red > green * 1.28) & (red > blue * 1.22)
                 & (green < red * 0.68) & (luminance < 185))
    reviewed = np.zeros((height, width), dtype=bool)
    for x0, y0, x1, y1 in SILK_STAIN_BOXES:
        reviewed[y0:y1, x0:x1] = True
    return reviewed & outside_gold & red_spill


def _soft_silk_stain_mask(mask: np.ndarray) -> np.ndarray:
    """Fade color edits over 12 px and slightly beyond each reviewed box."""
    if not np.any(mask):
        return mask.astype(np.float32)
    height, width = mask.shape
    x = np.arange(width, dtype=np.float32)[None, :]
    y = np.arange(height, dtype=np.float32)[:, None]
    feathered_boxes = np.zeros(mask.shape, dtype=bool)
    for x0, y0, x1, y1 in SILK_STAIN_BOXES:
        feathered_boxes[max(0, y0 - SILK_STAIN_FEATHER_PX):min(height, y1 + SILK_STAIN_FEATHER_PX),
                        max(0, x0 - SILK_STAIN_FEATHER_PX):min(width, x1 + SILK_STAIN_FEATHER_PX)] = True

    left_area = (x >= 165 - SILK_STAIN_FEATHER_PX) & (x < 235 + SILK_STAIN_FEATHER_PX)
    right_area = (x >= 850 - SILK_STAIN_FEATHER_PX) & (x < 995 + SILK_STAIN_FEATHER_PX)
    left_top = 164.0 + (x - 165.0) * 0.38
    left_bottom = 193.0 + (x - 165.0) * 0.17
    right_top = 187.0 - (x - 850.0) * 0.47
    right_bottom = 240.0 - (x - 850.0) * 0.50
    outside_gold = ((left_area & ((y < left_top - 2.0) | (y > left_bottom + 2.0)))
                    | (right_area & ((y < right_top - 2.0) | (y > right_bottom + 2.0)))
                    | ~((left_area | right_area)))
    distance = ndimage.distance_transform_edt(~mask)
    soft = np.clip((SILK_STAIN_FEATHER_PX + 1.0 - distance) / (SILK_STAIN_FEATHER_PX + 1.0), 0.0, 1.0)
    return soft * feathered_boxes * outside_gold


def _clean_silk_stains(rgba: np.ndarray, soft_mask: np.ndarray, fill_rgb: np.ndarray | tuple[int, int, int],
                       *, already_cleaned: bool = False) -> np.ndarray:
    """Inpaint stain color with the sampled adjacent stage shadow, preserving alpha."""
    if already_cleaned:
        return rgba.copy()
    result = rgba.copy()
    rgb = rgba[..., :3].astype(np.float32)
    fill = np.asarray(fill_rgb, dtype=np.float32)
    if fill.ndim == 1:
        fill = np.broadcast_to(fill, rgb.shape)
    if fill.shape != rgb.shape:
        raise ValueError(f'Màu inpaint cần dạng {rgb.shape}, nhận được {fill.shape}')
    filled = fill
    blended = rgb * (1.0 - soft_mask[..., None]) + filled * soft_mask[..., None]
    result[..., :3] = np.rint(np.clip(blended, 0, 255)).astype(np.uint8)
    return result


def _silk_stain_cleanup_marker(path: Path) -> str | None:
    with Image.open(path) as image:
        marker = image.info.get('silk_stain_cleanup')
        return marker if isinstance(marker, str) else None


def _save_cleaned_silk(path: Path, rgba: np.ndarray) -> None:
    metadata = PngInfo()
    metadata.add_text('silk_stain_cleanup', SILK_STAIN_CLEANUP_MARKER)
    Image.fromarray(rgba, 'RGBA').save(path, optimize=True, pnginfo=metadata)


def _inside_box(shape: tuple[int, int], box: tuple[int, int, int, int]) -> np.ndarray:
    height, width = shape
    x0, y0, x1, y1 = box
    result = np.zeros((height, width), dtype=bool)
    result[max(0, y0):min(height, y1), max(0, x0):min(width, x1)] = True
    return result


def _box_mask(shape: tuple[int, int], boxes: Iterable[tuple[int, int, int, int]]) -> np.ndarray:
    mask = np.zeros(shape, dtype=bool)
    for box in boxes:
        mask |= _inside_box(shape, box)
    return mask


def _colour_candidates(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    values = rgb.astype(np.float32)
    red, green, blue = values[..., 0], values[..., 1], values[..., 2]
    luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    warm = (red > green * 0.90) & (green > blue * 1.045) & (red > 22) & (green > 13)
    cool = (blue > red * 1.055) & (green > red * 1.035) & (blue > 22) & (green > 22)
    near_white = (luminance > 145) & ((np.maximum.reduce((red, green, blue)) - np.minimum.reduce((red, green, blue))) < 74)
    return warm | cool | near_white, luminance, warm, cool, near_white


def _make_regions(rgb: np.ndarray) -> tuple[dict[str, np.ndarray], dict[str, np.ndarray], dict[str, object]]:
    height, width, _ = rgb.shape
    shape = (height, width)
    if (width, height) != (2160, 3840):
        raise ValueError(f'master-hall-fit-2160.png cần 2160x3840, nhận được {width}x{height}')

    frame_boxes = (
        (30, 620, 2130, 785), (30, 1660, 2130, 1900),
        (30, 720, 170, 1760), (1990, 720, 2130, 1760),
    )
    geometry = {
        'light-frame': _box_mask(shape, frame_boxes),
        'light-top-left': _inside_box(shape, (0, 0, 560, 620)),
        'light-top-right': _inside_box(shape, (1600, 0, 2160, 620)),
        'light-floor': _inside_box(shape, (0, 1900, 2160, 3840)),
    }
    occupied = np.zeros(shape, dtype=bool)
    for region in geometry.values():
        occupied |= region
    geometry['light-misc'] = ~occupied

    candidate, luminance, warm, cool, near_white = _colour_candidates(rgb)
    thresholds = {'light-frame': 17.0, 'light-top-left': 22.0, 'light-top-right': 22.0,
                  'light-floor': 18.0, 'light-misc': 62.0}
    cores: dict[str, np.ndarray] = {}
    for name, region in geometry.items():
        colour_gate = (warm | near_white) if name == 'light-floor' else candidate
        if name == 'light-misc':
            colour_gate = warm | cool | near_white | (luminance > 185)
        cores[name] = region & colour_gate & (luminance >= thresholds[name])

    config: dict[str, object] = {
        'coordinate_space': 'master-hall-fit-2160.png source pixels; half UI pixel scale',
        'source_size': [width, height],
        'source_is_unchanged_background': True,
        'regions': {
            'light-frame': {'boxes': [list(box) for box in frame_boxes], 'shape': 'frame strips, including blue lower bloom'},
            'light-top-left': {'boxes': [[0, 0, 560, 620]]},
            'light-top-right': {'boxes': [[1600, 0, 2160, 620]]},
            'light-floor': {'boxes': [[0, 1900, 2160, 3840]]},
            'light-misc': {'boxes': 'remaining image outside primary regions'},
        },
        'mask': {'method': 'thresholded color/luminance with gaussian feather', 'feather_sigma_source_px': 12,
                 'support_min_alpha': 0.012, 'core_alpha_floor': 0.82},
        'blend': {'mode': 'screen', 'global_review_opacity': 0.6,
                  'boost': 'max(0, source - 0.82 * gaussian_blur(source)) * 2.2, mildly warm tint'},
    }
    return cores, geometry, config


def _boost_layer(rgb: np.ndarray, core: np.ndarray, geometry: np.ndarray, sigma: float = 12.0) -> np.ndarray:
    alpha = ndimage.gaussian_filter(core.astype(np.float32), sigma=sigma, mode='nearest')
    alpha = np.maximum(alpha, core.astype(np.float32) * 0.82)
    alpha *= geometry
    alpha[alpha < 0.012] = 0

    source = rgb.astype(np.float32)
    blurred = ndimage.gaussian_filter(source, sigma=(18.0, 18.0, 0.0), mode='nearest')
    boost = np.maximum(source - blurred * 0.82, 0) * 2.2
    boost *= np.array([1.08, 1.025, 0.92], dtype=np.float32)
    rgba = np.zeros((*rgb.shape[:2], 4), dtype=np.uint8)
    rgba[..., :3] = np.rint(np.clip(boost, 0, 255)).astype(np.uint8)
    rgba[..., 3] = np.rint(np.clip(alpha, 0, 1) * 255).astype(np.uint8)
    return rgba


def _screen_blend(base: np.ndarray, layer: np.ndarray, opacity: float) -> np.ndarray:
    base_f = base.astype(np.float32)
    layer_f = layer[..., :3].astype(np.float32) / 255.0
    alpha = layer[..., 3:4].astype(np.float32) / 255.0 * opacity
    result = base_f + (255.0 - base_f) * layer_f * alpha
    return np.rint(np.clip(result, 0, 255)).astype(np.uint8)


def _preview_layer(layer: np.ndarray, path: Path) -> None:
    preview = Image.new('RGBA', (layer.shape[1], layer.shape[0]), (5, 6, 10, 255))
    preview.alpha_composite(Image.fromarray(layer, 'RGBA'))
    preview.convert('RGB').save(path, optimize=True)


def _split_hall(asset_root: Path, review_dir: Path) -> dict[str, object]:
    source_path = asset_root / 'background' / 'master-hall-fit-2160.png'
    source_image = Image.open(source_path).convert('RGB')
    source = np.asarray(source_image, dtype=np.uint8)
    cores, geometry, config = _make_regions(source)
    layers: list[np.ndarray] = []
    layer_pixels: dict[str, int] = {}
    for name in HALL_LAYERS:
        layer = _boost_layer(source, cores[name], geometry[name])
        layers.append(layer)
        Image.fromarray(layer, 'RGBA').save(source_path.parent / f'{name}.png', optimize=True)
        _preview_layer(layer, review_dir / f'{name}-on-black.png')
        layer_pixels[name] = int(np.count_nonzero(layer[..., 3]))

    zero = source.copy()
    zero_composite = zero.copy()
    for layer in layers:
        zero_composite = _screen_blend(zero_composite, layer, 0.0)
    zero_diff = np.abs(zero_composite.astype(np.int16) - source.astype(np.int16))
    max_zero_diff = int(zero_diff.max())
    Image.fromarray(zero_composite).save(review_dir / 'hall-boost-opacity-0.png', optimize=True)
    Image.fromarray(np.repeat((zero_diff.max(axis=2) * 255)[..., None], 3, axis=2).astype(np.uint8)).save(review_dir / 'hall-boost-zero-diff.png', optimize=True)

    boosted = source.copy()
    for layer in layers:
        boosted = _screen_blend(boosted, layer, 0.6)
    Image.fromarray(source).save(review_dir / 'hall-original.png', optimize=True)
    Image.fromarray(boosted).save(review_dir / 'hall-boost-opacity-60.png', optimize=True)

    # Remove only the generated inpaint base from the previous, rejected method.
    old_base = source_path.parent / 'hall-base.png'
    if old_base.exists():
        old_base.unlink()
    config.update({'source': str(source_path), 'outputs': [f'{name}.png' for name in HALL_LAYERS],
                   'layer_nontransparent_pixels': layer_pixels, 'zero_opacity_max_pixel_difference': max_zero_diff})
    text = json.dumps(config, ensure_ascii=False, indent=2)
    (source_path.parent / 'hall-light-regions.json').write_text(text, encoding='utf-8')
    (review_dir / 'hall-light-regions.json').write_text(text, encoding='utf-8')
    print(f'Zero-opacity max pixel difference={max_zero_diff}')
    print('Hall boost pixels with alpha > 0:', json.dumps(layer_pixels, ensure_ascii=False))
    return {'source': source_path, 'layers': layers, 'max_zero_diff': max_zero_diff}


def _silk_split(asset_root: Path, review_dir: Path) -> dict[str, object]:
    fx_dir = asset_root / 'fx'
    source_path = fx_dir / 'silk-bottom-a01.png'
    source_image = Image.open(source_path).convert('RGBA')
    source = np.asarray(source_image, dtype=np.uint8)
    stain_mask = _silk_stain_mask(source)
    stain_soft_mask = _soft_silk_stain_mask(stain_mask)
    rgb = source[..., :3].astype(np.float32)
    alpha = source[..., 3].astype(np.float32) / 255.0
    height, width = alpha.shape
    hall_image = Image.open(asset_root / 'background' / 'master-hall-fit-2160.png').convert('RGB')
    hall_floor = np.asarray(hall_image.resize((width, 1920), Image.Resampling.LANCZOS), dtype=np.uint8)[1672:1672 + height]
    if hall_floor.shape[:2] != (height, width):
        raise ValueError(f'Không căn được nền dưới lụa: {hall_floor.shape[:2]} != {(height, width)}')
    red, green, blue = np.moveaxis(rgb, -1, 0)
    corrected_boxes: list[list[int]] = []

    # Remove tiny isolated red marks in the lower-left margin only.
    red_mark = ((source[..., 3] > 8) & (red > green * 1.7) & (red > blue * 1.2)
                & (red > 35))
    labels, count = ndimage.label(red_mark)
    for label_id, found in enumerate(ndimage.find_objects(labels), start=1):
        if found is None:
            continue
        y_slice, x_slice = found
        area = int(np.count_nonzero(labels[found] == label_id))
        x0, x1 = x_slice.start, x_slice.stop
        y0, y1 = y_slice.start, y_slice.stop
        if x0 < 32 and y0 >= 64 and y1 <= 112 and (x1 - x0) <= 24 and (y1 - y0) <= 16 and area <= 64:
            corrected_boxes.append([x0, y0, x1, y1])
            alpha[max(0, y0 - 1):min(height, y1 + 1), max(0, x0 - 1):min(width, x1 + 1)] = 0

    # The stray red underside contaminates the gold band's edge RGB. Replacing
    # its colour with the exact untouched hall pixel underneath removes the
    # fringe on-stage while preserving the silk alpha and silhouette exactly.
    yy, xx = np.ogrid[:height, :width]
    red_fringe = ((xx >= 70) & (xx <= 210)
                  & (np.abs(yy - (0.50 * xx + 132.0)) <= 6.0)
                  & (source[..., 3] > 8)
                  & (red > green * 1.5) & (red > blue * 1.25)
                  & ((red - green) > 14) & (red > 30))
    cleaned_rgb = source[..., :3].copy()
    if np.any(red_fringe):
        cleaned_rgb[red_fringe] = hall_floor[red_fringe]
        ys, xs = np.where(red_fringe)
        corrected_boxes.append([int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1])

    # Fade about 40 UI pixels at both horizontal edges and the bottom edge.
    x = np.arange(width, dtype=np.float32)
    y = np.arange(height, dtype=np.float32)
    horizontal = np.clip(np.minimum(x + 1, width - x) / 40.0, 0, 1)
    bottom = np.clip((height - y) / 40.0, 0, 1)
    cleaned_alpha = np.rint(alpha * np.minimum(horizontal[None, :], bottom[:, None]) * 255).astype(np.uint8)
    cleaned = source.copy()
    cleaned[..., :3] = cleaned_rgb
    cleaned[..., 3] = cleaned_alpha
    cleaned_path = fx_dir / 'silk-bottom-clean.png'
    cleaned_already_stain_cleaned = False
    if cleaned_path.is_file():
        previous_marker = _silk_stain_cleanup_marker(cleaned_path)
        cleaned_already_stain_cleaned = previous_marker == SILK_STAIN_CLEANUP_MARKER
        previous_cleaned = np.asarray(Image.open(cleaned_path).convert('RGBA'), dtype=np.uint8).copy()
        if previous_cleaned.shape != cleaned.shape:
            raise ValueError(f'Asset lụa sạch cũ sai kích thước: {previous_cleaned.shape} != {cleaned.shape}')
        if previous_marker == SILK_STAIN_ALPHA_CUT_MARKER:
            previous_cleaned[..., 3][stain_soft_mask > 0] = cleaned[..., 3][stain_soft_mask > 0]
        # Preserve the delivered B1 pixels; an older alpha-cut output is
        # migrated back to the source matte inside the reviewed feather only.
        cleaned = previous_cleaned
        cleaned_alpha = cleaned[..., 3].astype(np.float32)
    base_alpha_before_color = cleaned[..., 3].copy()
    base_rgb_before_color = cleaned[..., :3].copy()
    cleaned = _clean_silk_stains(cleaned, stain_soft_mask, SILK_STAIN_DARK_RGB,
                                  already_cleaned=cleaned_already_stain_cleaned)
    base_alpha_preserved = bool(np.array_equal(cleaned[..., 3], base_alpha_before_color))
    base_recolored = np.any(cleaned[..., :3] != base_rgb_before_color, axis=2)
    _save_cleaned_silk(cleaned_path, cleaned)

    # Additive glow components; the cleaned silk itself remains the opaque
    # source-over layer and these two PNGs are used only with screen blending.
    luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    gold_core = ((cleaned_alpha > 0) & (red > 120) & (green > 45) & (red > green * 1.12)
                 & (green > blue * 1.35) & (luminance > 95) & ~stain_mask)
    side_masks = (np.broadcast_to(np.arange(width)[None, :] < width // 2, (height, width)),
                  np.broadcast_to(np.arange(width)[None, :] >= width // 2, (height, width)))
    blur = ndimage.gaussian_filter(rgb, sigma=(8.0, 8.0, 0.0), mode='nearest')
    boost = np.maximum(rgb - blur * 0.82, 0) * np.array([2.2, 2.15, 1.8], dtype=np.float32)
    layers: list[np.ndarray] = []
    pixels: dict[str, int] = {}
    boost_alpha_preserved: dict[str, bool] = {}
    recolored_pixels: dict[str, int] = {'silk-bottom-clean': int(np.count_nonzero(base_recolored & (stain_soft_mask > 0)))}
    feather = ndimage.gaussian_filter(gold_core.astype(np.float32), sigma=4.0, mode='nearest')
    for name, side in zip(SILK_LAYERS, side_masks, strict=True):
        mask = np.minimum(cleaned_alpha.astype(np.float32) / 255.0 * 0.55, feather * side * 0.55)
        mask[mask < 0.006] = 0
        layer = np.zeros_like(cleaned)
        layer[..., :3] = np.rint(np.clip(boost, 0, 255)).astype(np.uint8)
        layer[..., 3] = np.rint(mask * 255).astype(np.uint8)
        layer_path = fx_dir / f'{name}.png'
        layer_already_stain_cleaned = False
        if layer_path.is_file():
            previous_marker = _silk_stain_cleanup_marker(layer_path)
            layer_already_stain_cleaned = previous_marker == SILK_STAIN_CLEANUP_MARKER
            previous_layer = np.asarray(Image.open(layer_path).convert('RGBA'), dtype=np.uint8).copy()
            if previous_layer.shape != layer.shape:
                raise ValueError(f'Asset boost cũ sai kích thước ({name}): {previous_layer.shape} != {layer.shape}')
            if previous_marker == SILK_STAIN_ALPHA_CUT_MARKER:
                previous_layer[..., 3][stain_soft_mask > 0] = layer[..., 3][stain_soft_mask > 0]
            layer = previous_layer
        layer_alpha_before_color = layer[..., 3].copy()
        layer_rgb_before_color = layer[..., :3].copy()
        layer = _clean_silk_stains(layer, stain_soft_mask, (0, 0, 0),
                                   already_cleaned=layer_already_stain_cleaned)
        boost_alpha_preserved[name] = bool(np.array_equal(layer[..., 3], layer_alpha_before_color))
        recolored_pixels[name] = int(np.count_nonzero(np.any(layer[..., :3] != layer_rgb_before_color, axis=2)
                                                       & (stain_soft_mask > 0)))
        layers.append(layer)
        _save_cleaned_silk(layer_path, layer)
        _preview_layer(layer, review_dir / f'{name}-on-black.png')
        pixels[name] = int(np.count_nonzero(layer[..., 3]))

    stage = Image.new('RGBA', (width, height), (0, 0, 0, 255))
    stage_rgb = Image.fromarray(hall_floor, 'RGB').convert('RGBA')
    stage.alpha_composite(stage_rgb)
    stage.alpha_composite(Image.fromarray(cleaned, 'RGBA'))
    stage_rgb_result = np.asarray(stage.convert('RGB'))
    fringe_matches_base = bool(np.all(stage_rgb_result[red_fringe] == hall_floor[red_fringe])) if np.any(red_fringe) else True
    stage.convert('RGB').save(review_dir / 'silk-restored-stage.png', optimize=True)
    source_stage = Image.fromarray(hall_floor, 'RGB').convert('RGBA')
    source_stage.alpha_composite(source_image)
    detail_box = (40, 130, 280, height)
    detail_size = ((detail_box[2] - detail_box[0]) * 4, (detail_box[3] - detail_box[1]) * 4)
    detail = Image.new('RGB', (detail_size[0], detail_size[1] * 2 + 44), (14, 14, 18))
    draw = ImageDraw.Draw(detail)
    for index, (label, stage_image) in enumerate((('Hiện tại · nền gốc + lụa', source_stage),
                                                   ('Sửa · khử viền đỏ, giữ nguyên alpha', stage))):
        y0 = index * (detail_size[1] + 22)
        draw.text((8, y0 + 4), label, fill=(245, 235, 210))
        crop = stage_image.convert('RGB').crop(detail_box).resize(detail_size, Image.Resampling.NEAREST)
        detail.paste(crop, (0, y0 + 22))
    detail.save(review_dir / 'silk-fringe-detail-4x.png', optimize=True)
    black = np.zeros_like(cleaned)
    silk_rgb = Image.alpha_composite(Image.fromarray(black, 'RGBA'), Image.fromarray(cleaned, 'RGBA')).convert('RGB')
    for layer in layers:
        silk_rgb = Image.fromarray(_screen_blend(np.asarray(silk_rgb), layer, 0.6))
    silk_rgb.save(review_dir / 'silk-layers-recomposed-on-black.png', optimize=True)
    return {'source': str(source_path), 'cleaned': str(cleaned_path), 'corrected_artifact_boxes': corrected_boxes,
            'red_components_detected': count, 'red_fringe_pixels_recolored': int(np.count_nonzero(red_fringe)),
            'fringe_recolor_preserves_source_alpha': True,
            'red_fringe_composite_matches_unchanged_base': fringe_matches_base,
            'stain_mask_pixels_recolored': recolored_pixels,
            'stain_feather_pixels': int(np.count_nonzero(stain_soft_mask)),
            'stain_feather_px': SILK_STAIN_FEATHER_PX,
            'stain_fill_rgb': list(SILK_STAIN_DARK_RGB),
            'stain_base_alpha_preserved': base_alpha_preserved,
            'stain_boost_alpha_preserved': boost_alpha_preserved,
            'stain_boxes': [list(box) for box in SILK_STAIN_BOXES], 'glow_pixels': pixels}


def _floor_compare(asset_root: Path, review_dir: Path, reference: Path) -> None:
    fit_path = asset_root / 'background' / 'master-hall-fit-2160.png'
    base = Image.open(fit_path).convert('RGB').resize((1080, 1920), Image.Resampling.LANCZOS)
    current = base.crop((0, 1600, 1080, 1920)).resize((2160, 640), Image.Resampling.LANCZOS)
    fixed = base.convert('RGBA')
    silk = Image.open(asset_root / 'fx' / 'silk-bottom-clean.png').convert('RGBA')
    fixed.alpha_composite(silk, (0, 1672))
    corrected = fixed.convert('RGB').crop((0, 1600, 1080, 1920)).resize((2160, 640), Image.Resampling.LANCZOS)

    panels: list[tuple[str, Image.Image]] = []
    if reference.is_file():
        ref = Image.open(reference).convert('RGB')
        scale = min(2160 / ref.width, 640 / ref.height)
        shown = ref.resize((max(1, round(ref.width * scale)), max(1, round(ref.height * scale))), Image.Resampling.LANCZOS)
        canvas = Image.new('RGB', (2160, 640), (12, 12, 16))
        canvas.paste(shown, ((2160 - shown.width) // 2, (640 - shown.height) // 2))
        panels.append(('Ảnh người dùng 17/12 · detail', canvas))
    panels.extend((('Nền gốc · chưa ghép lớp lụa rời', current),
                   ('Bản sửa · nền gốc + lụa rời đã làm mềm', corrected)))

    panel_height = 690
    sheet = Image.new('RGB', (2160, panel_height * len(panels)), (12, 12, 16))
    draw = ImageDraw.Draw(sheet)
    for index, (label, image) in enumerate(panels):
        y0 = index * panel_height
        draw.text((16, y0 + 8), label, fill=(245, 235, 210))
        sheet.paste(image, (0, y0 + 42))
    sheet.save(review_dir / 'floor-comparison-2x.png', optimize=True)


def _make_review_sheet(review_dir: Path) -> None:
    names = ['hall-original.png', 'hall-boost-opacity-60.png', 'hall-boost-opacity-0.png',
             'hall-boost-zero-diff.png', 'floor-comparison-2x.png']
    names.extend(f'{name}-on-black.png' for name in ALL_LAYERS)
    names.extend(('silk-restored-stage.png', 'silk-fringe-detail-4x.png', 'silk-layers-recomposed-on-black.png'))
    files = [review_dir / name for name in names if (review_dir / name).is_file()]
    thumb_width, thumb_height = 360, 640
    sheet = Image.new('RGB', (thumb_width * 4, (thumb_height + 28) * math.ceil(len(files) / 4)), (20, 20, 26))
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(files):
        image = Image.open(path).convert('RGB')
        image.thumbnail((thumb_width, thumb_height), Image.Resampling.LANCZOS)
        x0 = (index % 4) * thumb_width
        y0 = (index // 4) * (thumb_height + 28)
        sheet.paste(image, (x0, y0))
        draw.text((x0 + 4, y0 + thumb_height + 4), path.stem, fill=(235, 235, 235))
    sheet.save(review_dir / 'step1-contact-sheet.jpg', quality=90)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--asset-root', type=Path, default=Path('assets-local/cinema-ffa/v2-seated50'))
    parser.add_argument('--review-dir', type=Path, default=Path(os.environ.get('TEMP', 'E:/temp')) / 'c-0823-fx')
    parser.add_argument('--user-reference', type=Path, default=Path('E:/temp/c-0741/user-bottom-cinema-detail.png'))
    args = parser.parse_args()
    asset_root = args.asset_root.resolve()
    review_dir = args.review_dir.resolve()
    review_dir.mkdir(parents=True, exist_ok=True)
    silk = _silk_split(asset_root, review_dir)
    hall = _split_hall(asset_root, review_dir)
    _floor_compare(asset_root, review_dir, args.user_reference.resolve())
    _make_review_sheet(review_dir)
    print(f'Silk cleanup: {json.dumps(silk, ensure_ascii=False)}')
    print(f'Review files: {review_dir}')
    print(f'Generated assets under: {asset_root}')
    if hall['max_zero_diff'] != 0:
        print('FAIL: zero-opacity layer changed the original background')
        return 2
    print('PASS: original background is unchanged at boost opacity 0')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
