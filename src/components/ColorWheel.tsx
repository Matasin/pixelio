import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { hexToHsv, hsvToHex, hueAtPoint, shadeAtPoint, shadePosition, type HsvColor } from "../lib/color-wheel";

interface ColorWheelProps {
  readonly activeColor: string;
  readonly onColorChange: (color: string) => void;
}

export function ColorWheel({ activeColor, onColorChange }: ColorWheelProps) {
  const activeHex = activeColor.toLowerCase();
  const [selection, setSelection] = useState(() => ({ hex: activeHex, color: hexToHsv(activeHex) }));
  const discRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; control: "hue" | "shade" } | null>(null);

  // Sync external colors before another input event can use the previous shade.
  if (selection.hex !== activeHex) {
    setSelection({ hex: activeHex, color: hexToHsv(activeHex, selection.color) });
  }
  const color = selection.color;

  useEffect(() => {
    const disc = discRef.current;
    if (!disc) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 200;
    const context = canvas.getContext("2d");
    if (!context) return;
    const image = context.createImageData(200, 200);
    const pureColor = hsvToHex({ hue: color.hue, saturation: 1, value: 1 });
    const channels = [1, 3, 5].map((offset) => parseInt(pureColor.slice(offset, offset + 2), 16));
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 200; x++) {
        const { saturation, value } = shadeAtPoint(x / 199 * 2 - 1, y / 199 * 2 - 1);
        const offset = (y * 200 + x) * 4;
        channels.forEach((channel, index) => { image.data[offset + index] = Math.round(value * (255 + (channel - 255) * saturation)); });
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    disc.style.backgroundImage = `url(${canvas.toDataURL()})`;
  }, [color.hue]);

  const changeColor = (next: HsvColor) => {
    const hex = hsvToHex(next);
    setSelection({ hex, color: next });
    onColorChange(hex);
  };

  const updatePointer = (event: PointerEvent<HTMLDivElement>, control: "hue" | "shade") => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left - bounds.width / 2) / (bounds.width / 2);
    const y = (event.clientY - bounds.top - bounds.height / 2) / (bounds.height / 2);
    changeColor(control === "hue" ? { ...color, hue: hueAtPoint(x, y) } : { ...color, ...shadeAtPoint(x / 0.6, y / 0.6, color.saturation) });
  };

  const startPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || dragRef.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const radius = Math.hypot(event.clientX - bounds.left - bounds.width / 2, event.clientY - bounds.top - bounds.height / 2) / (bounds.width / 2);
    if (radius > 1 || (radius > 0.6 && radius < 0.64)) return;
    const control = radius <= 0.6 ? "shade" : "hue";
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, control };
    updatePointer(event, control);
  };

  const endPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const changeHueByKey = (event: KeyboardEvent<HTMLDivElement>) => {
    let hue = color.hue;
    const step = event.shiftKey ? 10 : 1;
    switch (event.key) {
      case "ArrowRight": case "ArrowUp": hue += step; break;
      case "ArrowLeft": case "ArrowDown": hue -= step; break;
      case "Home": hue = 0; break;
      case "End": hue = 359; break;
      default: return;
    }
    event.preventDefault();
    changeColor({ ...color, hue: (hue + 360) % 360 });
  };

  const hueRadians = color.hue * Math.PI / 180;
  const shade = shadePosition(color);
  return (
    <div className="color-wheel" onPointerDown={startPointer} onPointerMove={(event) => {
      if (dragRef.current?.pointerId === event.pointerId) updatePointer(event, dragRef.current.control);
    }} onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer}>
      <div className="hue-ring" role="slider" aria-label="Hue" aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(color.hue) % 360} aria-valuetext={`${Math.round(color.hue) % 360} degrees`} tabIndex={0} onKeyDown={changeHueByKey}>
        <span className="color-wheel-marker hue-marker" aria-hidden="true" style={{ left: `${50 + Math.sin(hueRadians) * 41}%`, top: `${50 - Math.cos(hueRadians) * 41}%`, backgroundColor: hsvToHex({ hue: color.hue, saturation: 1, value: 1 }) }} />
      </div>
      <div className="shade-disc" ref={discRef} role="group" aria-label="Color shade">
        <span className="color-wheel-marker shade-marker" aria-hidden="true" style={{ left: `${(shade.x + 1) * 50}%`, top: `${(shade.y + 1) * 50}%`, backgroundColor: activeColor }} />
        <input className="sr-only" aria-label="Saturation" type="range" min={0} max={100} value={color.saturation * 100} onChange={(event) => changeColor({ ...color, saturation: Number(event.target.value) / 100 })} />
        <input className="sr-only" aria-label="Brightness" type="range" min={0} max={100} value={color.value * 100} onChange={(event) => changeColor({ ...color, value: Number(event.target.value) / 100 })} />
      </div>
    </div>
  );
}
