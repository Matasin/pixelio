import { useEffect, useMemo, useRef, useState } from "react";
import type { PixelDocument, PixelPoint, Tool } from "../lib/pixel-document";
import { compositePixels } from "../lib/pixel-document";

interface EditorCanvasProps {
  readonly activeColor: string;
  readonly document: PixelDocument;
  readonly isGridVisible: boolean;
  readonly onDraw: (point: PixelPoint) => void;
  readonly onEndStroke: () => void;
  readonly onFill: (point: PixelPoint) => void;
  readonly onPickColor: (point: PixelPoint) => void;
  readonly tool: Tool;
  readonly zoom: number;
}

const transparentSquareSize = 12;

export function EditorCanvas({
  activeColor,
  document,
  isGridVisible,
  onDraw,
  onEndStroke,
  onFill,
  onPickColor,
  tool,
  zoom,
}: EditorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverPoint, setHoverPoint] = useState<PixelPoint | null>(null);
  const isDrawingRef = useRef(false);
  const composite = useMemo(() => compositePixels(document), [document]);
  const canvasWidth = document.width * zoom;
  const canvasHeight = document.height * zoom;

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const context = canvas.getContext("2d");

    if (!context) {
      return;
    }

    const devicePixelRatio = window.devicePixelRatio || 1;
    canvas.width = canvasWidth * devicePixelRatio;
    canvas.height = canvasHeight * devicePixelRatio;
    canvas.style.width = `${canvasWidth}px`;
    canvas.style.height = `${canvasHeight}px`;

    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, canvasWidth, canvasHeight);

    for (let y = 0; y < canvasHeight; y += transparentSquareSize) {
      for (let x = 0; x < canvasWidth; x += transparentSquareSize) {
        const isAlternate = (x / transparentSquareSize + y / transparentSquareSize) % 2 === 0;
        context.fillStyle = isAlternate ? "rgba(244,240,232,0.08)" : "rgba(18,20,22,0.22)";
        context.fillRect(x, y, transparentSquareSize, transparentSquareSize);
      }
    }

    composite.forEach((color, pixelIndex) => {
      if (!color) {
        return;
      }

      const x = pixelIndex % document.width;
      const y = Math.floor(pixelIndex / document.width);
      context.fillStyle = color;
      context.fillRect(x * zoom, y * zoom, zoom, zoom);
    });

    if (isGridVisible && zoom >= 8) {
      context.strokeStyle = "rgba(244,240,232,0.12)";
      context.lineWidth = 1;

      for (let x = 0; x <= document.width; x += 1) {
        context.beginPath();
        context.moveTo(x * zoom + 0.5, 0);
        context.lineTo(x * zoom + 0.5, canvasHeight);
        context.stroke();
      }

      for (let y = 0; y <= document.height; y += 1) {
        context.beginPath();
        context.moveTo(0, y * zoom + 0.5);
        context.lineTo(canvasWidth, y * zoom + 0.5);
        context.stroke();
      }
    }

    if (hoverPoint) {
      context.strokeStyle = tool === "eraser" ? "rgba(255,107,107,0.95)" : activeColor;
      context.lineWidth = 2;
      context.strokeRect(hoverPoint.x * zoom + 1, hoverPoint.y * zoom + 1, zoom - 2, zoom - 2);
    }
  }, [activeColor, canvasHeight, canvasWidth, composite, document.height, document.width, hoverPoint, isGridVisible, tool, zoom]);

  const getPointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>): PixelPoint | null => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return null;
    }

    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * document.width);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * document.height);
    const point = { x, y };

    if (point.x < 0 || point.y < 0 || point.x >= document.width || point.y >= document.height) {
      return null;
    }

    return point;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const point = getPointFromEvent(event);

    if (!point) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    setHoverPoint(point);

    if (tool === "picker") {
      onPickColor(point);
      return;
    }

    if (tool === "fill") {
      onFill(point);
      return;
    }

    isDrawingRef.current = true;
    onDraw(point);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const point = getPointFromEvent(event);
    setHoverPoint(point);

    if (!point || !isDrawingRef.current) {
      return;
    }

    onDraw(point);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!isDrawingRef.current) {
      return;
    }

    isDrawingRef.current = false;
    onEndStroke();
  };

  return (
    <div className="canvas-stage">
      <div className="canvas-scroll-area">
        <canvas
          aria-label="Pixel art canvas"
          className="pixel-canvas"
          draggable={false}
          onPointerCancel={handlePointerUp}
          onPointerDown={handlePointerDown}
          onPointerLeave={() => setHoverPoint(null)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          ref={canvasRef}
        />
      </div>
    </div>
  );
}
