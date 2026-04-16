'use client';

/**
 * ImageCropper — zero-dependency canvas-based crop modal.
 *
 * Props:
 *   imageSrc   – data: URL of the image to crop
 *   aspectRatio – optional W/H ratio (default: 1 — square)
 *   maxOutputPx – longest side of the cropped output in px (default: 250)
 *   onCrop      – called with the cropped image as a data: URL
 *   onCancel    – called when the user cancels
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

interface Props {
  imageSrc: string;
  aspectRatio?: number;
  maxOutputPx?: number;
  onCrop: (dataUrl: string) => void;
  onCancel: () => void;
}

interface Rect { x: number; y: number; w: number; h: number }

const MIN_SIZE = 40;

export default function ImageCropper({
  imageSrc,
  aspectRatio = 1,
  maxOutputPx = 250,
  onCrop,
  onCancel,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const imgRef       = useRef<HTMLImageElement | null>(null);

  // Displayed canvas dimensions
  const [canvasW, setCanvasW] = useState(0);
  const [canvasH, setCanvasH] = useState(0);
  // Scale: naturalPx / displayedPx
  const scaleRef = useRef(1);

  // Crop rect in DISPLAY pixels
  const [crop, setCrop] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });

  // Drag state stored in refs (no re-render during drag)
  type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null;
  const dragMode    = useRef<DragMode>(null);
  const dragStart   = useRef<{ mx: number; my: number; rect: Rect }>({ mx: 0, my: 0, rect: { x:0,y:0,w:0,h:0 } });

  // ── Load image & compute canvas size ──────────────────────────────────────
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const container = containerRef.current;
      if (!container) return;
      const maxW = container.clientWidth || 480;
      const maxH = Math.min(window.innerHeight * 0.55, 480);
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
      const dW = Math.round(img.naturalWidth  * scale);
      const dH = Math.round(img.naturalHeight * scale);
      scaleRef.current = img.naturalWidth / dW;
      setCanvasW(dW);
      setCanvasH(dH);
      // Initial crop: centred square fitting both dimensions
      const side = Math.min(dW, dH) * 0.95;
      const sideH = aspectRatio === 1 ? side : side / aspectRatio;
      const sideW = aspectRatio === 1 ? side : side;
      setCrop({ x: (dW - sideW) / 2, y: (dH - sideH) / 2, w: sideW, h: sideH });
    };
    img.src = imageSrc;
  }, [imageSrc, aspectRatio]);

  // ── Draw canvas ───────────────────────────────────────────────────────────
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img    = imgRef.current;
    if (!canvas || !img || !canvasW || !canvasH) return;
    const ctx = canvas.getContext('2d')!;

    // Image
    ctx.clearRect(0, 0, canvasW, canvasH);
    ctx.drawImage(img, 0, 0, canvasW, canvasH);

    // Dim outside crop
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.clearRect(crop.x, crop.y, crop.w, crop.h);
    ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, crop.x, crop.y, crop.w, crop.h);

    // Border
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.strokeRect(crop.x, crop.y, crop.w, crop.h);

    // Rule-of-thirds grid
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.5;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(crop.x + (crop.w * i) / 3, crop.y);
      ctx.lineTo(crop.x + (crop.w * i) / 3, crop.y + crop.h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(crop.x, crop.y + (crop.h * i) / 3);
      ctx.lineTo(crop.x + crop.w, crop.y + (crop.h * i) / 3); ctx.stroke();
    }

    // Corner handles
    const H = 10;
    ctx.fillStyle = '#3b82f6';
    [[crop.x, crop.y], [crop.x + crop.w, crop.y],
     [crop.x, crop.y + crop.h], [crop.x + crop.w, crop.y + crop.h]].forEach(([hx, hy]) => {
      ctx.fillRect(hx - H / 2, hy - H / 2, H, H);
    });
  }, [canvasW, canvasH, crop]);

  useEffect(() => { draw(); }, [draw]);

  // ── Hit-test ───────────────────────────────────────────────────────────────
  const hitTest = (mx: number, my: number): DragMode => {
    const H = 14;
    const { x, y, w, h } = crop;
    if (Math.abs(mx - x) < H && Math.abs(my - y) < H) return 'nw';
    if (Math.abs(mx - (x+w)) < H && Math.abs(my - y) < H) return 'ne';
    if (Math.abs(mx - x) < H && Math.abs(my - (y+h)) < H) return 'sw';
    if (Math.abs(mx - (x+w)) < H && Math.abs(my - (y+h)) < H) return 'se';
    if (mx > x && mx < x+w && my > y && my < y+h) return 'move';
    return null;
  };

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const src = 'touches' in e ? e.touches[0] : e;
    return { mx: src.clientX - rect.left, my: src.clientY - rect.top };
  };

  // ── Clamp helper ──────────────────────────────────────────────────────────
  const clamp = (r: Rect): Rect => {
    let { x, y, w, h } = r;
    w = Math.max(MIN_SIZE, w); h = Math.max(MIN_SIZE, h);
    x = Math.max(0, Math.min(x, canvasW - w));
    y = Math.max(0, Math.min(y, canvasH - h));
    w = Math.min(w, canvasW - x); h = Math.min(h, canvasH - y);
    return { x, y, w, h };
  };

  // ── Pointer handlers ──────────────────────────────────────────────────────
  const onDown = (e: React.MouseEvent | React.TouchEvent) => {
    const { mx, my } = getPos(e);
    const mode = hitTest(mx, my);
    if (!mode) return;
    dragMode.current = mode;
    dragStart.current = { mx, my, rect: { ...crop } };
  };

  const onMove = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    if (!dragMode.current) {
      // Update cursor
      const { mx, my } = getPos(e);
      const hit = hitTest(mx, my);
      canvas.style.cursor = hit === 'move' ? 'move'
        : hit ? 'nwse-resize'
        : 'crosshair';
      return;
    }
    e.preventDefault();
    const { mx, my } = getPos(e);
    const dx = mx - dragStart.current.mx;
    const dy = my - dragStart.current.my;
    const r  = dragStart.current.rect;

    let next: Rect = { ...r };
    if (dragMode.current === 'move') {
      next = { ...r, x: r.x + dx, y: r.y + dy };
    } else if (dragMode.current === 'nw') {
      next = { x: r.x + dx, y: r.y + dy, w: r.w - dx, h: r.h - dy };
    } else if (dragMode.current === 'ne') {
      next = { x: r.x, y: r.y + dy, w: r.w + dx, h: r.h - dy };
    } else if (dragMode.current === 'sw') {
      next = { x: r.x + dx, y: r.y, w: r.w - dx, h: r.h + dy };
    } else if (dragMode.current === 'se') {
      next = { x: r.x, y: r.y, w: r.w + dx, h: r.h + dy };
    }
    setCrop(clamp(next));
  };

  const onUp = () => { dragMode.current = null; };

  // ── Apply crop → output canvas ─────────────────────────────────────────────
  const handleApply = () => {
    const img = imgRef.current;
    if (!img) return;
    const sc = scaleRef.current;
    const srcX = crop.x * sc, srcY = crop.y * sc;
    const srcW = crop.w * sc, srcH = crop.h * sc;
    const outW = Math.min(srcW, maxOutputPx);
    const outH = Math.min(srcH, maxOutputPx);
    const out = document.createElement('canvas');
    out.width  = outW; out.height = outH;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
    onCrop(out.toDataURL('image/png'));
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Drag the corners or edges to adjust the crop area, then click <strong>Apply Crop</strong>.
      </p>

      <div ref={containerRef} className="w-full flex justify-center bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden">
        {canvasW > 0 && (
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            style={{ touchAction: 'none', display: 'block', maxWidth: '100%' }}
            onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}
            onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={onUp}
          />
        )}
      </div>

      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApply}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-md transition-colors"
        >
          Apply Crop
        </button>
      </div>
    </div>
  );
}
