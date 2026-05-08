import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Eraser, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SignatureCanvasProps {
  onSave: (blob: Blob) => void;
  required?: boolean;
  showError?: boolean;
  compact?: boolean;
}

const SignatureCanvas: React.FC<SignatureCanvasProps> = ({ onSave, required = false, showError = false, compact = false }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size to match display size
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'hsl(var(--foreground))';
  }, []);

  const getPos = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  }, []);

  const startDraw = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
  }, [getPos]);

  const draw = useCallback((e: React.TouchEvent | React.MouseEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setHasSignature(true);
  }, [isDrawing, getPos]);

  const stopDraw = useCallback(() => {
    setIsDrawing(false);
  }, []);

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasSignature) return;
    canvas.toBlob((blob) => {
      if (blob) onSave(blob);
    }, 'image/png');
  };

  return (
    <div className={compact ? "space-y-1" : "space-y-2"}>
      <div className="flex items-center justify-between">
        <label className={cn("font-medium", compact ? "text-xs" : "text-sm")}>
          Handtekening {required ? (
            <Badge variant="destructive" className="ml-1 text-[10px] px-1 py-0">Verplicht</Badge>
          ) : '(optioneel)'}
        </label>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={clear}>
            <Eraser className="w-3 h-3 mr-1" /> Wissen
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={save}
            disabled={!hasSignature}
            className="h-6 px-2 text-xs bg-green-600 hover:bg-green-700"
          >
            <Check className="w-3 h-3 mr-1" /> Opslaan
          </Button>
        </div>
      </div>
      <div className={cn(
        "border rounded-md bg-background overflow-hidden",
        showError && !hasSignature && "border-destructive"
      )}>
        <canvas
          ref={canvasRef}
          className={cn("w-full touch-none cursor-crosshair", compact ? "h-20" : "h-32")}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={stopDraw}
          onMouseLeave={stopDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={stopDraw}
        />
      </div>
      {showError && !hasSignature && (
        <div className="flex items-center gap-1.5 text-destructive text-xs">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Een handtekening is verplicht</span>
        </div>
      )}
    </div>
  );
};

export default SignatureCanvas;
