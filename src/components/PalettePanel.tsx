interface PalettePanelProps {
  readonly activeColor: string;
  readonly brushSize: number;
  readonly onBrushSizeChange: (brushSize: number) => void;
  readonly onColorChange: (color: string) => void;
}

const defaultPalette = [
  "#171717",
  "#f4f0e8",
  "#e94560",
  "#ff9f1c",
  "#f7d154",
  "#4fb06d",
  "#2ec4b6",
  "#3a86ff",
  "#7353ba",
  "#b94672",
  "#8d6e63",
  "#7f8c8d",
  "#c2cad0",
  "#5fdd9d",
  "#ff6b6b",
  "#ffd166",
] as const;

export function PalettePanel({
  activeColor,
  brushSize,
  onBrushSizeChange,
  onColorChange,
}: PalettePanelProps) {
  return (
    <aside className="panel panel-left" aria-label="Tool settings">
      <section className="panel-section palette-section">
        <div className="section-heading">
          <h2>Color</h2>
          <span className="muted-value">{activeColor.toUpperCase()}</span>
        </div>

        <div className="active-color-row">
          <span className="active-color-preview" style={{ backgroundColor: activeColor }} />
          <label className="color-input-label">
            <span>Custom color</span>
            <input
              aria-label="Active color"
              onChange={(event) => onColorChange(event.target.value)}
              type="color"
              value={activeColor}
            />
          </label>
        </div>

        <div className="swatch-grid" aria-label="Color palette">
          {defaultPalette.map((color) => (
            <button
              aria-label={`Use ${color}`}
              aria-pressed={activeColor.toLowerCase() === color.toLowerCase()}
              className="swatch-button"
              data-active={activeColor.toLowerCase() === color.toLowerCase()}
              key={color}
              onClick={() => onColorChange(color)}
              style={{ backgroundColor: color }}
              title={color}
              type="button"
            />
          ))}
        </div>
      </section>

      <section className="panel-section brush-section">
        <div className="section-heading">
          <h2>Brush</h2>
          <span className="muted-value">{brushSize}px</span>
        </div>
        <label className="range-label">
          <span>Size</span>
          <input
            max="8"
            min="1"
            onChange={(event) => onBrushSizeChange(Number(event.target.value))}
            type="range"
            value={brushSize}
          />
        </label>
      </section>
    </aside>
  );
}
