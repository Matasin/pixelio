import type { PixelDocument, PixelLayer } from "./pixel-document";
import { createPixelDocument, MAX_CANVAS_SIZE } from "./pixel-document";

const STORAGE_KEY = "pixelio.document.v1";

const isPixelLayer = (value: unknown, width: number, height: number): value is PixelLayer => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const layer = value as Partial<PixelLayer>;

  return (
    typeof layer.id === "string" &&
    typeof layer.name === "string" &&
    typeof layer.isVisible === "boolean" &&
    Array.isArray(layer.pixels) &&
    layer.pixels.length === width * height &&
    layer.pixels.every((pixel) => pixel === null || typeof pixel === "string")
  );
};

export const loadSavedDocument = (): PixelDocument => {
  const savedDocument = window.localStorage.getItem(STORAGE_KEY);

  if (!savedDocument) {
    return createPixelDocument();
  }

  try {
    const parsedDocument = JSON.parse(savedDocument) as Partial<PixelDocument>;
    const width = parsedDocument.width;
    const height = parsedDocument.height;
    const layers = parsedDocument.layers;
    const activeLayerId = parsedDocument.activeLayerId;

    if (
      typeof width !== "number" ||
      typeof height !== "number" ||
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width > MAX_CANVAS_SIZE ||
      height > MAX_CANVAS_SIZE ||
      !Array.isArray(layers) ||
      !layers.length ||
      typeof activeLayerId !== "string" ||
      !layers.every((layer) => isPixelLayer(layer, width, height)) ||
      !layers.some((layer) => layer.id === activeLayerId)
    ) {
      return createPixelDocument();
    }

    return {
      width,
      height,
      activeLayerId,
      layers,
    };
  } catch {
    return createPixelDocument();
  }
};

export const saveDocument = (document: PixelDocument): void => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(document));
};
