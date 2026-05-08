'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

interface Props {
  imageSrc: string;
  aspectRatio?: number;
  freeAspect?: boolean;
  maxOutputPx?: number;
  onCrop: (dataUrl: string) => void;
  onCancel: () => void;
}

interface Rect { x: number; y: number; w: number; h: number }

const MIN_SIZE = 40;

export default function ImageCropper({
  imageSrc,
  aspectRatio = 1,
  freeAspect = false,
  maxOutputPx = 250,
  onCrop,
  onCancel,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const imgRef       = useRef<HTMLImageElement | null>(null);

  // Store natural image dimensions separately from canvas size
  const naturalW = useRef(0);
  const naturalH = useRef(0);

  // Canvas logical dimensions
  const [canvasW, setCanvasW] = useState(0);
  const [canvasH, setCanvasH] = useState(0);

  // Crop rect in LOGICAL canvas pixels
  const [crop, setCrop] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });

  type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null;
  const dragMode  = useRef<DragMode>(null);
  const dragStart = useRef<{ mx: number; my: number; rect: Rect }>({ mx: 0, my: 0, rect: { x:0,y:0,w:0,h:0 } });

  // ── Compute canvas size from measured container width ─────────────────────
  const computeSize = useCallback((containerWidth: number) => {
    const nw = naturalW.current;
    const nh = naturalH.current;
    if (!nw || !nh || !containerWidth) return;

    const maxH = Math.min(window.innerHeight * 0.5, 420);
    const scale = Math.min(containerWidth / nw, maxH / nh, 1);
    const dW = Math.floor(nw * scale);
    const dH = Math.floor(nh * scale);

    setCanvasW(dW);
    setCanvasH(dH);

    // Initial crop: centred, AR-correct, ~85% of the smaller dimension
    const initW = freeAspect
      ? dW * 0.85
      : Math.min(dW, dH * aspectRatio) * 0.85;
    const initH = freeAspect ? dH * 0.85 : initW / aspectRatio;
    setCrop({
      x: Math.floor((dW - initW) / 2),
      y: Math.floor((dH - initH) / 2),
      w: Math.floor(initW),
      h: Math.floor(initH),
    });
  }, [aspectRatio]);

  // ── Load image, wait for modal to paint, then measure container ───────────
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current    = img;
      naturalW.current  = img.naturalWidth;
      naturalH.current  = img.naturalHeight;
      // Double rAF ensures the modal has finished its CSS transition/layout
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          computeSize(containerRef.current?.clientWidth || 400);
        });
      });
    };
    img.src = imageSrc;
  }, [imageSrc, computeSize]);

  // ── ResizeObserver: recompute if modal resizes (e.g. on window resize) ────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && naturalW.current) computeSize(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [computeSize]);

  // ── Aspect ratio helper ────────────────────────────────────────────────────
  const withAR = (r: Rect): Rect => freeAspect ? r : ({ ...r, h: r.w / aspectRatio });

  // ── Clamp to canvas bounds while preserving AR ────────────────────────────
  const clamp = useCallback((r: Rect): Rect => {
    let { x, y, w, h } = r;
    if (w < MIN_SIZE) w = MIN_SIZE;
    if (freeAspect) {
      if (h < MIN_SIZE) h = MIN_SIZE;
      w = Math.min(w, canvasW);
      h = Math.min(h, canvasH);
    } else {
      // Fit width + derived height inside canvas
      w = Math.min(w, canvasW);
      h = w / aspectRatio;
      if (h > canvasH) { h = canvasH; w = h * aspectRatio; }
    }
    // Clamp origin so rect stays inside canvas
    x = Math.max(0, Math.min(x, canvasW - w));
    y = Math.max(0, Math.min(y, canvasH - h));
    return { x, y, w, h };
  }, [canvasW, canvasH, aspectRatio, freeAspect]);

  // ── Draw ──────────────────────────────────────────────────────────────────
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img    = imgRef.current;
    if (!canvas || !img || !canvasW || !canvasH) return;
    const ctx = canvas.getContext('2d')!;
    const { x, y, w, h } = crop;

    // 1. Draw full image as background
    ctx.clearRect(0, 0, canvasW, canvasH);
    ctx.drawImage(img, 0, 0, canvasW, canvasH);

    // 2. Dim the 4 regions outside the crop (no clearRect/compositing needed)
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    // top
    if (y > 0)              ctx.fillRect(0,   0,      canvasW, y);
    // bottom
    if (y + h < canvasH)    ctx.fillRect(0,   y + h,  canvasW, canvasH - (y + h));
    // left  (between top and bottom strips)
    if (x > 0)              ctx.fillRect(0,   y,      x,       h);
    // right (between top and bottom strips)
    if (x + w < canvasW)    ctx.fillRect(x + w, y,   canvasW - (x + w), h);

    // 3. Crop border
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    // 4. Rule-of-thirds grid
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.5;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(x + (w*i)/3, y); ctx.lineTo(x + (w*i)/3, y+h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + (h*i)/3); ctx.lineTo(x+w, y + (h*i)/3); ctx.stroke();
    }

    // 5. Corner handles
    const H = 10;
    ctx.fillStyle = '#3b82f6';
    [[x, y], [x+w, y], [x, y+h], [x+w, y+h]].forEach(([hx, hy]) => {
      ctx.fillRect(hx - H/2, hy - H/2, H, H);
    });
  }, [canvasW, canvasH, crop]);

  useEffect(() => { draw(); }, [draw]);

  // ── getPos: map pointer → LOGICAL canvas coords ───────────────────────────
  // The canvas is rendered at width:100%/height:auto (CSS), so its displayed
  // size differs from its logical (canvasW×canvasH) size. We must scale.
  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect   = canvas.getBoundingClientRect();        // rendered size
    const scaleX = canvasW / rect.width;
    const scaleY = canvasH / rect.height;
    const src    = 'touches' in e ? e.touches[0] : e;
    return {
      mx: (src.clientX - rect.left) * scaleX,
      my: (src.clientY - rect.top)  * scaleY,
    };
  };

  // ── Hit-test ──────────────────────────────────────────────────────────────
  const hitTest = (mx: number, my: number): DragMode => {
    const H = 14;
    const { x, y, w, h } = crop;
    if (Math.abs(mx-x)     < H && Math.abs(my-y)     < H) return 'nw';
    if (Math.abs(mx-(x+w)) < H && Math.abs(my-y)     < H) return 'ne';
    if (Math.abs(mx-x)     < H && Math.abs(my-(y+h)) < H) return 'sw';
    if (Math.abs(mx-(x+w)) < H && Math.abs(my-(y+h)) < H) return 'se';
    if (mx > x && mx < x+w && my > y && my < y+h) return 'move';
    return null;
  };

  // ── Pointer handlers ──────────────────────────────────────────────────────
  const onDown = (e: React.MouseEvent | React.TouchEvent) => {
    const { mx, my } = getPos(e);
    const mode = hitTest(mx, my);
    if (!mode) return;
    dragMode.current  = mode;
    dragStart.current = { mx, my, rect: { ...crop } };
  };

  const onMove = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    if (!dragMode.current) {
      const { mx, my } = getPos(e);
      const hit = hitTest(mx, my);
      canvas.style.cursor = hit === 'move' ? 'move' : hit ? 'nwse-resize' : 'crosshair';
      return;
    }
    e.preventDefault();
    const { mx, my } = getPos(e);
    const dx = mx - dragStart.current.mx;
    const r  = dragStart.current.rect;

    // Width drives height to maintain AR
    let next: Rect = { ...r };
    if      (dragMode.current === 'move') { next = { ...r, x: r.x+dx, y: r.y+(my-dragStart.current.my) }; }
    else if (freeAspect) {
      const dy = my - dragStart.current.my;
      if      (dragMode.current === 'se') { next = { x: r.x,    y: r.y,    w: r.w+dx,  h: r.h+dy }; }
      else if (dragMode.current === 'sw') { next = { x: r.x+dx, y: r.y,    w: r.w-dx,  h: r.h+dy }; }
      else if (dragMode.current === 'ne') { next = { x: r.x,    y: r.y+dy, w: r.w+dx,  h: r.h-dy }; }
      else if (dragMode.current === 'nw') { next = { x: r.x+dx, y: r.y+dy, w: r.w-dx,  h: r.h-dy }; }
    } else {
      if      (dragMode.current === 'se')   { next = withAR({ x: r.x,    y: r.y,    w: r.w+dx, h:0 }); }
      else if (dragMode.current === 'sw')   { next = withAR({ x: r.x+dx, y: r.y,    w: r.w-dx, h:0 }); }
      else if (dragMode.current === 'ne')   { const nw=r.w+dx; next = withAR({ x: r.x,    y: r.y+(r.h-nw/aspectRatio), w: nw, h:0 }); }
      else if (dragMode.current === 'nw')   { const nw=r.w-dx; next = withAR({ x: r.x+dx, y: r.y+(r.h-nw/aspectRatio), w: nw, h:0 }); }
    }
    setCrop(clamp(next));
  };

  const onUp = () => { dragMode.current = null; };

  // ── Apply crop ─────────────────────────────────────────────────────────────
  const handleApply = () => {
    const img = imgRef.current;
    if (!img || !canvasW) return;

    // Scale logical-canvas crop back to natural image pixels
    const scX = naturalW.current / canvasW;
    const scY = naturalH.current / canvasH;
    const srcX = crop.x * scX,  srcY = crop.y * scY;
    const srcW = crop.w * scX,  srcH = crop.h * scY;

    // Output: longest side = maxOutputPx, AR preserved
    const ratio = maxOutputPx / Math.max(srcW, srcH);
    const outW  = Math.round(srcW * ratio);
    const outH  = Math.round(srcH * ratio);

    const out = document.createElement('canvas');
    out.width = outW; out.height = outH;
    out.getContext('2d')!.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
    onCrop(out.toDataURL('image/png'));
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Drag the corners to adjust the crop area, then click <strong>Apply Crop</strong>.
      </p>

      <div
        ref={containerRef}
        className="w-full flex justify-center bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden"
        style={{ minHeight: 120 }}
      >
        {canvasW > 0 && (
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            style={{ touchAction: 'none', display: 'block', width: '100%', height: 'auto' }}
            onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}
            onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={onUp}
          />
        )}
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium">
          Cancel
        </button>
        <button type="button" onClick={handleApply}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-md transition-colors">
          Apply Crop
        </button>
      </div>
    </div>
  );
}
