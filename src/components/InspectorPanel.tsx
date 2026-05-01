import { Copy, Eye, EyeOff, Layers, Plus, Trash2 } from "lucide-react";
import type { PixelDocument } from "../lib/pixel-document";
import { countPaintedPixels } from "../lib/pixel-document";

interface InspectorPanelProps {
  readonly document: PixelDocument;
  readonly newDocumentSize: number;
  readonly onAddLayer: () => void;
  readonly onDuplicateLayer: () => void;
  readonly onNewDocumentSizeChange: (size: number) => void;
  readonly onRemoveLayer: () => void;
  readonly onSelectLayer: (layerId: string) => void;
  readonly onToggleLayerVisibility: (layerId: string) => void;
}

const canvasSizes = [16, 24, 32, 48, 64] as const;

export function InspectorPanel({
  document,
  newDocumentSize,
  onAddLayer,
  onDuplicateLayer,
  onNewDocumentSizeChange,
  onRemoveLayer,
  onSelectLayer,
  onToggleLayerVisibility,
}: InspectorPanelProps) {
  const paintedPixels = countPaintedPixels(document);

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

        <label className="select-label">
          <span>Canvas size</span>
          <select
            onChange={(event) => onNewDocumentSizeChange(Number(event.target.value))}
            value={newDocumentSize}
          >
            {canvasSizes.map((size) => (
              <option key={size} value={size}>
                {size} x {size}
              </option>
            ))}
          </select>
        </label>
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
