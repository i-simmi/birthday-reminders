import { type PointerEvent, useEffect, useId, useRef, useState } from "react";
import { AVATAR_PIXELS, type Crop, DEFAULT_CROP, MAX_ZOOM, cropSquare, dragCrop } from "./crop.ts";

const PREVIEW = 220;

/**
 * Crops a chosen photo to a square (shown as a circle). The preview and the saved picture are drawn
 * by the same function, so what is saved is what was shown. The sliders do everything the drag does,
 * so the crop works from the keyboard too. The result is a 256 px JPEG data URL; the original file
 * is never stored or uploaded.
 */
export function AvatarCropper({
  file,
  onDone,
  onCancel,
}: {
  file: File;
  onDone: (dataUrl: string) => void;
  onCancel: () => void;
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [crop, setCrop] = useState<Crop>(DEFAULT_CROP);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragFrom = useRef<{ x: number; y: number } | null>(null);
  const id = useId();

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const loaded = new Image();
    loaded.onload = () => {
      setImage(loaded);
    };
    loaded.onerror = () => {
      setFailed(true);
    };
    loaded.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context || !image) return;
    const { x, y, size } = cropSquare(image.naturalWidth, image.naturalHeight, crop);
    context.clearRect(0, 0, PREVIEW, PREVIEW);
    context.drawImage(image, x, y, size, size, 0, 0, PREVIEW, PREVIEW);
  }, [image, crop]);

  if (failed) {
    return (
      <div className="cropper">
        <p className="field__error" role="alert">
          That file could not be opened as a picture. Try a JPEG or PNG.
        </p>
        <button type="button" className="btn btn--small" onClick={onCancel}>
          Back
        </button>
      </div>
    );
  }

  const save = () => {
    if (!image) return;
    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_PIXELS;
    canvas.height = AVATAR_PIXELS;
    const context = canvas.getContext("2d");
    if (!context) return;
    const { x, y, size } = cropSquare(image.naturalWidth, image.naturalHeight, crop);
    context.drawImage(image, x, y, size, size, 0, 0, AVATAR_PIXELS, AVATAR_PIXELS);
    onDone(canvas.toDataURL("image/jpeg", 0.85));
  };

  const handleDrag = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!dragFrom.current || !image) return;
    const dx = event.clientX - dragFrom.current.x;
    const dy = event.clientY - dragFrom.current.y;
    dragFrom.current = { x: event.clientX, y: event.clientY };
    setCrop((current) => dragCrop(current, image.naturalWidth, image.naturalHeight, dx, dy, PREVIEW));
  };

  const slider = (label: string, key: keyof Crop, min: number, max: number) => (
    <label className="cropper__slider" htmlFor={`${id}-${key}`}>
      <span>{label}</span>
      <input
        id={`${id}-${key}`}
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={crop[key]}
        onChange={(event) => {
          setCrop((current) => ({ ...current, [key]: Number(event.target.value) }));
        }}
      />
    </label>
  );

  return (
    <div className="cropper">
      <canvas
        ref={canvasRef}
        className="cropper__preview"
        width={PREVIEW}
        height={PREVIEW}
        role="img"
        aria-label="Photo preview. Drag to move it, or use the sliders."
        onPointerDown={(event) => {
          dragFrom.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={handleDrag}
        onPointerUp={() => {
          dragFrom.current = null;
        }}
      />
      <div className="cropper__controls">
        {slider("Zoom", "zoom", 1, MAX_ZOOM)}
        {slider("Left to right", "panX", -1, 1)}
        {slider("Top to bottom", "panY", -1, 1)}
        <p className="field__hint">The photo is cropped and kept on this device only.</p>
        <div className="cropper__actions">
          <button type="button" className="btn btn--small" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn--small btn--primary" onClick={save} disabled={!image}>
            Use this photo
          </button>
        </div>
      </div>
    </div>
  );
}
