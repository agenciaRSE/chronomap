import React, { useLayoutEffect, useRef } from 'react';
import { addMinutes } from 'date-fns';
import { isES } from '../src/lib/i18n';

interface TimeScrubberProps {
  time: Date;
  onChange: (newTime: Date) => void;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
}

const PX_PER_MINUTE = 2;
const TICK_MINUTES = 5;
const keySteps: Record<string, number> = {
  ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1,
  PageDown: -60, PageUp: 60,
};
const valueFormat = new Intl.DateTimeFormat(isES ? 'es-ES' : 'en-US', {
  dateStyle: 'medium', timeStyle: 'short',
});

function drawRuler(canvas: HTMLCanvasElement, time: Date) {
  const ctx = canvas.getContext('2d');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!ctx || !width || !height) return;

  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const style = getComputedStyle(canvas);
  const muted = style.color;
  const primary = style.getPropertyValue('--color-primary');
  const compact = height <= 44;
  const baseline = height - 10;
  const center = width / 2;
  const labelColor = ctx.createLinearGradient(center - 60, 0, center + 60, 0);
  labelColor.addColorStop(0, muted);
  labelColor.addColorStop(.5, primary);
  labelColor.addColorStop(1, muted);

  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = style.getPropertyValue('--color-border');
  ctx.fillRect(0, baseline, width, 1);

  // Step in elapsed minutes, reading the actual local clock at each tick.
  // This preserves repeated/skipped hours across daylight saving changes.
  const elapsedMs = (time.getMinutes() % TICK_MINUTES * 60 + time.getSeconds()) * 1000 + time.getMilliseconds();
  const count = Math.ceil((center + 24) / (TICK_MINUTES * PX_PER_MINUTE));
  const tickWidth = Math.max(1, Math.round(dpr)) / dpr;
  for (let i = -count; i <= count; i++) {
    const deltaMs = i * TICK_MINUTES * 60_000 - elapsedMs;
    const tick = new Date(time.getTime() + deltaMs);
    const minute = tick.getMinutes();
    const x = center + deltaMs / 60_000 * PX_PER_MINUTE;
    const length = minute === 0 ? 17 : minute === 30 ? 12 : minute % 15 === 0 ? 9 : 5;
    const size = compact ? Math.round(length * .75) : length;
    ctx.fillStyle = muted;
    ctx.globalAlpha = minute === 0 ? .9 : minute % 15 === 0 ? .65 : .35;
    ctx.fillRect(Math.round((x - tickWidth / 2) * dpr) / dpr, baseline - size, tickWidth, size);
    ctx.globalAlpha = 1;

    if (minute === 0) {
      const hour = tick.getHours();
      const label = isES ? `${hour}:00` : `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
      ctx.fillStyle = labelColor;
      ctx.fillText(label, x, compact ? 11 : 15);
    }
  }
}

export const TimeScrubber: React.FC<TimeScrubberProps> = ({
  time, onChange, onInteractionStart, onInteractionEnd,
}) => {
  const rulerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentTime = useRef(time);
  const drag = useRef<{ id: number; x: number; time: Date } | null>(null);

  useLayoutEffect(() => {
    currentTime.current = time;
    drawRuler(canvasRef.current!, time);
  }, [time]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    const redraw = () => drawRuler(canvas, currentTime.current);
    // Chrome otherwise treats a fast scrub as a fling and swallows the next
    // tap (for example on Live). Only this control owns the touch gesture.
    const ruler = rulerRef.current!;
    const startTouch = (event: TouchEvent) => {
      if (event.cancelable && event.touches.length === 1) event.preventDefault();
    };
    ruler.addEventListener('touchstart', startTouch, { passive: false });
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    document.fonts.addEventListener('loadingdone', redraw);
    return () => {
      ruler.removeEventListener('touchstart', startTouch);
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', redraw);
    };
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, time };
    onInteractionStart?.();
  };

  const handlePointerMove = (event: React.PointerEvent) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    // Calculate from the original point so batched pointer events never lose motion.
    onChange(addMinutes(start.time, (start.x - event.clientX) / PX_PER_MINUTE));
  };

  const endDrag = (event: React.PointerEvent) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    onInteractionEnd?.();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const step = keySteps[event.key];
    if (!step || event.altKey || event.metaKey || event.ctrlKey || drag.current) return;
    event.preventDefault();
    onChange(addMinutes(time, step));
  };

  return (
    <div
      ref={rulerRef}
      className="time-ruler"
      role="spinbutton"
      tabIndex={0}
      aria-label={isES ? 'Línea de tiempo' : 'Timeline'}
      aria-valuenow={Math.floor(time.getTime() / 60_000)}
      aria-valuetext={valueFormat.format(time)}
      title={isES ? 'Arrastra o usa las flechas para cambiar la hora' : 'Drag or use arrow keys to change the time'}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
};
