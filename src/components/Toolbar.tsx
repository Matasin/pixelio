import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import {
  Download,
  Eraser,
  Eye,
  EyeOff,
  Grid2X2,
  Hand,
  Maximize,
  MousePointer2,
  PaintBucket,
  Pencil,
  Pipette,
  Redo2,
  RotateCcw,
  Scan,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { Tool } from "../lib/pixel-document";
import { CanvasSizeControls } from "./CanvasSizeControls";

interface ToolbarProps {
  readonly activeTool: Tool;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly canRedo: boolean;
  readonly canUndo: boolean;
  readonly isGridVisible: boolean;
  readonly onClear: () => void;
  readonly onExport: () => void;
  readonly onFit: () => void;
  readonly onRedo: () => void;
  readonly onResetDocument: () => void;
  readonly onResize: (width: number, height: number) => void;
  readonly onSelectTool: (tool: Tool) => void;
  readonly onToggleGrid: () => void;
  readonly onUndo: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly zoom: number;
}

interface ToolAction {
  readonly id: Tool;
  readonly label: string;
  readonly icon: LucideIcon;
}

const toolActions: readonly ToolAction[] = [
  { id: "pencil", label: "Pencil", icon: Pencil },
  { id: "eraser", label: "Eraser", icon: Eraser },
  { id: "fill", label: "Fill", icon: PaintBucket },
  { id: "picker", label: "Pick color", icon: Pipette },
  { id: "inspect", label: "Inspect pixels", icon: MousePointer2 },
  { id: "select", label: "Select and move", icon: Scan },
  { id: "hand", label: "Pan canvas", icon: Hand },
];

export function Toolbar({
  activeTool,
  canvasWidth,
  canvasHeight,
  canRedo,
  canUndo,
  isGridVisible,
  onClear,
  onExport,
  onFit,
  onRedo,
  onResetDocument,
  onResize,
  onSelectTool,
  onToggleGrid,
  onUndo,
  onZoomIn,
  onZoomOut,
  zoom,
}: ToolbarProps) {
  const [isSizeExpanded, setIsSizeExpanded] = useState(false);
  return (
    <header className="editor-header">
      <div className="topbar">
        <div className="brand-block" aria-label="Pixelio editor">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <h1>Pixelio</h1>
            <p>Browser pixel editor</p>
          </div>
        </div>

        <nav className="toolbar-group" aria-label="Drawing tools">
          {toolActions.map((action) => {
            const Icon = action.icon;
            const isActive = activeTool === action.id;

            return (
              <button
                aria-label={action.label}
                aria-pressed={isActive}
                className="icon-button"
                data-active={isActive}
                key={action.id}
                onClick={() => onSelectTool(action.id)}
                title={action.label}
                type="button"
              >
                <Icon />
              </button>
            );
          })}
        </nav>

        <button aria-label="Canvas size" aria-expanded={isSizeExpanded} aria-controls="canvas-size-controls" className="secondary-button canvas-size-button" onClick={() => setIsSizeExpanded((isExpanded) => !isExpanded)} title="Canvas size" type="button">
          <Maximize />
          <span>{canvasWidth} x {canvasHeight}</span>
        </button>

        <div className="toolbar-group" aria-label="History and view controls">
          <button
            aria-label="Undo"
            className="icon-button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo"
            type="button"
          >
            <Undo2 />
          </button>
          <button
            aria-label="Redo"
            className="icon-button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo"
            type="button"
          >
            <Redo2 />
          </button>
          <button aria-label="Zoom out" className="icon-button" onClick={onZoomOut} title="Zoom out" type="button">
            <ZoomOut />
          </button>
          <span className="zoom-readout">{Number(zoom.toFixed(1))}x</span>
          <button aria-label="Zoom in" className="icon-button" onClick={onZoomIn} title="Zoom in" type="button">
            <ZoomIn />
          </button>
          <button aria-label="Fit canvas" className="icon-button" onClick={onFit} title="Fit canvas" type="button">
            <Maximize />
          </button>
          <button
            aria-label={isGridVisible ? "Hide grid" : "Show grid"}
            aria-pressed={isGridVisible}
            className="icon-button"
            data-active={isGridVisible}
            onClick={onToggleGrid}
            title={isGridVisible ? "Hide grid" : "Show grid"}
            type="button"
          >
            {isGridVisible ? <Eye /> : <EyeOff />}
            <Grid2X2 className="button-corner-icon" />
          </button>
        </div>

        <div className="toolbar-group toolbar-group-push" aria-label="File actions">
          <button aria-label="Clear active layer" className="icon-button" onClick={onClear} title="Clear layer" type="button">
            <Trash2 />
          </button>
          <button aria-label="New document" className="icon-button" onClick={onResetDocument} title="New document" type="button">
            <RotateCcw />
          </button>
          <button aria-label="Export PNG" className="primary-button" onClick={onExport} type="button">
            <Download />
            <span className="export-label">Export PNG</span>
          </button>
        </div>
      </div>
      {isSizeExpanded && <CanvasSizeControls canvasWidth={canvasWidth} canvasHeight={canvasHeight} onResize={onResize} />}
    </header>
  );
}
