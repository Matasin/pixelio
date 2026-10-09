import { useEffect, useState } from "react";
import { MAX_CANVAS_SIZE } from "../lib/pixel-document";

interface CanvasSizeControlsProps {
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly onResize: (width: number, height: number) => void;
}

const canvasSizes = [16, 32, 64, 128, 256, 512] as const;

export function CanvasSizeControls({ canvasWidth, canvasHeight, onResize }: CanvasSizeControlsProps) {
  const [width, setWidth] = useState(String(canvasWidth));
  const [height, setHeight] = useState(String(canvasHeight));
  const [sizeError, setSizeError] = useState("");

  useEffect(() => {
    setWidth(String(canvasWidth));
    setHeight(String(canvasHeight));
    setSizeError("");
  }, [canvasWidth, canvasHeight]);

  return (
    <form id="canvas-size-controls" className="resize-form" aria-label="Canvas dimensions" onSubmit={(event) => {
      event.preventDefault();
      const dimensions = [Number(width), Number(height)];
      if (!dimensions.every((size) => Number.isInteger(size) && size >= 1 && size <= MAX_CANVAS_SIZE)) {
        setSizeError(`Enter whole numbers from 1 to ${MAX_CANVAS_SIZE}.`);
        return;
      }
      setSizeError("");
      onResize(dimensions[0], dimensions[1]);
    }} noValidate>
      <label className="select-label">
        <span>Size preset</span>
        <select onChange={(event) => {
          if (!event.target.value) return;
          setWidth(event.target.value);
          setHeight(event.target.value);
        }} value={width === height && canvasSizes.some((size) => String(size) === width) ? width : ""}>
          <option value="">Custom</option>
          {canvasSizes.map((size) => <option key={size} value={size}>{size} x {size}</option>)}
        </select>
      </label>
      <div className="resize-dimensions">
        <label className="select-label"><span>Width</span><input aria-describedby="resize-feedback" aria-invalid={Boolean(sizeError)} inputMode="numeric" type="number" min="1" max={MAX_CANVAS_SIZE} step="1" value={width} onChange={(event) => setWidth(event.target.value)} /></label>
        <label className="select-label"><span>Height</span><input aria-describedby="resize-feedback" aria-invalid={Boolean(sizeError)} inputMode="numeric" type="number" min="1" max={MAX_CANVAS_SIZE} step="1" value={height} onChange={(event) => setHeight(event.target.value)} /></label>
      </div>
      <button className="secondary-button" type="submit">Resize canvas</button>
      <p id="resize-feedback" className="resize-feedback" role={sizeError ? "alert" : undefined}>{sizeError || "1-512 px per side. Keeps pixels at the top left."}</p>
    </form>
  );
}
