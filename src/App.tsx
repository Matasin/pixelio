import { useCallback, useEffect, useRef, useState } from "react";
import { EditorCanvas } from "./components/EditorCanvas";
import { InspectorPanel } from "./components/InspectorPanel";
import { PalettePanel } from "./components/PalettePanel";
import { Toolbar } from "./components/Toolbar";
import {
  addLayer,
  clearActiveLayer,
  createPixelDocument,
  drawPoint,
  duplicateActiveLayer,
  exportDocumentAsPng,
  floodFill,
  moveActiveLayerSelection,
  pickCompositeColor,
  removeActiveLayer,
  setActiveLayer,
  toggleLayerVisibility,
  type PixelDocument,
  type PixelPoint,
  type PixelRect,
  type Tool,
} from "./lib/pixel-document";
import { loadSavedDocument, saveDocument } from "./lib/storage";

const MAX_HISTORY_LENGTH = 60;
const MIN_ZOOM = 8;
const MAX_ZOOM = 28;
const ZOOM_STEP = 2;

function App() {
  const [pixelDocumentState, setPixelDocumentState] = useState<PixelDocument>(() => loadSavedDocument());
  const [tool, setTool] = useState<Tool>("pencil");
  const [activeColor, setActiveColor] = useState("#e94560");
  const [brushSize, setBrushSize] = useState(1);
  const [zoom, setZoom] = useState(16);
  const [isGridVisible, setIsGridVisible] = useState(true);
  const [undoStack, setUndoStack] = useState<readonly PixelDocument[]>([]);
  const [redoStack, setRedoStack] = useState<readonly PixelDocument[]>([]);
  const [newDocumentSize, setNewDocumentSize] = useState(32);
  const [status, setStatus] = useState("Autosaved locally");
  const pixelDocumentRef = useRef(pixelDocumentState);
  const historyAnchorRef = useRef<PixelDocument | null>(null);

  const replaceDocument = useCallback((nextDocument: PixelDocument) => {
    pixelDocumentRef.current = nextDocument;
    setPixelDocumentState(nextDocument);
  }, []);

  useEffect(() => {
    const saveTimeout = window.setTimeout(() => {
      saveDocument(pixelDocumentState);
      setStatus("Autosaved locally");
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
    (point: PixelPoint) => {
      beginStrokeHistory();
      const color = tool === "eraser" ? null : activeColor;
      const nextDocument = drawPoint(pixelDocumentRef.current, point, color, brushSize);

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

  const handleUndo = useCallback(() => {
    const previousDocument = undoStack[undoStack.length - 1];

    if (!previousDocument) {
      return;
    }

    setRedoStack((currentStack) => [...currentStack, pixelDocumentRef.current]);
    setUndoStack((currentStack) => currentStack.slice(0, -1));
    replaceDocument(previousDocument);
    setStatus("Undo applied");
  }, [replaceDocument, undoStack]);

  const handleRedo = useCallback(() => {
    const nextDocument = redoStack[redoStack.length - 1];

    if (!nextDocument) {
      return;
    }

    setUndoStack((currentStack) => [...currentStack, pixelDocumentRef.current]);
    setRedoStack((currentStack) => currentStack.slice(0, -1));
    replaceDocument(nextDocument);
    setStatus("Redo applied");
  }, [redoStack, replaceDocument]);

  const handleClear = () => commitInstantChange(clearActiveLayer(pixelDocumentRef.current));

  const handleResetDocument = () => {
    commitInstantChange(createPixelDocument(newDocumentSize, newDocumentSize));
    setZoom(newDocumentSize <= 24 ? 22 : 16);
  };

  const handleNewDocumentSizeChange = (size: number) => {
    setNewDocumentSize(size);
    commitInstantChange(createPixelDocument(size, size));
    setZoom(size <= 24 ? 22 : size >= 64 ? 10 : 16);
    setStatus(`${size} x ${size} canvas created`);
  };

  const handleAddLayer = () => commitInstantChange(addLayer(pixelDocumentRef.current));
  const handleDuplicateLayer = () => commitInstantChange(duplicateActiveLayer(pixelDocumentRef.current));
  const handleRemoveLayer = () => commitInstantChange(removeActiveLayer(pixelDocumentRef.current));
  const handleToggleLayerVisibility = (layerId: string) =>
    commitInstantChange(toggleLayerVisibility(pixelDocumentRef.current, layerId));
  const handleSelectLayer = (layerId: string) => replaceDocument(setActiveLayer(pixelDocumentRef.current, layerId));
  const handleZoomIn = () => setZoom((currentZoom) => Math.min(MAX_ZOOM, currentZoom + ZOOM_STEP));
  const handleZoomOut = () => setZoom((currentZoom) => Math.max(MIN_ZOOM, currentZoom - ZOOM_STEP));

  const handleExport = () => {
    exportDocumentAsPng(pixelDocumentRef.current);
    setStatus("PNG exported");
  };

  return (
    <main className="app-shell">
      <Toolbar
        activeTool={tool}
        canRedo={Boolean(redoStack.length)}
        canUndo={Boolean(undoStack.length)}
        isGridVisible={isGridVisible}
        onClear={handleClear}
        onExport={handleExport}
        onRedo={handleRedo}
        onResetDocument={handleResetDocument}
        onSelectTool={setTool}
        onToggleGrid={() => setIsGridVisible((isVisible) => !isVisible)}
        onUndo={handleUndo}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        zoom={zoom}
      />

      <section className="editor-layout" aria-label="Pixel editor workspace">
        <section className="workspace-column">
          <EditorCanvas
            activeColor={activeColor}
            document={pixelDocumentState}
            isGridVisible={isGridVisible}
            onDraw={handleDraw}
            onEndStroke={endStrokeHistory}
            onFill={handleFill}
            onMoveSelection={handleMoveSelection}
            onPickColor={handlePickColor}
            tool={tool}
            zoom={zoom}
          />
          <footer className="statusbar">
            <span>{status}</span>
            <span>
              Tool: <strong>{tool}</strong>
            </span>
          </footer>
        </section>

        <section className="bottom-dock" aria-label="Editor controls">
          <PalettePanel
            activeColor={activeColor}
            brushSize={brushSize}
            onBrushSizeChange={setBrushSize}
            onColorChange={setActiveColor}
          />

          <InspectorPanel
            document={pixelDocumentState}
            newDocumentSize={newDocumentSize}
            onAddLayer={handleAddLayer}
            onDuplicateLayer={handleDuplicateLayer}
            onNewDocumentSizeChange={handleNewDocumentSizeChange}
            onRemoveLayer={handleRemoveLayer}
            onSelectLayer={handleSelectLayer}
            onToggleLayerVisibility={handleToggleLayerVisibility}
          />
        </section>
      </section>
    </main>
  );
}

export default App;
