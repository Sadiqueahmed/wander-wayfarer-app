/**
 * ImageLightbox — Fullscreen gallery modal for destination images.
 * Click an image to open, use arrows/keyboard to navigate, click outside to close.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

export interface LightboxImage {
  src: string;
  alt: string;
  caption?: string;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  initialIndex?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ImageLightbox = ({ images, initialIndex = 0, open, onOpenChange }: ImageLightboxProps) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartScale = useRef(1);
  const panStart = useRef<{ x: number; y: number } | null>(null);
  const panStartTranslate = useRef({ x: 0, y: 0 });
  const isZoomed = scale > 1.05;

  const resetZoom = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (open) {
      setCurrentIndex(initialIndex);
      resetZoom();
    }
  }, [open, initialIndex, resetZoom]);

  // Reset zoom on image change
  useEffect(() => {
    resetZoom();
  }, [currentIndex, resetZoom]);

  const goNext = useCallback(() => {
    setCurrentIndex((i) => (i + 1) % images.length);
  }, [images.length]);

  const goPrev = useCallback(() => {
    setCurrentIndex((i) => (i - 1 + images.length) % images.length);
  }, [images.length]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, goNext, goPrev, onOpenChange]);

  // Touch: swipe + pinch-to-zoom + pan
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const SWIPE_THRESHOLD = 50;

  const getDistance = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      // Pinch start
      pinchStartDist.current = getDistance(e.touches[0], e.touches[1]);
      pinchStartScale.current = scale;
      panStart.current = null;
      touchStartX.current = null;
    } else if (e.touches.length === 1) {
      if (isZoomed) {
        // Pan start
        panStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        panStartTranslate.current = { ...translate };
        touchStartX.current = null;
      } else {
        // Swipe start
        touchStartX.current = e.touches[0].clientX;
        touchStartY.current = e.touches[0].clientY;
        panStart.current = null;
      }
    }
  }, [scale, isZoomed, translate]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDist.current !== null) {
      // Pinch move
      const dist = getDistance(e.touches[0], e.touches[1]);
      const newScale = Math.min(5, Math.max(1, pinchStartScale.current * (dist / pinchStartDist.current)));
      setScale(newScale);
      if (newScale <= 1.05) setTranslate({ x: 0, y: 0 });
      e.preventDefault();
    } else if (e.touches.length === 1 && panStart.current && isZoomed) {
      // Pan move
      const dx = e.touches[0].clientX - panStart.current.x;
      const dy = e.touches[0].clientY - panStart.current.y;
      setTranslate({
        x: panStartTranslate.current.x + dx,
        y: panStartTranslate.current.y + dy,
      });
      e.preventDefault();
    }
  }, [isZoomed]);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    // End pinch
    if (pinchStartDist.current !== null && e.touches.length < 2) {
      pinchStartDist.current = null;
      if (scale <= 1.05) resetZoom();
      return;
    }
    // End pan (when zoomed)
    if (panStart.current) {
      panStart.current = null;
      return;
    }
    // Swipe detection (only when not zoomed)
    if (touchStartX.current !== null && touchStartY.current !== null && !isZoomed) {
      const dx = e.changedTouches[0].clientX - touchStartX.current;
      const dy = e.changedTouches[0].clientY - touchStartY.current;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
        if (dx < 0) goNext();
        else goPrev();
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  }, [goNext, goPrev, isZoomed, scale, resetZoom]);

  if (!images.length) return null;
  const current = images[currentIndex];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent appSheet={false} className="max-w-[95vw] max-h-[95vh] p-0 border-none bg-espresso/95 overflow-hidden [&>button]:hidden">
        {/* Close button */}
        <Button
          size="icon"
          variant="ghost"
          className="absolute top-3 right-3 z-50 text-white/80 hover:text-white hover:bg-white/10 h-9 w-9"
          onClick={() => onOpenChange(false)}
        >
          <X className="h-5 w-5" />
        </Button>

        {/* Counter */}
        {images.length > 1 && (
          <div className="absolute top-3 left-3 z-50 text-white/70 text-sm font-medium bg-espresso/40 px-2.5 py-1 rounded-full">
            {currentIndex + 1} / {images.length}
          </div>
        )}

        {/* Zoom controls */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 bg-espresso/40 rounded-full px-1 py-0.5">
          <Button
            size="icon"
            variant="ghost"
            className="text-white/80 hover:text-white hover:bg-white/10 h-7 w-7"
            onClick={() => setScale((s) => Math.max(1, s - 0.5))}
            disabled={scale <= 1}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="text-white/70 text-xs font-medium min-w-[3ch] text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button
            size="icon"
            variant="ghost"
            className="text-white/80 hover:text-white hover:bg-white/10 h-7 w-7"
            onClick={() => setScale((s) => Math.min(5, s + 0.5))}
            disabled={scale >= 5}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          {isZoomed && (
            <Button
              size="icon"
              variant="ghost"
              className="text-white/80 hover:text-white hover:bg-white/10 h-7 w-7"
              onClick={resetZoom}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {/* Image */}
        <div
          className="flex items-center justify-center w-full h-[85vh] relative overflow-hidden touch-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onDoubleClick={() => isZoomed ? resetZoom() : setScale(2.5)}
        >
          <img
            src={current.src}
            alt={current.alt}
            className="max-w-full max-h-full object-contain select-none pointer-events-none transition-transform duration-100"
            draggable={false}
            style={{
              transform: `scale(${scale}) translate(${translate.x / scale}px, ${translate.y / scale}px)`,
            }}
          />
        </div>

        {/* Caption */}
        {current.caption && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-espresso/80 to-transparent px-6 py-4">
            <p className="text-white text-sm text-center">{current.caption}</p>
          </div>
        )}

        {/* Navigation arrows */}
        {images.length > 1 && (
          <>
            <Button
              size="icon"
              variant="ghost"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-50 text-white/80 hover:text-white hover:bg-white/10 h-10 w-10"
              onClick={goPrev}
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="absolute right-2 top-1/2 -translate-y-1/2 z-50 text-white/80 hover:text-white hover:bg-white/10 h-10 w-10"
              onClick={goNext}
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

/** Helper hook for using lightbox with a list of images */
export const useLightbox = () => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  return { lightboxOpen, setLightboxOpen, lightboxIndex, openLightbox };
};

export default ImageLightbox;
