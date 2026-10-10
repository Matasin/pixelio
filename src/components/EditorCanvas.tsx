import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PixelDocument, PixelPoint, PixelRect, PixelRun, Tool } from "../lib/pixel-document";
import { compositePixels, getLinePoints, getPixelRuns, isPointInsideDocument, isPointInsideRect } from "../lib/pixel-document";
import { fitCanvasView, pointToPixel, shouldPan, zoomCanvasView, type CanvasView, type ViewCommand } from "../lib/canvas-view";

interface EditorCanvasProps {
  readonly document: PixelDocument;
  readonly isGridVisible: boolean;
  readonly onDraw: (points: readonly PixelPoint[]) => void;
  readonly onDeleteSelection: (rect: PixelRect) => void;
  readonly onEndStroke: () => void;
  readonly onFill: (point: PixelPoint) => void;
  readonly onMoveSelection: (rect: PixelRect, delta: PixelPoint) => void;
  readonly onPickColor: (point: PixelPoint) => void;
  readonly onZoomChange: (zoom: number) => void;
  readonly tool: Tool;
  readonly viewCommand: ViewCommand;
}

function RunReadout({ label, runs }: { readonly label: string; readonly runs: readonly PixelRun[] }) {
  return (
    <div className="run-readout">
      <span className="run-label">{label}</span>
      <ol aria-label={`${label}, consecutive runs`} className="pixel-runs" tabIndex={runs.length ? 0 : undefined}>
        {runs.map((run, index) => (
          <li aria-label={`${run.count} ${run.color ?? "empty"} pixels`} className="pixel-run" key={index} title={`${run.count} ${run.color ?? "empty"} pixels`}>
            <span aria-hidden="true">{run.count}</span>
            <span aria-hidden="true" className="run-swatch" data-empty={run.color === null} style={run.color === null ? undefined : { background: run.color }} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function touchGesture(points: Iterable<PixelPoint>) {
  const [first, second] = [...points];
  if (!first) return null;
  return second
    ? { center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }, distance: Math.hypot(first.x - second.x, first.y - second.y) }
    : { center: first, distance: 0 };
}

export function EditorCanvas({ document, isGridVisible, onDraw, onDeleteSelection, onEndStroke, onFill, onMoveSelection, onPickColor, onZoomChange, tool, viewCommand }: EditorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLCanvasElement | null>(null);
  const checkerRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<CanvasView>({ x: 0, y: 0, scale: 16 });
  const [inspectionPoint, setInspectionPoint] = useState<PixelPoint | null>(null);
  const [selectionRect, setSelectionRect] = useState<PixelRect | null>(null);
  const [draftSelectionRect, setDraftSelectionRect] = useState<PixelRect | null>(null);
  const [moveDelta, setMoveDelta] = useState<PixelPoint>({ x: 0, y: 0 });
  const draftRectRef = useRef<PixelRect | null>(null);
  const moveDeltaRef = useRef<PixelPoint>({ x: 0, y: 0 });
  const editPointerRef = useRef<number | null>(null);
  const isStrokeActiveRef = useRef(false);
  const lastDrawPointRef = useRef<PixelPoint | null>(null);
  const selectionStartRef = useRef<PixelPoint | null>(null);
  const moveStartPointRef = useRef<PixelPoint | null>(null);
  const panRef = useRef<{ id: number; point: PixelPoint } | null>(null);
  const touchesRef = useRef(new Map<number, PixelPoint>());
  const isSpacePressedRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const renderRef = useRef<() => void>(() => {});
  const composite = useMemo(() => compositePixels(document), [document]);
  const isInspecting = tool === "inspect";
  const inspectedPoint = isInspecting && inspectionPoint && isPointInsideDocument(document, inspectionPoint) ? inspectionPoint : null;
  const rowRuns = useMemo(() => inspectedPoint ? getPixelRuns(composite.slice(inspectedPoint.y * document.width, (inspectedPoint.y + 1) * document.width)) : [], [composite, document.width, inspectedPoint?.y]);
  const columnRuns = useMemo(() => inspectedPoint ? getPixelRuns(Array.from({ length: document.height }, (_, y) => composite[y * document.width + inspectedPoint.x])) : [], [composite, document.height, document.width, inspectedPoint?.x]);

  const requestRender = useCallback(() => {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      renderRef.current();
    });
  }, []);

  renderRef.current = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const { x, y, scale } = viewRef.current;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.imageSmoothingEnabled = false;
    context.save();
    context.beginPath();
    context.rect(x, y, document.width * scale, document.height * scale);
    context.clip();
    if (checkerRef.current) {
      const pattern = context.createPattern(checkerRef.current, "repeat");
      if (pattern) {
        context.fillStyle = pattern;
        context.fillRect(x, y, document.width * scale, document.height * scale);
      }
    }
    if (imageRef.current) context.drawImage(imageRef.current, x, y, document.width * scale, document.height * scale);
    if (isGridVisible && scale >= 8) {
      context.strokeStyle = "rgba(244,240,232,0.12)";
      context.lineWidth = 1;
      context.beginPath();
      const firstX = Math.max(0, Math.floor(-x / scale));
      const lastX = Math.min(document.width, Math.ceil((width - x) / scale));
      const firstY = Math.max(0, Math.floor(-y / scale));
      const lastY = Math.min(document.height, Math.ceil((height - y) / scale));
      for (let column = firstX; column <= lastX; column++) {
        context.moveTo(x + column * scale, y);
        context.lineTo(x + column * scale, y + document.height * scale);
      }
      for (let row = firstY; row <= lastY; row++) {
        context.moveTo(x, y + row * scale);
        context.lineTo(x + document.width * scale, y + row * scale);
      }
      context.stroke();
    }
    const selected = draftSelectionRect ?? selectionRect;
    if (selected) {
      const delta = draftSelectionRect ? { x: 0, y: 0 } : moveDelta;
      context.save();
      context.strokeStyle = "rgba(95,221,157,0.95)";
      context.lineWidth = 2;
      context.setLineDash([6, 4]);
      context.strokeRect(x + (selected.x + delta.x) * scale, y + (selected.y + delta.y) * scale, selected.width * scale, selected.height * scale);
      context.restore();
    }
    if (inspectedPoint) {
      context.strokeStyle = "rgba(95,221,157,0.75)";
      context.lineWidth = 1;
      context.strokeRect(x, y + inspectedPoint.y * scale, document.width * scale, scale);
      context.strokeRect(x + inspectedPoint.x * scale, y, scale, document.height * scale);
      if (scale >= 4) {
        context.strokeStyle = "rgba(95,221,157,0.95)";
        context.lineWidth = 2;
        context.strokeRect(x + inspectedPoint.x * scale, y + inspectedPoint.y * scale, scale, scale);
      }
    }
    context.restore();
    context.strokeStyle = "rgba(244,240,232,0.28)";
    context.lineWidth = 1;
    context.strokeRect(x, y, document.width * scale, document.height * scale);
  };

  useEffect(() => {
    const image = window.document.createElement("canvas");
    image.width = document.width;
    image.height = document.height;
    const context = image.getContext("2d");
    if (context) {
      composite.forEach((color, index) => {
        if (!color) return;
        context.fillStyle = color;
        context.fillRect(index % document.width, Math.floor(index / document.width), 1, 1);
      });
    }
    imageRef.current = image;
    requestRender();
  }, [composite, document.width, document.height, requestRender]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const checker = window.document.createElement("canvas");
    checker.width = checker.height = 24;
    const context = checker.getContext("2d");
    if (context) {
      context.fillStyle = "#263336";
      context.fillRect(0, 0, 24, 24);
      context.fillStyle = "#344144";
      context.fillRect(0, 0, 12, 12);
      context.fillRect(12, 12, 12, 12);
    }
    checkerRef.current = checker;
    let isFirstMeasurement = true;
    let previousWidth = 0;
    let previousHeight = 0;
    const observer = new ResizeObserver(() => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      if (isFirstMeasurement) {
        viewRef.current = fitCanvasView(document.width, document.height, width, height);
        isFirstMeasurement = false;
      } else {
        viewRef.current = { ...viewRef.current, x: viewRef.current.x + (width - previousWidth) / 2, y: viewRef.current.y + (height - previousHeight) / 2 };
      }
      previousWidth = width;
      previousHeight = height;
      onZoomChange(viewRef.current.scale);
      requestRender();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [document.width, document.height, onZoomChange, requestRender]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const anchor = { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
    viewRef.current = viewCommand.action === "fit"
      ? fitCanvasView(document.width, document.height, canvas.clientWidth, canvas.clientHeight)
      : zoomCanvasView(viewRef.current, anchor, viewRef.current.scale * (viewCommand.action === "in" ? 1.25 : 0.8));
    onZoomChange(viewRef.current.scale);
    requestRender();
  }, [viewCommand, document.width, document.height, onZoomChange, requestRender]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let reportTimer: number | undefined;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (editPointerRef.current !== null) return;
      const rect = canvas.getBoundingClientRect();
      const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
      viewRef.current = zoomCanvasView(viewRef.current, { x: event.clientX - rect.left, y: event.clientY - rect.top }, viewRef.current.scale * Math.exp(-event.deltaY * multiplier * 0.002));
      requestRender();
      window.clearTimeout(reportTimer);
      reportTimer = window.setTimeout(() => onZoomChange(viewRef.current.scale), 120);
    };
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      canvas.removeEventListener("wheel", handleWheel);
      window.clearTimeout(reportTimer);
    };
  }, [onZoomChange, requestRender]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      if (event.type === "keyup") {
        isSpacePressedRef.current = false;
        return;
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || (event.target instanceof HTMLElement && event.target.isContentEditable)) return;
      isSpacePressedRef.current = true;
      if (!(event.target instanceof HTMLButtonElement)) event.preventDefault();
    };
    const reset = () => { isSpacePressedRef.current = false; };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", reset);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, []);

  const clearSelection = useCallback(() => {
    if (selectionStartRef.current || moveStartPointRef.current) editPointerRef.current = null;
    setSelectionRect(null);
    setDraftSelectionRect(null);
    draftRectRef.current = null;
    selectionStartRef.current = null;
    moveStartPointRef.current = null;
    moveDeltaRef.current = { x: 0, y: 0 };
    setMoveDelta(moveDeltaRef.current);
  }, []);
  useEffect(clearSelection, [document.width, document.height, document.activeLayerId, clearSelection]);
  useEffect(() => {
    setInspectionPoint(null);
  }, [document.width, document.height]);
  useEffect(requestRender);

  const localPoint = (event: { readonly clientX: number; readonly clientY: number }, canvas: HTMLCanvasElement): PixelPoint => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const pixelPoint = (event: { readonly clientX: number; readonly clientY: number }, canvas: HTMLCanvasElement): PixelPoint | null => {
    const point = pointToPixel(viewRef.current, localPoint(event, canvas));
    return isPointInsideDocument(document, point) ? point : null;
  };
  const inspect = (point: PixelPoint) => setInspectionPoint((previous) => previous?.x === point.x && previous?.y === point.y ? previous : point);

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    if (event.button !== 0 && event.button !== 1) return;
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.pointerType === "touch") {
      touchesRef.current.set(event.pointerId, localPoint(event, event.currentTarget));
      return;
    }
    if (editPointerRef.current !== null) return;
    if (shouldPan(event.pointerType, tool, isSpacePressedRef.current, event.button)) {
      panRef.current = { id: event.pointerId, point: localPoint(event, event.currentTarget) };
      return;
    }
    const point = pixelPoint(event, event.currentTarget);
    if (!point) return;
    if (isInspecting) { inspect(point); return; }
    editPointerRef.current = event.pointerId;
    if (tool === "select") {
      if (selectionRect && isPointInsideRect(selectionRect, point)) {
        moveStartPointRef.current = point;
        moveDeltaRef.current = { x: 0, y: 0 };
        setMoveDelta(moveDeltaRef.current);
      } else {
        selectionStartRef.current = point;
        draftRectRef.current = { ...point, width: 1, height: 1 };
        setDraftSelectionRect(draftRectRef.current);
        setSelectionRect(null);
      }
      return;
    }
    if (tool === "picker") { onPickColor(point); return; }
    if (tool === "fill") { onFill(point); return; }
    lastDrawPointRef.current = point;
    isStrokeActiveRef.current = true;
    onDraw([point]);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    if (event.pointerType === "touch") {
      if (!touchesRef.current.has(event.pointerId)) return;
      const previous = touchGesture(touchesRef.current.values());
      touchesRef.current.set(event.pointerId, localPoint(event, event.currentTarget));
      const next = touchGesture(touchesRef.current.values());
      // Pencil owns the view while drawing, so a resting palm cannot move the image.
      if (editPointerRef.current !== null || !previous || !next) return;
      const scaled = zoomCanvasView(viewRef.current, previous.center, previous.distance > 0 && next.distance > 0 ? viewRef.current.scale * next.distance / previous.distance : viewRef.current.scale);
      viewRef.current = { ...scaled, x: scaled.x + next.center.x - previous.center.x, y: scaled.y + next.center.y - previous.center.y };
      requestRender();
      return;
    }
    if (panRef.current?.id === event.pointerId) {
      const next = localPoint(event, event.currentTarget);
      viewRef.current = { ...viewRef.current, x: viewRef.current.x + next.x - panRef.current.point.x, y: viewRef.current.y + next.y - panRef.current.point.y };
      panRef.current = { id: event.pointerId, point: next };
      requestRender();
      return;
    }
    if (editPointerRef.current !== null && editPointerRef.current !== event.pointerId) return;
    const point = pixelPoint(event, event.currentTarget);
    if (editPointerRef.current !== event.pointerId) return;
    if (tool === "select" && point) {
      const start = selectionStartRef.current;
      if (start) {
        draftRectRef.current = { x: Math.min(start.x, point.x), y: Math.min(start.y, point.y), width: Math.abs(start.x - point.x) + 1, height: Math.abs(start.y - point.y) + 1 };
        setDraftSelectionRect(draftRectRef.current);
      } else if (selectionRect && moveStartPointRef.current) {
        moveDeltaRef.current = {
          x: Math.max(-selectionRect.x, Math.min(document.width - selectionRect.x - selectionRect.width, point.x - moveStartPointRef.current.x)),
          y: Math.max(-selectionRect.y, Math.min(document.height - selectionRect.y - selectionRect.height, point.y - moveStartPointRef.current.y)),
        };
        setMoveDelta(moveDeltaRef.current);
      }
      return;
    }
    if (!isStrokeActiveRef.current) return;
    const samples = event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent];
    const points: PixelPoint[] = [];
    for (const sample of samples.length ? samples : [event.nativeEvent]) {
      const next = pixelPoint(sample, event.currentTarget);
      if (next) {
        points.push(...getLinePoints(lastDrawPointRef.current ?? next, next));
      }
      lastDrawPointRef.current = next;
    }
    if (points.length) onDraw(points);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    touchesRef.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (panRef.current?.id === event.pointerId) panRef.current = null;
    onZoomChange(viewRef.current.scale);
    if (editPointerRef.current !== event.pointerId) return;
    const isCancelled = event.type === "pointercancel" || event.type === "lostpointercapture";
    editPointerRef.current = null;
    if (isStrokeActiveRef.current) {
      isStrokeActiveRef.current = false;
      lastDrawPointRef.current = null;
      onEndStroke();
    }
    if (tool === "select") {
      if (!isCancelled && draftRectRef.current) setSelectionRect(draftRectRef.current);
      if (!isCancelled && selectionRect && moveStartPointRef.current) {
        const delta = moveDeltaRef.current;
        if (delta.x || delta.y) {
          onMoveSelection(selectionRect, delta);
          setSelectionRect({ ...selectionRect, x: selectionRect.x + delta.x, y: selectionRect.y + delta.y });
        }
      }
      draftRectRef.current = null;
      selectionStartRef.current = null;
      moveStartPointRef.current = null;
      setDraftSelectionRect(null);
      setMoveDelta({ x: 0, y: 0 });
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      clearSelection();
      return;
    }
    if (tool === "select" && selectionRect && editPointerRef.current === null && (event.key === "Delete" || event.key === "Backspace")) {
      event.preventDefault();
      onDeleteSelection(selectionRect);
      return;
    }
    if (!isInspecting) return;
    const directions: Record<string, PixelPoint> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const point = inspectedPoint ?? { x: 0, y: 0 };
    inspect({ x: Math.max(0, Math.min(document.width - 1, point.x + direction.x)), y: Math.max(0, Math.min(document.height - 1, point.y + direction.y)) });
  };

  return (
    <div className="canvas-stage">
      <div className="canvas-viewport">
        <canvas aria-label="Pixel art canvas" aria-describedby="canvas-inspection-hint" className="pixel-canvas" data-tool={tool} draggable={false}
          onKeyDown={handleKeyDown}
          onPointerCancel={handlePointerUp} onLostPointerCapture={handlePointerUp} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}
          ref={canvasRef} tabIndex={0} />
      </div>
      <p id="canvas-inspection-hint" className="sr-only">{isInspecting ? "Click a pixel to inspect its row and column. Arrow keys move the inspection. Fingers pan. Pinch to zoom." : tool === "select" ? "Drag to select. Drag inside the selection to move pixels on the active layer. Escape deselects. Delete or Backspace deletes selected pixels. Fingers pan. Pinch to zoom." : "Pencil draws. Fingers pan. Pinch to zoom. Mouse: wheel to zoom, Space-drag to pan. Choose Inspect pixels to read rows and columns."}</p>
      {selectionRect && <div className="selection-actions" role="group" aria-label="Selection actions">
        <button className="secondary-button" type="button" onClick={clearSelection}>Deselect</button>
        <button className="secondary-button" type="button" onClick={() => onDeleteSelection(selectionRect)}>Delete selection</button>
      </div>}
      {isInspecting && <section className="canvas-inspection" aria-label="Row and column inspection">
        {!inspectedPoint && <p className="inspection-hint">Click a pixel to inspect its row and column.</p>}
        <RunReadout label={inspectedPoint ? `Row ${inspectedPoint.y + 1} →` : "Row →"} runs={rowRuns} />
        <RunReadout label={inspectedPoint ? `Column ${inspectedPoint.x + 1} ↓` : "Column ↓"} runs={columnRuns} />
      </section>}
    </div>
  );
}
