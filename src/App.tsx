import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { ViewAction, ViewCommand } from "./lib/canvas-view";
import { EditorCanvas } from "./components/EditorCanvas";
import { InspectorPanel } from "./components/InspectorPanel";
import { PalettePanel } from "./components/PalettePanel";
import { Toolbar } from "./components/Toolbar";
import {
  addLayer,
  clearActiveLayer,
  clearActiveLayerSelection,
  createPixelDocument,
  drawPoints,
  duplicateActiveLayer,
  exportDocumentAsPng,
  floodFill,
  moveActiveLayerSelection,
  pickCompositeColor,
  removeActiveLayer,
  resizePixelDocument,
  setActiveLayer,
  toggleLayerVisibility,
  type PixelDocument,
  type PixelPoint,
  type PixelRect,
  type Tool,
} from "./lib/pixel-document";
import { loadSavedDocument, saveDocument } from "./lib/storage";

const MAX_HISTORY_LENGTH = 60;

function App() {
  const [pixelDocumentState, setPixelDocumentState] = useState<PixelDocument>(() => loadSavedDocument());
  const [tool, setTool] = useState<Tool>("pencil");
  const [activeColor, setActiveColor] = useState("#e94560");
  const [brushSize, setBrushSize] = useState(1);
  const [zoom, setZoom] = useState(16);
  const [isGridVisible, setIsGridVisible] = useState(true);
  const [undoStack, setUndoStack] = useState<readonly PixelDocument[]>([]);
  const [redoStack, setRedoStack] = useState<readonly PixelDocument[]>([]);
  const [viewCommand, setViewCommand] = useState<ViewCommand>({ sequence: 0, action: "fit" });
  const [isDockExpanded, setIsDockExpanded] = useState(false);
  const [status, setStatus] = useState("Autosaved locally");
  const pixelDocumentRef = useRef(pixelDocumentState);
  const historyAnchorRef = useRef<PixelDocument | null>(null);

  const replaceDocument = useCallback((nextDocument: PixelDocument) => {
    pixelDocumentRef.current = nextDocument;
    setPixelDocumentState(nextDocument);
  }, []);

  useEffect(() => {
    const saveTimeout = window.setTimeout(() => {
      try {
        saveDocument(pixelDocumentState);
        setStatus("Autosaved locally");
      } catch {
        setStatus("Local storage is full. Export PNG to keep your image.");
      }
    }, 300);

    return () => window.clearTimeout(saveTimeout);
  }, [pixelDocumentState]);

  const pushHistory = useCallback((previousDocument: PixelDocument) => {
    setUndoStack((currentStack) => [...currentStack.slice(-MAX_HISTORY_LENGTH + 1), previousDocument]);
    setRedoStack([]);
  }, []);

  const commitInstantChange = useCallback(
    (nextDocument: PixelDocument) => {
      const currentDocument = pixelDocumentRef.current;

      if (currentDocument === nextDocument) {
        return;
      }

      pushHistory(currentDocument);
      replaceDocument(nextDocument);
      setStatus("Unsaved changes");
    },
    [pushHistory, replaceDocument],
  );

  const beginStrokeHistory = useCallback(() => {
    if (historyAnchorRef.current) {
      return;
    }

    historyAnchorRef.current = pixelDocumentRef.current;
    setRedoStack([]);
  }, []);

  const endStrokeHistory = useCallback(() => {
    const historyAnchor = historyAnchorRef.current;

    if (!historyAnchor) {
      return;
    }

    historyAnchorRef.current = null;

    if (historyAnchor === pixelDocumentRef.current) {
      return;
    }

    setUndoStack((currentStack) => [...currentStack.slice(-MAX_HISTORY_LENGTH + 1), historyAnchor]);
    setStatus("Unsaved changes");
  }, []);

  const handleDraw = useCallback(
    (points: readonly PixelPoint[]) => {
      beginStrokeHistory();
      const color = tool === "eraser" ? null : activeColor;
      const nextDocument = drawPoints(pixelDocumentRef.current, points, color, brushSize);

      if (nextDocument === pixelDocumentRef.current) {
        return;
      }

      replaceDocument(nextDocument);
    },
    [activeColor, beginStrokeHistory, brushSize, replaceDocument, tool],
  );

  const handleFill = useCallback(
    (point: PixelPoint) => {
      const nextDocument = floodFill(pixelDocumentRef.current, point, activeColor);
      commitInstantChange(nextDocument);
    },
    [activeColor, commitInstantChange],
  );

  const handlePickColor = useCallback((point: PixelPoint) => {
    const pickedColor = pickCompositeColor(pixelDocumentRef.current, point);

    if (!pickedColor) {
      return;
    }

    setActiveColor(pickedColor);
    setTool("pencil");
  }, []);

  const handleMoveSelection = useCallback(
    (rect: PixelRect, delta: PixelPoint) => {
      const nextDocument = moveActiveLayerSelection(pixelDocumentRef.current, rect, delta);
      commitInstantChange(nextDocument);
      setStatus("Selection moved");
    },
    [commitInstantChange],
  );

  const handleDeleteSelection = useCallback(
    (rect: PixelRect) => commitInstantChange(clearActiveLayerSelection(pixelDocumentRef.current, rect)),
    [commitInstantChange],
  );

  const handleUndo = useCallback(() => {
    const previousDocument = undoStack[undoStack.length - 1];

    if (!previousDocument) {
      return;
    }

    const currentDocument = pixelDocumentRef.current;
    setRedoStack((currentStack) => [...currentStack, currentDocument]);
    setUndoStack((currentStack) => currentStack.slice(0, -1));
    replaceDocument(previousDocument);
    setStatus("Undo applied");
  }, [replaceDocument, undoStack]);

  const handleRedo = useCallback(() => {
    const nextDocument = redoStack[redoStack.length - 1];

    if (!nextDocument) {
      return;
    }

    const currentDocument = pixelDocumentRef.current;
    setUndoStack((currentStack) => [...currentStack, currentDocument]);
    setRedoStack((currentStack) => currentStack.slice(0, -1));
    replaceDocument(nextDocument);
    setStatus("Redo applied");
  }, [redoStack, replaceDocument]);

  const handleClear = () => commitInstantChange(clearActiveLayer(pixelDocumentRef.current));

  const changeView = (action: ViewAction) => setViewCommand((current) => ({ sequence: current.sequence + 1, action }));

  const handleResetDocument = () => {
    if (!window.confirm("Create a blank image? You can restore the current image with Undo.")) return;
    const current = pixelDocumentRef.current;
    commitInstantChange(createPixelDocument(current.width, current.height));
    changeView("fit");
  };

  const handleResize = (width: number, height: number) => {
    const current = pixelDocumentRef.current;
    if ((width < current.width || height < current.height) && !window.confirm("Smaller dimensions crop the right and bottom edges of every layer. Continue? You can Undo this.")) return;
    commitInstantChange(resizePixelDocument(current, width, height));
    changeView("fit");
    setStatus(`${width} x ${height} canvas resized`);
  };

  const handleAddLayer = () => commitInstantChange(addLayer(pixelDocumentRef.current));
  const handleDuplicateLayer = () => commitInstantChange(duplicateActiveLayer(pixelDocumentRef.current));
  const handleRemoveLayer = () => commitInstantChange(removeActiveLayer(pixelDocumentRef.current));
  const handleToggleLayerVisibility = (layerId: string) =>
    commitInstantChange(toggleLayerVisibility(pixelDocumentRef.current, layerId));
  const handleSelectLayer = (layerId: string) => replaceDocument(setActiveLayer(pixelDocumentRef.current, layerId));

  const handleExport = () => {
    exportDocumentAsPng(pixelDocumentRef.current);
    setStatus("PNG exported");
  };

  return (
    <main className="app-shell">
      <Toolbar
        activeTool={tool}
        canvasWidth={pixelDocumentState.width}
        canvasHeight={pixelDocumentState.height}
        canRedo={Boolean(redoStack.length)}
        canUndo={Boolean(undoStack.length)}
        isGridVisible={isGridVisible}
        onClear={handleClear}
        onExport={handleExport}
        onRedo={handleRedo}
        onResetDocument={handleResetDocument}
        onResize={handleResize}
        onSelectTool={setTool}
        onToggleGrid={() => setIsGridVisible((isVisible) => !isVisible)}
        onUndo={handleUndo}
        onFit={() => changeView("fit")}
        onZoomIn={() => changeView("in")}
        onZoomOut={() => changeView("out")}
        zoom={zoom}
      />

      <PalettePanel activeColor={activeColor} onColorChange={setActiveColor} />

      <section className="editor-layout" aria-label="Pixel editor workspace">
        <section className="workspace-column">
          <EditorCanvas
            document={pixelDocumentState}
            isGridVisible={isGridVisible}
            onDraw={handleDraw}
            onDeleteSelection={handleDeleteSelection}
            onEndStroke={endStrokeHistory}
            onFill={handleFill}
            onMoveSelection={handleMoveSelection}
            onPickColor={handlePickColor}
            tool={tool}
            onZoomChange={setZoom}
            viewCommand={viewCommand}
          />
          <footer className="statusbar">
            <span>{status}</span>
            <span>
              Tool: <strong>{tool}</strong>
            </span>
          </footer>
        </section>

        <section className="controls-dock" aria-label="Editor controls">
          <button aria-label="Brush & layers" aria-expanded={isDockExpanded} aria-controls="dock-panels" className="dock-toggle" onClick={() => setIsDockExpanded((isExpanded) => !isExpanded)} type="button">
            <span>Brush & layers</span>
            {isDockExpanded ? <ChevronDown /> : <ChevronUp />}
          </button>
          <div id="dock-panels" className="bottom-dock" hidden={!isDockExpanded}>
            <aside className="panel panel-left" aria-label="Brush settings">
              <section className="panel-section brush-section">
                <div className="section-heading">
                  <h2>Brush</h2>
                  <span className="muted-value">{brushSize}px</span>
                </div>
                <label className="range-label">
                  <span>Size</span>
                  <input max="8" min="1" onChange={(event) => setBrushSize(Number(event.target.value))} type="range" value={brushSize} />
                </label>
              </section>
            </aside>

            <InspectorPanel
              document={pixelDocumentState}
              onAddLayer={handleAddLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onRemoveLayer={handleRemoveLayer}
              onSelectLayer={handleSelectLayer}
              onToggleLayerVisibility={handleToggleLayerVisibility}
            />
          </div>
        </section>
      </section>
    </main>
  );
}

export default App;
