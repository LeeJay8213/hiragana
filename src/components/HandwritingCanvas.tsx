import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Eraser, Eye, EyeOff, Undo2 } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

export interface HandwritingCanvasHandle {
  getStrokes: () => Point[][];
  clear: () => void;
  hasStrokes: () => boolean;
}

interface HandwritingCanvasProps {
  targetChar: string;
  disabled: boolean;
  showAnswerOverlay: boolean;
  isCorrectOverlay?: boolean;
  onStrokesChange?: (strokeCount: number) => void;
}

const LOGICAL_SIZE = 300;
const STROKE_WIDTH = 11;

export const HandwritingCanvas = forwardRef<
  HandwritingCanvasHandle,
  HandwritingCanvasProps
>(function HandwritingCanvas(
  {
    targetChar,
    disabled,
    showAnswerOverlay,
    isCorrectOverlay,
    onStrokesChange,
  },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Point[][]>([]);
  const activeStrokeRef = useRef<Point[] | null>(null);

  const [strokeCount, setStrokeCount] = useState(0);
  const [showGuideHint, setShowGuideHint] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(true);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    if (
      canvas.width !== LOGICAL_SIZE * dpr ||
      canvas.height !== LOGICAL_SIZE * dpr
    ) {
      canvas.width = LOGICAL_SIZE * dpr;
      canvas.height = LOGICAL_SIZE * dpr;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = STROKE_WIDTH;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawStroke = (pts: Point[]) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      if (pts.length === 1) {
        ctx.fillStyle = '#0F172A';
        ctx.arc(pts[0].x, pts[0].y, STROKE_WIDTH / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    };

    for (const stroke of strokesRef.current) {
      drawStroke(stroke);
    }
    if (activeStrokeRef.current) {
      drawStroke(activeStrokeRef.current);
    }

    ctx.restore();
  }, []);

  useEffect(() => {
    redraw();
  }, [redraw]);

  // Reset hint visibility when a new answer overlay appears
  useEffect(() => {
    if (showAnswerOverlay) {
      setOverlayVisible(true);
    } else {
      setShowGuideHint(false);
    }
  }, [showAnswerOverlay, targetChar]);

  const clearCanvas = useCallback(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    onStrokesChange?.(0);
    redraw();
  }, [onStrokesChange, redraw]);

  const undoLastStroke = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    const nextCount = strokesRef.current.length;
    setStrokeCount(nextCount);
    onStrokesChange?.(nextCount);
    redraw();
  }, [onStrokesChange, redraw]);

  useImperativeHandle(
    ref,
    () => ({
      getStrokes: () => strokesRef.current.map((s) => [...s]),
      clear: clearCanvas,
      hasStrokes: () => strokesRef.current.length > 0,
    }),
    [clearCanvas]
  );

  const getPointerPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * LOGICAL_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * LOGICAL_SIZE,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeStrokeRef.current = [getPointerPoint(e)];
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getPointerPoint(e);
    const current = activeStrokeRef.current;
    const prev = current[current.length - 1];
    // Filter micro-jitter (< 1.5px)
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.5) return;
    current.push(pt);
    redraw();
  };

  const finishStroke = () => {
    if (!activeStrokeRef.current) return;
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    const nextCount = strokesRef.current.length;
    setStrokeCount(nextCount);
    onStrokesChange?.(nextCount);
    redraw();
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Square Japanese Writing Pad */}
      <div
        className={`relative w-[268px] h-[268px] sm:w-[296px] sm:h-[296px] rounded-2xl border bg-slate-50/50 overflow-hidden select-none transition-colors ${
          showAnswerOverlay
            ? isCorrectOverlay
              ? 'border-emerald-400 bg-emerald-50/20'
              : 'border-rose-400 bg-rose-50/20'
            : 'border-slate-300'
        }`}
      >
        {/* Subtle Japanese Writing Grid Crosshair */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 300 300"
        >
          <line
            x1="150"
            y1="14"
            x2="150"
            y2="286"
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <line
            x1="14"
            y1="150"
            x2="286"
            y2="150"
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <rect
            x="24"
            y="24"
            width="252"
            height="252"
            rx="12"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1"
          />
        </svg>

        {/* Optional faint trace hint BEFORE answering */}
        {!showAnswerOverlay && showGuideHint && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center font-kana text-[11rem] sm:text-[12rem] leading-none text-slate-300/60 select-none"
            lang="ja"
          >
            {targetChar}
          </div>
        )}

        {/* Exact Reference Character Overlay AFTER grading */}
        {showAnswerOverlay && overlayVisible && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center justify-center font-kana text-[11rem] sm:text-[12rem] leading-none select-none ${
              isCorrectOverlay ? 'text-emerald-600/35' : 'text-indigo-600/35'
            }`}
            lang="ja"
          >
            {targetChar}
          </div>
        )}

        {/* Interactive Drawing Surface */}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={`relative z-10 w-full h-full touch-none ${
            disabled ? 'cursor-default' : 'cursor-crosshair'
          }`}
          aria-label="일본어 손글씨 입력 캔버스"
        />

        {strokeCount === 0 && !showAnswerOverlay && (
          <span className="pointer-events-none absolute bottom-3 inset-x-0 text-center text-xs text-slate-400">
            손가락이나 마우스로 그려보세요
          </span>
        )}
      </div>

      {/* Canvas Toolbar */}
      <div className="flex items-center justify-center gap-2 text-xs">
        {!showAnswerOverlay ? (
          <>
            <button
              type="button"
              disabled={disabled || strokeCount === 0}
              onClick={undoLastStroke}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>되돌리기</span>
            </button>
            <button
              type="button"
              disabled={disabled || strokeCount === 0}
              onClick={clearCanvas}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap"
            >
              <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
              <span>지우기</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setShowGuideHint((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                showGuideHint
                  ? 'text-indigo-700 bg-indigo-50 border border-indigo-200'
                  : 'text-slate-600 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              {showGuideHint ? (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{showGuideHint ? '힌트 숨기기' : '모양 힌트'}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setOverlayVisible((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
          >
            {overlayVisible ? (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {overlayVisible ? '정답 겹쳐보기 끄기' : '정답 겹쳐보기 켜기'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
});
