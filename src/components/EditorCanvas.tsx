import { useEffect, useMemo, useRef, useState } from "react";
import type { PixelDocument, PixelPoint, PixelRect, Tool } from "../lib/pixel-document";
import { compositePixels, isPointInsideRect } from "../lib/pixel-document";

interface EditorCanvasProps {
  readonly activeColor: string;
  readonly document: PixelDocument;
  readonly isGridVisible: boolean;
  readonly onDraw: (point: PixelPoint) => void;
  readonly onEndStroke: () => void;
  readonly onFill: (point: PixelPoint) => void;
  readonly onMoveSelection: (rect: PixelRect, delta: PixelPoint) => void;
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
  onMoveSelection,
  onPickColor,
  tool,
  zoom,
}: EditorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverPoint, setHoverPoint] = useState<PixelPoint | null>(null);
  const [selectionRect, setSelectionRect] = useState<PixelRect | null>(null);
  const [draftSelectionRect, setDraftSelectionRect] = useState<PixelRect | null>(null);
  const [moveDelta, setMoveDelta] = useState<PixelPoint>({ x: 0, y: 0 });
  const isDrawingRef = useRef(false);
  const selectionStartRef = useRef<PixelPoint | null>(null);
  const isMovingSelectionRef = useRef(false);
  const moveStartPointRef = useRef<PixelPoint | null>(null);
  const composite = useMemo(() => compositePixels(document), [document]);
  const canvasWidth = document.width * zoom;
  const canvasHeight = document.height * zoom;

  useEffect(() => {
    setSelectionRect(null);
    setDraftSelectionRect(null);
    setMoveDelta({ x: 0, y: 0 });
  }, [document.width, document.height, document.activeLayerId]);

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

    const visibleSelectionRect = draftSelectionRect ?? selectionRect;
    const visibleSelectionDelta = draftSelectionRect ? { x: 0, y: 0 } : moveDelta;

    if (visibleSelectionRect) {
      const selectionX = (visibleSelectionRect.x + visibleSelectionDelta.x) * zoom;
      const selectionY = (visibleSelectionRect.y + visibleSelectionDelta.y) * zoom;

      context.save();
      context.strokeStyle = "rgba(95,221,157,0.95)";
      context.lineWidth = 2;
      context.setLineDash([6, 4]);
      context.strokeRect(
        selectionX + 1,
        selectionY + 1,
        visibleSelectionRect.width * zoom - 2,
        visibleSelectionRect.height * zoom - 2,
      );
      context.fillStyle = "rgba(95,221,157,0.08)";
      context.fillRect(selectionX, selectionY, visibleSelectionRect.width * zoom, visibleSelectionRect.height * zoom);
      context.restore();
    }

    if (hoverPoint && tool !== "select") {
      context.strokeStyle = tool === "eraser" ? "rgba(255,107,107,0.95)" : activeColor;
      context.lineWidth = 2;
      context.strokeRect(hoverPoint.x * zoom + 1, hoverPoint.y * zoom + 1, zoom - 2, zoom - 2);
    }
  }, [
    activeColor,
    canvasHeight,
    canvasWidth,
    composite,
    document.height,
    document.width,
    draftSelectionRect,
    hoverPoint,
    isGridVisible,
    moveDelta,
    selectionRect,
    tool,
    zoom,
  ]);

  const createRectFromPoints = (startPoint: PixelPoint, endPoint: PixelPoint): PixelRect => {
    const x = Math.min(startPoint.x, endPoint.x);
    const y = Math.min(startPoint.y, endPoint.y);

    return {
      x,
      y,
      width: Math.abs(endPoint.x - startPoint.x) + 1,
      height: Math.abs(endPoint.y - startPoint.y) + 1,
    };
  };

  const clampSelectionDelta = (rect: PixelRect, delta: PixelPoint): PixelPoint => ({
    x: Math.max(-rect.x, Math.min(document.width - rect.x - rect.width, delta.x)),
    y: Math.max(-rect.y, Math.min(document.height - rect.y - rect.height, delta.y)),
  });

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

    if (tool === "select") {
      if (selectionRect && isPointInsideRect(selectionRect, point)) {
        isMovingSelectionRef.current = true;
        moveStartPointRef.current = point;
        setMoveDelta({ x: 0, y: 0 });
        return;
      }

      selectionStartRef.current = point;
      setDraftSelectionRect(createRectFromPoints(point, point));
      setSelectionRect(null);
      setMoveDelta({ x: 0, y: 0 });
      return;
    }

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

    if (tool === "select" && point) {
      const selectionStart = selectionStartRef.current;
      const moveStartPoint = moveStartPointRef.current;

      if (selectionStart) {
        setDraftSelectionRect(createRectFromPoints(selectionStart, point));
        return;
      }

      if (selectionRect && moveStartPoint && isMovingSelectionRef.current) {
        setMoveDelta(
          clampSelectionDelta(selectionRect, {
            x: point.x - moveStartPoint.x,
            y: point.y - moveStartPoint.y,
          }),
        );
        return;
      }
    }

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

    if (tool === "select") {
      const draftRect = draftSelectionRect;
      const selectedRect = selectionRect;

      if (draftRect) {
        setSelectionRect(draftRect);
        setDraftSelectionRect(null);
        selectionStartRef.current = null;
        return;
      }

      if (selectedRect && isMovingSelectionRef.current) {
        if (moveDelta.x || moveDelta.y) {
          onMoveSelection(selectedRect, moveDelta);
          setSelectionRect({
            ...selectedRect,
            x: selectedRect.x + moveDelta.x,
            y: selectedRect.y + moveDelta.y,
          });
        }

        isMovingSelectionRef.current = false;
        moveStartPointRef.current = null;
        setMoveDelta({ x: 0, y: 0 });
        return;
      }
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
          data-tool={tool}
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
