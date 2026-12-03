export interface Crop {
  /** 1 shows the largest square that fits; 3 shows a third of it. */
  zoom: number;
  /** -1 is the left or top edge, 0 the centre, 1 the right or bottom edge. */
  panX: number;
  panY: number;
}

export const DEFAULT_CROP: Crop = { zoom: 1, panX: 0, panY: 0 };
export const MAX_ZOOM = 3;
export const AVATAR_PIXELS = 256;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * The square of the source image that the crop selects, in image pixels. Pan is a fraction of the
 * room left over, so the square can never leave the image whatever the zoom is.
 */
export function cropSquare(
  width: number,
  height: number,
  crop: Crop,
): { x: number; y: number; size: number } {
  const size = Math.min(width, height) / clamp(crop.zoom, 1, MAX_ZOOM);
  return {
    x: ((width - size) * (clamp(crop.panX, -1, 1) + 1)) / 2,
    y: ((height - size) * (clamp(crop.panY, -1, 1) + 1)) / 2,
    size,
  };
}

/** Moves the pan by a drag of (dx, dy) screen pixels over a preview `viewport` pixels wide. */
export function dragCrop(
  crop: Crop,
  width: number,
  height: number,
  dx: number,
  dy: number,
  viewport: number,
): Crop {
  const { size } = cropSquare(width, height, crop);
  const imagePerScreen = size / viewport;
  // Dragging right shows more of the left side, so the pan moves the other way.
  const shift = (slack: number, delta: number) => (slack === 0 ? 0 : (-delta * imagePerScreen * 2) / slack);
  return {
    zoom: crop.zoom,
    panX: clamp(crop.panX + shift(width - size, dx), -1, 1),
    panY: clamp(crop.panY + shift(height - size, dy), -1, 1),
  };
}
