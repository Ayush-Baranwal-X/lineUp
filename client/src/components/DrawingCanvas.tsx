import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BRUSH_SIZES,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLOR_PALETTE,
  GHOST_INK_LIFETIME_MS,
  type ChaosTwist,
  type ChatMessageKind,
  type DrawAction,
  type GameMode,
  type Point,
} from '@scribble/shared';
import {
  Droplet,
  Eraser,
  PaintBucket,
  Paintbrush,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { floodFillCanvas } from '../lib/floodFill';
import { socket } from '../lib/socket';
import { sfx } from '../lib/sfx';

type ToolKind = 'brush' | 'fill' | 'eraser';

export interface FloatingCanvasToast {
  id: string;
  senderName: string;
  text: string;
  kind: ChatMessageKind;
}

interface DrawingCanvasProps {
  isDrawer: boolean;
  canDrawNow: boolean;
  gameMode: GameMode;
  chaosTwist: ChaosTwist | null;
  inkRemaining: number;
  maxInk: number;
  initialHistory: DrawAction[];
  canUndo: boolean;
  canRedo: boolean;
  turnKey: string;
  floatingToasts?: FloatingCanvasToast[];
  compactMaxHeightPx?: number | null;
}

function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  color: string,
  size: number,
  points: Point[],
  alpha = 1,
): void {
  if (points.length === 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
  }

  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

function resetCanvasWhite(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();
}

export function DrawingCanvas({
  isDrawer,
  canDrawNow,
  gameMode,
  chaosTwist,
  inkRemaining,
  maxInk,
  initialHistory,
  canUndo,
  canRedo,
  turnKey,
  floatingToasts = [],
  compactMaxHeightPx = null,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actionsRef = useRef<DrawAction[]>([]);

  const [tool, setTool] = useState<ToolKind>('brush');
  const [color, setColor] = useState<string>(COLOR_PALETTE[0]);
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[2].size);
  const [localInk, setLocalInk] = useState<number>(inkRemaining);
  const [localCanUndo, setLocalCanUndo] = useState<boolean>(canUndo);
  const [localCanRedo, setLocalCanRedo] = useState<boolean>(canRedo);

  const activeStrokeIdRef = useRef<string | null>(null);
  const pendingPointsRef = useRef<Point[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isNoEraser = gameMode === 'chaos' && chaosTwist === 'no_eraser';
  const isTinyBrush = gameMode === 'chaos' && chaosTwist === 'tiny_brush';
  const isMirror = gameMode === 'chaos' && chaosTwist === 'mirror_canvas';

  const effectiveSize = isTinyBrush ? Math.min(6, brushSize) : brushSize;

  useEffect(() => {
    setLocalInk(inkRemaining);
  }, [inkRemaining]);

  useEffect(() => {
    setLocalCanUndo(canUndo);
    setLocalCanRedo(canRedo);
  }, [canUndo, canRedo]);

  useEffect(() => {
    if (isNoEraser && tool === 'eraser') {
      setTool('brush');
    }
  }, [isNoEraser, tool]);

  const replayAllActions = useCallback(
    (actions: DrawAction[], ghostFilterNow?: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      resetCanvasWhite(ctx);

      for (const action of actions) {
        let alpha = 1;
        if (ghostFilterNow !== undefined) {
          const age = ghostFilterNow - action.createdAt;
          if (age >= GHOST_INK_LIFETIME_MS) continue;
          const fadeStart = GHOST_INK_LIFETIME_MS - 1500;
          if (age > fadeStart) {
            alpha = Math.max(0, 1 - (age - fadeStart) / 1500);
          }
        }

        if (action.type === 'clear') {
          resetCanvasWhite(ctx);
        } else if (action.type === 'fill') {
          if (alpha > 0.25) {
            floodFillCanvas(ctx, action.x, action.y, action.color);
          }
        } else if (action.type === 'stroke') {
          drawSmoothStroke(ctx, action.color, action.size, action.points, alpha);
        }
      }
    },
    [],
  );

  useEffect(() => {
    actionsRef.current = initialHistory.map((a) =>
      a.type === 'stroke' ? { ...a, points: [...a.points] } : { ...a },
    );
    replayAllActions(
      actionsRef.current,
      gameMode === 'ghost_ink' ? Date.now() : undefined,
    );
  }, [turnKey, initialHistory, gameMode, replayAllActions]);

  useEffect(() => {
    if (gameMode !== 'ghost_ink' || !canDrawNow) return;
    let rafId = 0;
    const tick = () => {
      replayAllActions(actionsRef.current, Date.now());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gameMode, canDrawNow, replayAllActions]);

  useEffect(() => {
    const onStrokeStart = (payload: {
      actionId: string;
      color: string;
      size: number;
      isEraser?: boolean;
      point: Point;
      createdAt: number;
      inkRemaining: number;
    }) => {
      setLocalInk(payload.inkRemaining);
      const action: DrawAction = {
        id: payload.actionId,
        type: 'stroke',
        color: payload.color,
        size: payload.size,
        points: [payload.point],
        isEraser: payload.isEraser,
        createdAt: payload.createdAt,
      };
      actionsRef.current.push(action);

      if (gameMode !== 'ghost_ink') {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          drawSmoothStroke(ctx, action.color, action.size, action.points);
        }
      }
    };

    const onStrokePoints = (payload: {
      actionId: string;
      points: Point[];
      inkRemaining: number;
    }) => {
      setLocalInk(payload.inkRemaining);
      const target = actionsRef.current.find(
        (a): a is Extract<DrawAction, { type: 'stroke' }> =>
          a.type === 'stroke' && a.id === payload.actionId,
      );
      if (!target || payload.points.length === 0) return;

      const prevCount = target.points.length;
      target.points.push(...payload.points);

      if (gameMode !== 'ghost_ink') {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          const tailStart = Math.max(0, prevCount - 2);
          drawSmoothStroke(ctx, target.color, target.size, target.points.slice(tailStart));
        }
      }
    };

    const onFill = (payload: {
      actionId: string;
      color: string;
      x: number;
      y: number;
      createdAt: number;
      inkRemaining: number;
    }) => {
      setLocalInk(payload.inkRemaining);
      actionsRef.current.push({
        id: payload.actionId,
        type: 'fill',
        color: payload.color,
        x: payload.x,
        y: payload.y,
        createdAt: payload.createdAt,
      });
      if (gameMode !== 'ghost_ink') {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          floodFillCanvas(ctx, payload.x, payload.y, payload.color);
        }
      }
    };

    const onClear = (payload: { actionId: string; createdAt: number }) => {
      actionsRef.current.push({
        id: payload.actionId,
        type: 'clear',
        createdAt: payload.createdAt,
      });
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        resetCanvasWhite(ctx);
      }
    };

    const onSync = (payload: {
      drawHistory: DrawAction[];
      canUndo: boolean;
      canRedo: boolean;
      inkRemaining: number;
    }) => {
      actionsRef.current = payload.drawHistory.map((a) =>
        a.type === 'stroke' ? { ...a, points: [...a.points] } : { ...a },
      );
      setLocalCanUndo(payload.canUndo);
      setLocalCanRedo(payload.canRedo);
      setLocalInk(payload.inkRemaining);
      replayAllActions(
        actionsRef.current,
        gameMode === 'ghost_ink' ? Date.now() : undefined,
      );
    };

    socket.on('draw:stroke-start', onStrokeStart);
    socket.on('draw:stroke-points', onStrokePoints);
    socket.on('draw:fill', onFill);
    socket.on('draw:clear', onClear);
    socket.on('draw:sync', onSync);

    return () => {
      socket.off('draw:stroke-start', onStrokeStart);
      socket.off('draw:stroke-points', onStrokePoints);
      socket.off('draw:fill', onFill);
      socket.off('draw:clear', onClear);
      socket.off('draw:sync', onSync);
    };
  }, [gameMode, replayAllActions]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    let x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    if (isMirror) {
      x = CANVAS_WIDTH - x;
    }
    return {
      x: Math.max(0, Math.min(CANVAS_WIDTH, Math.round(x * 10) / 10)),
      y: Math.max(0, Math.min(CANVAS_HEIGHT, Math.round(y * 10) / 10)),
    };
  };

  const flushPendingPoints = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const id = activeStrokeIdRef.current;
    if (!id || pendingPointsRef.current.length === 0) return;

    const batch = pendingPointsRef.current.splice(0, pendingPointsRef.current.length);
    socket.emit('draw:stroke-points', { actionId: id, points: batch });
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !canDrawNow) return;
    if (gameMode === 'ink_limit' && localInk <= 0) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = toCanvasPoint(e);
    const actionId = `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    if (tool === 'fill') {
      if (gameMode === 'ink_limit' && localInk <= 0) return;
      floodFillCanvas(ctx, pt.x, pt.y, color);
      actionsRef.current.push({
        id: actionId,
        type: 'fill',
        color,
        x: pt.x,
        y: pt.y,
        createdAt: Date.now(),
      });
      setLocalCanUndo(!isNoEraser);
      setLocalCanRedo(false);
      if (gameMode === 'ink_limit') {
        setLocalInk((prev) => Math.max(0, prev - 140));
      }
      socket.emit('draw:fill', { actionId, color, x: pt.x, y: pt.y });
      sfx.playPop();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const isEraser = tool === 'eraser' && !isNoEraser;
    const strokeColor = isEraser ? '#FFFFFF' : color;

    activeStrokeIdRef.current = actionId;
    pendingPointsRef.current = [];

    const action: Extract<DrawAction, { type: 'stroke' }> = {
      id: actionId,
      type: 'stroke',
      color: strokeColor,
      size: effectiveSize,
      points: [pt],
      isEraser,
      createdAt: Date.now(),
    };
    actionsRef.current.push(action);

    if (gameMode !== 'ghost_ink') {
      drawSmoothStroke(ctx, strokeColor, effectiveSize, [pt]);
    }

    setLocalCanUndo(!isNoEraser);
    setLocalCanRedo(false);
    if (gameMode === 'ink_limit') {
      setLocalInk((prev) => Math.max(0, prev - Math.round(2 + effectiveSize * 0.25)));
    }

    socket.emit('draw:stroke-start', {
      actionId,
      color: strokeColor,
      size: effectiveSize,
      isEraser,
      point: pt,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !canDrawNow) return;
    const id = activeStrokeIdRef.current;
    if (!id) return;
    if (gameMode === 'ink_limit' && localInk <= 0) return;

    const stroke = actionsRef.current.find(
      (a): a is Extract<DrawAction, { type: 'stroke' }> => a.type === 'stroke' && a.id === id,
    );
    if (!stroke) return;

    const pt = toCanvasPoint(e);
    const prev = stroke.points[stroke.points.length - 1];
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist < 1.5) return;

    if (gameMode === 'ink_limit') {
      const segCost = dist * (0.04 + stroke.size * 0.012);
      setLocalInk((curr) => Math.max(0, Math.round((curr - segCost) * 10) / 10));
    }

    const prevCount = stroke.points.length;
    stroke.points.push(pt);
    pendingPointsRef.current.push(pt);

    if (gameMode !== 'ghost_ink') {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        const tailStart = Math.max(0, prevCount - 2);
        drawSmoothStroke(ctx, stroke.color, stroke.size, stroke.points.slice(tailStart));
      }
    }

    if (!flushTimerRef.current) {
      flushTimerRef.current = setTimeout(flushPendingPoints, 24);
    }
  };

  const finishStroke = () => {
    const id = activeStrokeIdRef.current;
    if (!id) return;
    flushPendingPoints();
    activeStrokeIdRef.current = null;
    socket.emit('draw:stroke-end', { actionId: id });
  };

  const handleClear = () => {
    if (!isDrawer || !canDrawNow || isNoEraser) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) resetCanvasWhite(ctx);
    const actionId = `clr_${Date.now().toString(36)}`;
    actionsRef.current.push({ id: actionId, type: 'clear', createdAt: Date.now() });
    setLocalCanUndo(true);
    setLocalCanRedo(false);
    socket.emit('draw:clear', { actionId });
    sfx.playPop();
  };

  const handleUndo = () => {
    if (!isDrawer || !canDrawNow || isNoEraser || !localCanUndo) return;
    socket.emit('draw:undo');
    sfx.playPop();
  };

  const handleRedo = () => {
    if (!isDrawer || !canDrawNow || isNoEraser || !localCanRedo) return;
    socket.emit('draw:redo');
    sfx.playPop();
  };

  const inkPct = Math.max(0, Math.min(100, Math.round((localInk / maxInk) * 100)));

  const canvasMaxWidthClass = isDrawer
    ? 'max-w-[min(100%,calc(48dvh*1.25))]'
    : 'max-w-[min(100%,calc(44dvh*1.25))]';

  const canvasWrapperStyle =
    compactMaxHeightPx !== null
      ? { maxWidth: `min(100%, ${Math.round(compactMaxHeightPx * 1.25)}px)` }
      : undefined;

  return (
    <div className="space-y-1.5 sm:space-y-2.5">
      {/* Canvas Board — larger 5:4 mobile-friendly canvas, aspect-locked and viewport-safe */}
      <div
        style={canvasWrapperStyle}
        className={`relative mx-auto w-full ${
          compactMaxHeightPx === null ? canvasMaxWidthClass : ''
        } lg:max-w-full rounded-2xl border-[2.5px] sm:border-[3px] border-ink bg-white shadow-[4px_4px_0_#1A1B26] sm:shadow-[5px_5px_0_#1A1B26] overflow-hidden`}
      >
        {isMirror && (
          <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-coral text-white border-2 border-ink text-[10px] sm:text-[11px] font-bold uppercase tracking-wider pointer-events-none">
            Mirror Mode
          </div>
        )}

        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={`w-full aspect-[5/4] block touch-none overscroll-none bg-white ${
            isDrawer && canDrawNow
              ? tool === 'fill'
                ? 'cursor-cell'
                : 'cursor-crosshair'
              : 'cursor-default'
          }`}
        />

        {/* Ephemeral Floating Message Popups (bottom-right, oldest at bottom, newest stacked above) */}
        {floatingToasts.length > 0 && (
          <div className="absolute bottom-2 right-2 z-10 pointer-events-none flex flex-col-reverse items-end gap-1 max-w-[80%]">
            {floatingToasts.map((toast) => {
              const tone =
                toast.kind === 'correct'
                  ? 'bg-mint/95 text-emerald-950 border-emerald-700'
                  : toast.kind === 'close'
                  ? 'bg-marigold/95 text-amber-950 border-amber-600'
                  : toast.kind === 'vip'
                  ? 'bg-violet/90 text-white border-violet'
                  : 'bg-white/92 text-ink border-ink/35';

              return (
                <div
                  key={toast.id}
                  className={`px-2.5 py-0.5 sm:py-1 rounded-full border shadow-sm text-[11px] sm:text-xs font-bold backdrop-blur-[2px] animate-pop-in truncate max-w-full ${tone}`}
                >
                  {toast.kind === 'guess' || toast.kind === 'vip' ? (
                    <>
                      <span className={toast.kind === 'vip' ? 'text-white/90' : 'text-cobalt'}>
                        {toast.senderName}:{' '}
                      </span>
                      <span>{toast.text}</span>
                    </>
                  ) : (
                    <span>{toast.text}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {gameMode === 'ink_limit' && (
          <div className="absolute bottom-2 left-2 z-10 bg-cream/95 border-2 border-ink rounded-xl px-2.5 py-1 flex items-center gap-1.5 shadow-[2px_2px_0_#1A1B26] pointer-events-none">
            <Droplet className="w-3.5 h-3.5 text-cobalt fill-cobalt" />
            <div className="w-16 sm:w-24 h-2 bg-paper rounded-full border border-ink overflow-hidden">
              <div
                style={{ width: `${inkPct}%` }}
                className={`h-full transition-all duration-75 ${
                  inkPct > 30 ? 'bg-cobalt' : 'bg-coral'
                }`}
              />
            </div>
            <span className="font-mono text-[10px] sm:text-[11px] font-bold">{inkPct}%</span>
          </div>
        )}
      </div>

      {/* Studio Artist Toolbar (Drawer Only, Mobile-Compact) */}
      {isDrawer && canDrawNow && (
        <div className="card-studio-sm p-2 sm:p-3 space-y-1.5 sm:space-y-2 animate-pop-in">
          {/* Row 1: Tools + Undo/Redo/Clear */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTool('brush')}
                className={`btn-studio px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 ${
                  tool === 'brush' ? 'bg-cobalt text-white' : 'bg-white text-ink'
                }`}
                title="Brush"
              >
                <Paintbrush className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Brush</span>
              </button>

              <button
                type="button"
                onClick={() => setTool('fill')}
                className={`btn-studio px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 ${
                  tool === 'fill' ? 'bg-cobalt text-white' : 'bg-white text-ink'
                }`}
                title="Bucket Fill (fills region or whole canvas)"
              >
                <PaintBucket className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Fill</span>
              </button>

              <button
                type="button"
                disabled={isNoEraser}
                onClick={() => setTool('eraser')}
                className={`btn-studio px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 ${
                  tool === 'eraser' ? 'bg-coral text-white' : 'bg-white text-ink'
                }`}
                title={isNoEraser ? 'Eraser disabled by Chaos Twist!' : 'Eraser'}
              >
                <Eraser className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden xs:inline sm:inline">Erase</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={isNoEraser || !localCanUndo}
                onClick={handleUndo}
                className="btn-studio p-1.5 sm:p-2 bg-white"
                title="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={isNoEraser || !localCanRedo}
                onClick={handleRedo}
                className="btn-studio p-1.5 sm:p-2 bg-white"
                title="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={isNoEraser}
                onClick={handleClear}
                className="btn-studio px-2 py-1.5 sm:px-2.5 sm:py-2 bg-coral/15 text-coral flex items-center gap-1 text-xs font-bold"
                title={isNoEraser ? 'Clear disabled by Chaos Twist!' : 'Clear Canvas'}
              >
                <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </div>
          </div>

          {/* Row 2: Brush Sizes */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-ink/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink/55 shrink-0">
              Size
            </span>
            <div className="flex items-center gap-1.5 flex-1 justify-end sm:justify-start">
              {BRUSH_SIZES.map((b) => {
                const disabledByTwist = isTinyBrush && b.size > 8;
                const active =
                  effectiveSize === b.size || (isTinyBrush && b.size === 4 && effectiveSize <= 6);
                return (
                  <button
                    key={b.label}
                    type="button"
                    disabled={disabledByTwist}
                    onClick={() => {
                      setBrushSize(b.size);
                      if (tool === 'fill') setTool('brush');
                    }}
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center transition ${
                      active
                        ? 'border-ink bg-marigold shadow-[2px_2px_0_#1A1B26]'
                        : 'border-ink/25 bg-white hover:border-ink'
                    } ${disabledByTwist ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                    title={`Size ${b.label}`}
                  >
                    <span
                      style={{
                        width: Math.min(20, Math.max(4, b.size * 0.48)),
                        height: Math.min(20, Math.max(4, b.size * 0.48)),
                      }}
                      className="rounded-full bg-ink block"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Scrollable Swatches on Mobile, Wrapped on Tablet/Desktop */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-ink/10 overflow-x-auto sm:overflow-visible sm:flex-wrap no-scrollbar pb-0.5">
            {COLOR_PALETTE.map((swatch) => {
              const selected =
                color.toLowerCase() === swatch.toLowerCase() && tool !== 'eraser';
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => {
                    setColor(swatch);
                    if (tool === 'eraser') setTool('brush');
                  }}
                  style={{ backgroundColor: swatch }}
                  className={`w-7 h-7 shrink-0 rounded-lg border-2 cursor-pointer transition ${
                    selected
                      ? 'border-ink scale-110 shadow-[2px_2px_0_#1A1B26] ring-2 ring-white'
                      : 'border-ink/35 hover:scale-105'
                  }`}
                  aria-label={`Color ${swatch}`}
                />
              );
            })}

            <label
              className="shrink-0 ml-1 inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border-2 border-ink bg-white text-xs font-bold cursor-pointer hover:bg-paper"
              title="Pick any custom color"
            >
              <span
                style={{ backgroundColor: color }}
                className="w-3.5 h-3.5 rounded-full border border-ink"
              />
              <span>Custom</span>
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  if (tool === 'eraser') setTool('brush');
                }}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
