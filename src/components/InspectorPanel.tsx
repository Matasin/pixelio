import { Copy, Eye, EyeOff, Layers, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { PixelDocument } from "../lib/pixel-document";
import { countPaintedPixels, MAX_CANVAS_SIZE } from "../lib/pixel-document";

interface InspectorPanelProps {
  readonly document: PixelDocument;
  readonly onAddLayer: () => void;
  readonly onDuplicateLayer: () => void;
  readonly onResize: (width: number, height: number) => void;
  readonly onRemoveLayer: () => void;
  readonly onSelectLayer: (layerId: string) => void;
  readonly onToggleLayerVisibility: (layerId: string) => void;
}

const canvasSizes = [16, 32, 64, 128, 256, 512] as const;

export function InspectorPanel({
  document,
  onAddLayer,
  onDuplicateLayer,
  onResize,
  onRemoveLayer,
  onSelectLayer,
  onToggleLayerVisibility,
}: InspectorPanelProps) {
  const paintedPixels = countPaintedPixels(document);
  const [width, setWidth] = useState(String(document.width));
  const [height, setHeight] = useState(String(document.height));
  const [sizeError, setSizeError] = useState("");
  useEffect(() => {
    setWidth(String(document.width));
    setHeight(String(document.height));
    setSizeError("");
  }, [document.width, document.height]);

  return (
    <aside className="panel panel-right" aria-label="Document settings">
      <section className="panel-section">
        <div className="section-heading">
          <h2>Document</h2>
          <span className="muted-value">
            {document.width} x {document.height}
          </span>
        </div>

        <dl className="stat-grid">
          <div>
            <dt>Painted</dt>
            <dd>{paintedPixels}</dd>
          </div>
          <div>
            <dt>Layers</dt>
            <dd>{document.layers.length}</dd>
          </div>
        </dl>

        <form className="resize-form" onSubmit={(event) => {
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
            {canvasSizes.map((size) => (
              <option key={size} value={size}>
                {size} x {size}
              </option>
            ))}
            </select>
          </label>
          <div className="resize-dimensions">
            <label className="select-label"><span>Width</span><input aria-describedby="resize-feedback" aria-invalid={Boolean(sizeError)} inputMode="numeric" type="number" min="1" max={MAX_CANVAS_SIZE} step="1" value={width} onChange={(event) => setWidth(event.target.value)} /></label>
            <label className="select-label"><span>Height</span><input aria-describedby="resize-feedback" aria-invalid={Boolean(sizeError)} inputMode="numeric" type="number" min="1" max={MAX_CANVAS_SIZE} step="1" value={height} onChange={(event) => setHeight(event.target.value)} /></label>
          </div>
          <p id="resize-feedback" className="resize-feedback" role={sizeError ? "alert" : undefined}>{sizeError || "1-512 px per side. Keeps pixels at the top left."}</p>
          <button className="secondary-button" type="submit">Resize canvas</button>
        </form>
      </section>

      <section className="panel-section">
        <div className="section-heading">
          <h2>Layers</h2>
          <span className="muted-value">Top first</span>
        </div>

        <div className="layer-actions">
          <button className="secondary-button" onClick={onAddLayer} type="button">
            <Plus />
            Add
          </button>
          <button className="secondary-button" onClick={onDuplicateLayer} type="button">
            <Copy />
            Copy
          </button>
          <button className="secondary-button" onClick={onRemoveLayer} type="button">
            <Trash2 />
            Remove
          </button>
        </div>

        <div className="layers-list">
          {[...document.layers].reverse().map((layer) => {
            const isActive = layer.id === document.activeLayerId;

            return (
              <div className="layer-row" data-active={isActive} key={layer.id}>
                <button
                  aria-label={layer.isVisible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                  className="icon-button layer-visibility-button"
                  onClick={() => onToggleLayerVisibility(layer.id)}
                  title={layer.isVisible ? "Hide layer" : "Show layer"}
                  type="button"
                >
                  {layer.isVisible ? <Eye /> : <EyeOff />}
                </button>
                <button className="layer-select-button" onClick={() => onSelectLayer(layer.id)} type="button">
                  <Layers />
                  <span>{layer.name}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
