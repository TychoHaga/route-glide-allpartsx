import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, GripVertical, ChevronDown, RotateCcw } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export interface SortableReturnTaskProps {
  task: any;
  customer: any;
  index: number;
  onComplete: (task: any) => void;
  openInMaps: (address: string) => void;
  isEditMode: boolean;
  onLongPress: () => void;
  isExpanded: boolean;
  onToggleExpand: (taskId: string) => void;
}

const SortableReturnTaskInner: React.FC<SortableReturnTaskProps> = ({ task, customer, index, onComplete, openInMaps, isEditMode, isExpanded, onToggleExpand }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
    zIndex: isDragging ? 999 : 'auto',
  };

  const returnData = task.returnData;

  return (
    <Card 
      ref={setNodeRef} 
      style={style} 
      className={`border-l-4 border-l-orange-500 transition-colors ${isDragging ? 'z-50 shadow-xl scale-105' : ''} ${isEditMode ? 'animate-shake' : ''} ${isExpanded ? 'bg-orange-50' : ''}`}
    >
      <CardContent className="p-2">
        <div className="flex items-center gap-2">
          <div 
            {...attributes} 
            {...listeners}
            className="cursor-grab active:cursor-grabbing min-h-11 min-w-11 flex items-center justify-center bg-orange-100/60 hover:bg-orange-100 active:bg-orange-200 rounded-md flex-shrink-0"
            style={{ touchAction: 'none' }}
            aria-label="Versleep om volgorde te wijzigen"
          >
            <GripVertical className="w-5 h-5 text-orange-600" />
          </div>
          
          <Badge variant="outline" className="w-7 h-7 flex items-center justify-center text-xs bg-orange-50 text-orange-700 border-orange-200 flex-shrink-0">
            {index + 1}
          </Badge>
          
          <button
            onClick={() => !isEditMode && onComplete(task)}
            className="flex-1 flex items-start gap-2 py-2 px-2 hover:bg-accent/50 rounded transition-colors text-left min-w-0"
            disabled={isEditMode}
          >
            <RotateCcw className="w-4 h-4 text-orange-700 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm break-words leading-tight">{customer?.name || 'Onbekend'}</span>
                <Badge className="bg-orange-100 text-orange-800 border-orange-300 text-xs px-1.5 py-0">RETOUR</Badge>
              </div>
            </div>
          </button>
          
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 flex-shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(task.id);
            }}
          >
            <ChevronDown 
              className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
            />
          </Button>
        </div>
        
        {isExpanded && (
          <div className="pl-9 pr-2 pt-2 pb-1 space-y-2 animate-in slide-in-from-top-2 duration-200">
            {customer && (
              <button
                onClick={() => openInMaps(customer.address)}
                className="text-blue-600 hover:text-blue-800 text-xs underline flex items-center gap-1"
              >
                <MapPin className="w-3 h-3" />
                {customer.address}
              </button>
            )}
            
            <div className="space-y-1">
              <p className="text-xs font-medium text-orange-800">
                Product: {returnData.product_code} x{returnData.quantity}
              </p>
              <p className="text-xs text-muted-foreground italic">
                Reden: {returnData.reason}
              </p>
              {returnData.notes && (
                <p className="text-xs text-muted-foreground">
                  Notitie: {returnData.notes}
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const SortableReturnTask = React.memo(SortableReturnTaskInner);
export default SortableReturnTask;
