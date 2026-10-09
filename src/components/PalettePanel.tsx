import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

interface PalettePanelProps {
  readonly activeColor: string;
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

export function PalettePanel({ activeColor, onColorChange }: PalettePanelProps) {
  const [isColorExpanded, setIsColorExpanded] = useState(false);
  const [hexColor, setHexColor] = useState(activeColor.toUpperCase());
  const [colorError, setColorError] = useState("");

  useEffect(() => {
    setHexColor(activeColor.toUpperCase());
    setColorError("");
  }, [activeColor]);

  return (
    <section className="palette-controls" aria-label="Colors">
      <div className="palette-bar">
        <button aria-label="Custom color" aria-expanded={isColorExpanded} aria-controls="custom-color-controls" className="custom-color-toggle" onClick={() => setIsColorExpanded((isExpanded) => !isExpanded)} title={`Custom color: ${activeColor.toUpperCase()}`} type="button">
          <span className="dock-color" style={{ backgroundColor: activeColor }} aria-hidden="true" />
          {isColorExpanded ? <ChevronUp /> : <ChevronDown />}
        </button>
        <div className="quick-palette" aria-label="Color palette">
          {defaultPalette.map((color) => (
            <button aria-label={`Use ${color}`} aria-pressed={activeColor.toLowerCase() === color} className="swatch-button" data-active={activeColor.toLowerCase() === color} key={color} onClick={() => onColorChange(color)} title={color} type="button">
              <span style={{ backgroundColor: color }} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      {isColorExpanded && (
        <form id="custom-color-controls" className="custom-color-controls" aria-label="Custom color settings" onSubmit={(event) => {
          event.preventDefault();
          const color = hexColor.trim();
          if (!/^#?[0-9a-f]{6}$/i.test(color)) {
            setColorError("Enter 6 hex digits, e.g. #005F69.");
            return;
          }
          setColorError("");
          const normalizedColor = `#${color.replace(/^#/, "")}`.toLowerCase();
          setHexColor(normalizedColor.toUpperCase());
          onColorChange(normalizedColor);
        }} noValidate>
          <label className="color-input-label">
            <span>Color picker</span>
            <input aria-label="Active color" type="color" value={activeColor} onChange={(event) => onColorChange(event.target.value)} />
          </label>
          <label className="select-label">
            <span>Hex color</span>
            <input aria-describedby={colorError ? "color-feedback" : undefined} aria-invalid={Boolean(colorError)} autoCapitalize="off" autoComplete="off" spellCheck={false} type="text" value={hexColor} onChange={(event) => setHexColor(event.target.value)} />
          </label>
          <button className="secondary-button" type="submit">Apply color</button>
          {colorError && <p id="color-feedback" className="resize-feedback" role="alert">{colorError}</p>}
        </form>
      )}
    </section>
  );
}
