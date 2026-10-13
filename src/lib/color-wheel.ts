export interface HsvColor {
  readonly hue: number;
  readonly saturation: number;
  readonly value: number;
}

const clamp = (value: number, minimum: number, maximum: number): number => Math.min(maximum, Math.max(minimum, value));

export function hexToHsv(hex: string, previous: HsvColor = { hue: 0, saturation: 1, value: 1 }): HsvColor {
  const red = parseInt(hex.slice(1, 3), 16) / 255;
  const green = parseInt(hex.slice(3, 5), 16) / 255;
  const blue = parseInt(hex.slice(5, 7), 16) / 255;
  const value = Math.max(red, green, blue);
  const difference = value - Math.min(red, green, blue);
  if (value === 0) return { ...previous, value: 0 };
  if (difference === 0) return { hue: previous.hue, saturation: 0, value };
  const sector = value === red ? (green - blue) / difference : value === green ? (blue - red) / difference + 2 : (red - green) / difference + 4;
  return { hue: (sector * 60 + 360) % 360, saturation: difference / value, value };
}

export function hsvToHex({ hue, saturation, value }: HsvColor): string {
  const channel = (offset: number): string => {
    const sector = (offset + hue / 60) % 6;
    const intensity = value * (1 - saturation * Math.max(0, Math.min(sector, 4 - sector, 1)));
    return Math.round(intensity * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

export const hueAtPoint = (x: number, y: number): number => (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;

// Stretch each horizontal shade row to the circle's edge so every HSV color is reachable.
export function shadeAtPoint(x: number, y: number, previousSaturation = 0.5): Pick<HsvColor, "saturation" | "value"> {
  const vertical = clamp(y, -1, 1);
  const halfWidth = Math.sqrt(1 - vertical * vertical);
  return {
    saturation: halfWidth === 0 ? previousSaturation : (clamp(x / halfWidth, -1, 1) + 1) / 2,
    value: (1 - vertical) / 2,
  };
}

export function shadePosition({ saturation, value }: HsvColor): { x: number; y: number } {
  const y = 1 - value * 2;
  return { x: (saturation * 2 - 1) * Math.sqrt(1 - y * y), y };
}
