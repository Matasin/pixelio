export type Tool = "pencil" | "eraser" | "fill" | "picker" | "inspect" | "select" | "hand";

export type PixelColor = string | null;

export interface PixelRun {
  readonly color: PixelColor;
  readonly count: number;
}

export const getPixelRuns = (pixels: readonly PixelColor[]): PixelRun[] => {
  const runs: PixelRun[] = [];

  for (const color of pixels) {
    const previousRun = runs[runs.length - 1];

    if (previousRun && previousRun.color === color) {
      runs[runs.length - 1] = { color, count: previousRun.count + 1 };
      continue;
    }

    runs.push({ color, count: 1 });
  }

  return runs;
};

export interface PixelPoint {
  readonly x: number;
  readonly y: number;
}

export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PixelLayer {
  readonly id: string;
  readonly name: string;
  readonly isVisible: boolean;
  readonly pixels: readonly PixelColor[];
}

export interface PixelDocument {
  readonly width: number;
  readonly height: number;
  readonly layers: readonly PixelLayer[];
  readonly activeLayerId: string;
}

export const DEFAULT_CANVAS_SIZE = 32;
export const MAX_CANVAS_SIZE = 512;

export const resizePixelDocument = (document: PixelDocument, width: number, height: number): PixelDocument => {
  if (![width, height].every((size) => Number.isInteger(size) && size >= 1 && size <= MAX_CANVAS_SIZE)) {
    throw new RangeError(`Canvas dimensions must be integers from 1 to ${MAX_CANVAS_SIZE}`);
  }

  if (width === document.width && height === document.height) {
    return document;
  }

  return {
    ...document,
    width,
    height,
    layers: document.layers.map((layer) => ({
      ...layer,
      pixels: Array.from({ length: width * height }, (_, index) => {
        const x = index % width;
        const y = Math.floor(index / width);
        return x < document.width && y < document.height ? layer.pixels[y * document.width + x] : null;
      }),
    })),
  };
};

export const getLinePoints = (start: PixelPoint, end: PixelPoint): PixelPoint[] => {
  const steps = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y));
  if (!steps) return [end];
  return Array.from({ length: steps + 1 }, (_, step) => ({
    x: Math.round(start.x + (end.x - start.x) * step / steps),
    y: Math.round(start.y + (end.y - start.y) * step / steps),
  }));
};

const createLayerId = (): string => `layer-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const createEmptyPixels = (width: number, height: number): PixelColor[] =>
  Array.from({ length: width * height }, () => null);

export const createPixelDocument = (
  width = DEFAULT_CANVAS_SIZE,
  height = DEFAULT_CANVAS_SIZE,
): PixelDocument => {
  const layerId = createLayerId();

  return {
    width,
    height,
    activeLayerId: layerId,
    layers: [
      {
        id: layerId,
        name: "Layer 1",
        isVisible: true,
        pixels: createEmptyPixels(width, height),
      },
    ],
  };
};

export const getPixelIndex = (width: number, point: PixelPoint): number => point.y * width + point.x;

export const isPointInsideDocument = (document: PixelDocument, point: PixelPoint): boolean =>
  point.x >= 0 && point.x < document.width && point.y >= 0 && point.y < document.height;

export const isPointInsideRect = (rect: PixelRect, point: PixelPoint): boolean =>
  point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height;

export const getActiveLayer = (document: PixelDocument): PixelLayer =>
  document.layers.find((layer) => layer.id === document.activeLayerId) ?? document.layers[0];

const updateActiveLayerPixels = (
  document: PixelDocument,
  updatePixels: (pixels: PixelColor[]) => PixelColor[],
): PixelDocument => {
  const activeLayer = getActiveLayer(document);

  return {
    ...document,
    layers: document.layers.map((layer) => {
      if (layer.id !== activeLayer.id) {
        return layer;
      }

      return {
        ...layer,
        pixels: updatePixels([...layer.pixels]),
      };
    }),
  };
};

const normalizeBrushSize = (brushSize: number): number => Math.max(1, Math.min(8, Math.round(brushSize)));

export const drawPoint = (
  document: PixelDocument,
  point: PixelPoint,
  color: PixelColor,
  brushSize: number,
): PixelDocument => drawPoints(document, [point], color, brushSize);

export const drawPoints = (
  document: PixelDocument,
  points: readonly PixelPoint[],
  color: PixelColor,
  brushSize: number,
): PixelDocument => {
  const size = normalizeBrushSize(brushSize);
  const radius = Math.floor(size / 2);
  let hasChanged = false;

  const nextDocument = updateActiveLayerPixels(document, (pixels) => {
    for (const point of points) {
      if (!isPointInsideDocument(document, point)) continue;
      for (let y = point.y - radius; y < point.y - radius + size; y += 1) {
        for (let x = point.x - radius; x < point.x - radius + size; x += 1) {
          const nextPoint = { x, y };

          if (!isPointInsideDocument(document, nextPoint)) {
            continue;
          }

          const pixelIndex = getPixelIndex(document.width, nextPoint);

          if (pixels[pixelIndex] === color) {
            continue;
          }

          pixels[pixelIndex] = color;
          hasChanged = true;
        }
      }
    }

    return pixels;
  });

  return hasChanged ? nextDocument : document;
};

export const floodFill = (document: PixelDocument, startPoint: PixelPoint, color: PixelColor): PixelDocument => {
  if (!isPointInsideDocument(document, startPoint)) {
    return document;
  }

  const activeLayer = getActiveLayer(document);
  const startIndex = getPixelIndex(document.width, startPoint);
  const targetColor = activeLayer.pixels[startIndex];

  if (targetColor === color) {
    return document;
  }

  const queuedPoints: PixelPoint[] = [startPoint];
  const visited = new Set<number>();

  return updateActiveLayerPixels(document, (pixels) => {
    while (queuedPoints.length) {
      const point = queuedPoints.pop();

      if (!point || !isPointInsideDocument(document, point)) {
        continue;
      }

      const pixelIndex = getPixelIndex(document.width, point);

      if (visited.has(pixelIndex) || pixels[pixelIndex] !== targetColor) {
        continue;
      }

      visited.add(pixelIndex);
      pixels[pixelIndex] = color;
      queuedPoints.push(
        { x: point.x + 1, y: point.y },
        { x: point.x - 1, y: point.y },
        { x: point.x, y: point.y + 1 },
        { x: point.x, y: point.y - 1 },
      );
    }

    return pixels;
  });
};

export const pickCompositeColor = (document: PixelDocument, point: PixelPoint): PixelColor => {
  if (!isPointInsideDocument(document, point)) {
    return null;
  }

  const pixelIndex = getPixelIndex(document.width, point);

  for (let layerIndex = document.layers.length - 1; layerIndex >= 0; layerIndex -= 1) {
    const layer = document.layers[layerIndex];

    if (!layer.isVisible) {
      continue;
    }

    const color = layer.pixels[pixelIndex];

    if (color) {
      return color;
    }
  }

  return null;
};

export const compositePixels = (document: PixelDocument): PixelColor[] =>
  Array.from({ length: document.width * document.height }, (_, pixelIndex) => {
    for (let layerIndex = document.layers.length - 1; layerIndex >= 0; layerIndex -= 1) {
      const layer = document.layers[layerIndex];

      if (!layer.isVisible) {
        continue;
      }

      const color = layer.pixels[pixelIndex];

      if (color) {
        return color;
      }
    }

    return null;
  });

export const clearActiveLayer = (document: PixelDocument): PixelDocument =>
  updateActiveLayerPixels(document, () => createEmptyPixels(document.width, document.height));

export const clearActiveLayerSelection = (document: PixelDocument, rect: PixelRect): PixelDocument => {
  let hasChanged = false;
  const nextDocument = updateActiveLayerPixels(document, (pixels) => {
    for (let y = Math.max(0, rect.y); y < Math.min(document.height, rect.y + rect.height); y += 1) {
      for (let x = Math.max(0, rect.x); x < Math.min(document.width, rect.x + rect.width); x += 1) {
        const index = getPixelIndex(document.width, { x, y });
        if (pixels[index] === null) continue;
        pixels[index] = null;
        hasChanged = true;
      }
    }
    return pixels;
  });
  return hasChanged ? nextDocument : document;
};

export const moveActiveLayerSelection = (
  document: PixelDocument,
  rect: PixelRect,
  delta: PixelPoint,
): PixelDocument => {
  if (!rect.width || !rect.height || (!delta.x && !delta.y)) {
    return document;
  }

  let hasChanged = false;

  const nextDocument = updateActiveLayerPixels(document, (pixels) => {
    const selectedPixels: PixelColor[] = [];

    for (let y = 0; y < rect.height; y += 1) {
      for (let x = 0; x < rect.width; x += 1) {
        const sourcePoint = { x: rect.x + x, y: rect.y + y };
        const sourceColor = isPointInsideDocument(document, sourcePoint)
          ? pixels[getPixelIndex(document.width, sourcePoint)]
          : null;

        selectedPixels.push(sourceColor);
      }
    }

    for (let y = 0; y < rect.height; y += 1) {
      for (let x = 0; x < rect.width; x += 1) {
        const sourcePoint = { x: rect.x + x, y: rect.y + y };

        if (!isPointInsideDocument(document, sourcePoint)) {
          continue;
        }

        const sourceIndex = getPixelIndex(document.width, sourcePoint);

        if (pixels[sourceIndex] !== null) {
          hasChanged = true;
        }

        pixels[sourceIndex] = null;
      }
    }

    selectedPixels.forEach((color, selectedPixelIndex) => {
      if (!color) {
        return;
      }

      const localX = selectedPixelIndex % rect.width;
      const localY = Math.floor(selectedPixelIndex / rect.width);
      const targetPoint = {
        x: rect.x + localX + delta.x,
        y: rect.y + localY + delta.y,
      };

      if (!isPointInsideDocument(document, targetPoint)) {
        hasChanged = true;
        return;
      }

      const targetIndex = getPixelIndex(document.width, targetPoint);

      if (pixels[targetIndex] !== color) {
        hasChanged = true;
      }

      pixels[targetIndex] = color;
    });

    return pixels;
  });

  return hasChanged ? nextDocument : document;
};

export const addLayer = (document: PixelDocument): PixelDocument => {
  const layerId = createLayerId();

  return {
    ...document,
    activeLayerId: layerId,
    layers: [
      ...document.layers,
      {
        id: layerId,
        name: `Layer ${document.layers.length + 1}`,
        isVisible: true,
        pixels: createEmptyPixels(document.width, document.height),
      },
    ],
  };
};

export const duplicateActiveLayer = (document: PixelDocument): PixelDocument => {
  const activeLayer = getActiveLayer(document);
  const layerId = createLayerId();

  return {
    ...document,
    activeLayerId: layerId,
    layers: [
      ...document.layers,
      {
        ...activeLayer,
        id: layerId,
        name: `${activeLayer.name} copy`,
        pixels: [...activeLayer.pixels],
      },
    ],
  };
};

export const removeActiveLayer = (document: PixelDocument): PixelDocument => {
  if (document.layers.length <= 1) {
    return clearActiveLayer(document);
  }

  const activeLayerIndex = document.layers.findIndex((layer) => layer.id === document.activeLayerId);
  const nextLayers = document.layers.filter((layer) => layer.id !== document.activeLayerId);
  const nextActiveLayer = nextLayers[Math.max(0, activeLayerIndex - 1)] ?? nextLayers[0];

  return {
    ...document,
    layers: nextLayers,
    activeLayerId: nextActiveLayer.id,
  };
};

export const setActiveLayer = (document: PixelDocument, layerId: string): PixelDocument => {
  if (!document.layers.some((layer) => layer.id === layerId)) {
    return document;
  }

  return {
    ...document,
    activeLayerId: layerId,
  };
};

export const toggleLayerVisibility = (document: PixelDocument, layerId: string): PixelDocument => ({
  ...document,
  layers: document.layers.map((layer) => {
    if (layer.id !== layerId) {
      return layer;
    }

    return {
      ...layer,
      isVisible: !layer.isVisible,
    };
  }),
});

export const exportDocumentAsPng = (document: PixelDocument, scale = 16): void => {
  // Keep exports within a 2048px edge to avoid oversized canvas allocations on iPad.
  scale = Math.min(scale, Math.floor(2048 / Math.max(document.width, document.height)));
  const canvas = window.document.createElement("canvas");
  canvas.width = document.width * scale;
  canvas.height = document.height * scale;

  const context = canvas.getContext("2d");

  if (!context) {
    return;
  }

  context.imageSmoothingEnabled = false;

  compositePixels(document).forEach((color, pixelIndex) => {
    if (!color) {
      return;
    }

    const x = pixelIndex % document.width;
    const y = Math.floor(pixelIndex / document.width);
    context.fillStyle = color;
    context.fillRect(x * scale, y * scale, scale, scale);
  });

  canvas.toBlob((blob) => {
    if (!blob) {
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `pixelio-${document.width}x${document.height}.png`;
    link.click();
    URL.revokeObjectURL(url);
  });
};

export const countPaintedPixels = (document: PixelDocument): number =>
  compositePixels(document).filter(Boolean).length;
