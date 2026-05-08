import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { X, Undo, Trash2, Check, Type, ArrowRight, Circle, Pencil } from 'lucide-react';
import { Input } from '@/components/ui/input';

type AnnotationTool = 'arrow' | 'text' | 'marker' | 'draw';
type AnnotationColor = '#EF4444' | '#3B82F6' | '#10B981' | '#EAB308' | '#FFFFFF';

interface Point {
  x: number;
  y: number;
}

interface Annotation {
  type: AnnotationTool;
  color: AnnotationColor;
  lineWidth: number;
  points?: Point[];
  text?: string;
  position?: Point;
}

interface PhotoAnnotationProps {
  imageUrl: string;
  onSave: (annotatedImageBlob: Blob) => void;
  onCancel: () => void;
}

export const PhotoAnnotation: React.FC<PhotoAnnotationProps> = ({
  imageUrl,
  onSave,
  onCancel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [activeTool, setActiveTool] = useState<AnnotationTool>('arrow');
  const [activeColor, setActiveColor] = useState<AnnotationColor>('#EF4444');
  const [lineWidth, setLineWidth] = useState<number>(3);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [currentAnnotation, setCurrentAnnotation] = useState<Annotation | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [showTextInput, setShowTextInput] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [textPosition, setTextPosition] = useState<Point | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  // Load image
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setImage(img);
      if (canvasRef.current) {
        const canvas = canvasRef.current;
        canvas.width = img.width;
        canvas.height = img.height;
        redrawCanvas(img, []);
      }
    };
    img.src = imageUrl;
  }, [imageUrl]);

  const redrawCanvas = (img: HTMLImageElement, annots: Annotation[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear and draw image
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);

    // Draw all annotations
    annots.forEach((annotation) => {
      ctx.strokeStyle = annotation.color;
      ctx.fillStyle = annotation.color;
      ctx.lineWidth = annotation.lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (annotation.type === 'arrow' && annotation.points && annotation.points.length === 2) {
        drawArrow(ctx, annotation.points[0], annotation.points[1], annotation.lineWidth);
      } else if (annotation.type === 'marker' && annotation.position) {
        drawMarker(ctx, annotation.position, annotation.lineWidth);
      } else if (annotation.type === 'draw' && annotation.points && annotation.points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(annotation.points[0].x, annotation.points[0].y);
        annotation.points.forEach((point) => {
          ctx.lineTo(point.x, point.y);
        });
        ctx.stroke();
      } else if (annotation.type === 'text' && annotation.text && annotation.position) {
        ctx.font = `bold ${annotation.lineWidth * 8}px Arial`;
        ctx.fillText(annotation.text, annotation.position.x, annotation.position.y);
      }
    });
  };

  const drawArrow = (ctx: CanvasRenderingContext2D, from: Point, to: Point, width: number) => {
    const headLength = width * 5;
    const angle = Math.atan2(to.y - from.y, to.x - from.x);

    // Draw line
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    // Draw arrowhead
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(
      to.x - headLength * Math.cos(angle - Math.PI / 6),
      to.y - headLength * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(
      to.x - headLength * Math.cos(angle + Math.PI / 6),
      to.y - headLength * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  };

  const drawMarker = (ctx: CanvasRenderingContext2D, position: Point, width: number) => {
    ctx.beginPath();
    ctx.arc(position.x, position.y, width * 5, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(position.x, position.y, width * 2, 0, 2 * Math.PI);
    ctx.fill();
  };

  const getCanvasPoint = (e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX: number, clientY: number;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const point = getCanvasPoint(e);

    if (activeTool === 'text') {
      setTextPosition(point);
      setShowTextInput(true);
      return;
    }

    if (activeTool === 'marker') {
      const annotation: Annotation = {
        type: 'marker',
        color: activeColor,
        lineWidth,
        position: point,
      };
      setAnnotations((prev) => [...prev, annotation]);
      if (image) redrawCanvas(image, [...annotations, annotation]);
      return;
    }

    setIsDrawing(true);
    const annotation: Annotation = {
      type: activeTool,
      color: activeColor,
      lineWidth,
      points: [point],
    };
    setCurrentAnnotation(annotation);
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !currentAnnotation) return;
    e.preventDefault();

    const point = getCanvasPoint(e);

    if (activeTool === 'draw') {
      const updatedAnnotation = {
        ...currentAnnotation,
        points: [...(currentAnnotation.points || []), point],
      };
      setCurrentAnnotation(updatedAnnotation);
      if (image) redrawCanvas(image, [...annotations, updatedAnnotation]);
    } else if (activeTool === 'arrow') {
      const updatedAnnotation = {
        ...currentAnnotation,
        points: [currentAnnotation.points![0], point],
      };
      setCurrentAnnotation(updatedAnnotation);
      if (image) redrawCanvas(image, [...annotations, updatedAnnotation]);
    }
  };

  const handleEnd = () => {
    if (!isDrawing || !currentAnnotation) return;

    setAnnotations((prev) => [...prev, currentAnnotation]);
    setCurrentAnnotation(null);
    setIsDrawing(false);
  };

  const handleTextSubmit = () => {
    if (!textInput.trim() || !textPosition) return;

    const annotation: Annotation = {
      type: 'text',
      color: activeColor,
      lineWidth,
      text: textInput,
      position: textPosition,
    };

    setAnnotations((prev) => [...prev, annotation]);
    if (image) redrawCanvas(image, [...annotations, annotation]);
    
    setTextInput('');
    setTextPosition(null);
    setShowTextInput(false);
  };

  const handleUndo = () => {
    if (annotations.length === 0) return;
    const newAnnotations = annotations.slice(0, -1);
    setAnnotations(newAnnotations);
    if (image) redrawCanvas(image, newAnnotations);
  };

  const handleClear = () => {
    setAnnotations([]);
    if (image) redrawCanvas(image, []);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.toBlob((blob) => {
      if (blob) {
        onSave(blob);
      } else {
        console.error('Could not save annotated photo');
      }
    }, 'image/jpeg', 0.95);
  };

  const colors: AnnotationColor[] = ['#EF4444', '#3B82F6', '#10B981', '#EAB308', '#FFFFFF'];
  const lineWidths = [2, 3, 5];

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Foto Annoteren</span>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            <X className="h-4 w-4" />
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Canvas */}
        <div className="relative border rounded-lg overflow-hidden bg-gray-900">
          <canvas
            ref={canvasRef}
            onMouseDown={handleStart}
            onMouseMove={handleMove}
            onMouseUp={handleEnd}
            onMouseLeave={handleEnd}
            onTouchStart={handleStart}
            onTouchMove={handleMove}
            onTouchEnd={handleEnd}
            className="w-full h-auto touch-none"
            style={{ maxHeight: '60vh' }}
          />
        </div>

        {/* Text Input Modal */}
        {showTextInput && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-sm">
              <CardHeader>
                <CardTitle>Tekst toevoegen</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Typ je tekst..."
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button onClick={handleTextSubmit} className="flex-1">
                    Toevoegen
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowTextInput(false);
                      setTextInput('');
                      setTextPosition(null);
                    }}
                  >
                    Annuleren
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tools */}
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={activeTool === 'arrow' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTool('arrow')}
            className="flex-1 min-w-[80px]"
          >
            <ArrowRight className="w-4 h-4 mr-1" />
            Pijl
          </Button>
          <Button
            variant={activeTool === 'text' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTool('text')}
            className="flex-1 min-w-[80px]"
          >
            <Type className="w-4 h-4 mr-1" />
            Tekst
          </Button>
          <Button
            variant={activeTool === 'marker' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTool('marker')}
            className="flex-1 min-w-[80px]"
          >
            <Circle className="w-4 h-4 mr-1" />
            Marker
          </Button>
          <Button
            variant={activeTool === 'draw' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTool('draw')}
            className="flex-1 min-w-[80px]"
          >
            <Pencil className="w-4 h-4 mr-1" />
            Tekenen
          </Button>
        </div>

        {/* Colors */}
        <div className="flex gap-2">
          <span className="text-sm font-medium self-center">Kleur:</span>
          {colors.map((color) => (
            <button
              key={color}
              onClick={() => setActiveColor(color)}
              className={`w-8 h-8 rounded-full border-2 transition-all ${
                activeColor === color ? 'border-primary scale-110' : 'border-gray-300'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>

        {/* Line Width */}
        <div className="flex gap-2 items-center">
          <span className="text-sm font-medium">Dikte:</span>
          {lineWidths.map((width) => (
            <Button
              key={width}
              variant={lineWidth === width ? 'default' : 'outline'}
              size="sm"
              onClick={() => setLineWidth(width)}
            >
              {width === 2 ? 'Dun' : width === 3 ? 'Medium' : 'Dik'}
            </Button>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleUndo} disabled={annotations.length === 0}>
            <Undo className="w-4 h-4 mr-1" />
            Ongedaan
          </Button>
          <Button variant="outline" size="sm" onClick={handleClear} disabled={annotations.length === 0}>
            <Trash2 className="w-4 h-4 mr-1" />
            Wissen
          </Button>
          <Button onClick={handleSave} className="flex-1">
            <Check className="w-4 h-4 mr-1" />
            Opslaan
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
