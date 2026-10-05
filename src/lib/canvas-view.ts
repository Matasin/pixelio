import type { PixelPoint, Tool } from "./pixel-document";

export interface CanvasView {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export type ViewAction = "in" | "out" | "fit";
export interface ViewCommand {
  readonly sequence: number;
  readonly action: ViewAction;
}

export const clampScale = (scale: number): number => Math.max(0.1, Math.min(48, scale));

export const fitCanvasView = (width: number, height: number, viewportWidth: number, viewportHeight: number): CanvasView => {
  const scale = clampScale(Math.min((viewportWidth - 40) / width, (viewportHeight - 40) / height, 24));
  return { x: (viewportWidth - width * scale) / 2, y: (viewportHeight - height * scale) / 2, scale };
};

export const pointToPixel = (view: CanvasView, point: PixelPoint): PixelPoint => ({
  x: Math.floor((point.x - view.x) / view.scale),
  y: Math.floor((point.y - view.y) / view.scale),
});

export const zoomCanvasView = (view: CanvasView, anchor: PixelPoint, requestedScale: number): CanvasView => {
  const scale = clampScale(requestedScale);
  const ratio = scale / view.scale;
  return { x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio, scale };
};

export const shouldPan = (pointerType: string, tool: Tool, isSpacePressed: boolean, button: number): boolean =>
  pointerType === "touch" || tool === "hand" || (pointerType === "mouse" && (isSpacePressed || button === 1));
