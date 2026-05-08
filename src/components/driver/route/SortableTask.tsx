import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, GripVertical, ChevronDown, Star, CloudOff } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export interface SortableTaskProps {
  task: any;
  customer: any;
  index: number;
  onComplete: (task: any) => void;
  openInMaps: (address: string) => void;
  isEditMode: boolean;
  onLongPress: () => void;
  isExpanded: boolean;
  onToggleExpand: (taskId: string) => void;
  estimatedArrival?: string | null;
}

const SortableTaskInner: React.FC<SortableTaskProps> = ({ task, customer, index, onComplete, openInMaps, isEditMode, isExpanded, onToggleExpand, estimatedArrival }) => {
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

  return (
    <Card 
      ref={setNodeRef} 
      style={style} 
      className={`border-l-4 border-l-green-500 transition-colors ${isDragging ? 'z-50 shadow-xl scale-105' : ''} ${isEditMode ? 'animate-shake' : ''} ${isExpanded ? 'bg-accent' : ''}`}
    >
      <CardContent className="p-2">
        <div className="flex items-center gap-2">
          <div 
            {...attributes} 
            {...listeners}
            className="cursor-grab active:cursor-grabbing min-h-11 min-w-11 flex items-center justify-center bg-muted/40 hover:bg-muted active:bg-muted/80 rounded-md flex-shrink-0"
            style={{ touchAction: 'none' }}
            aria-label="Versleep om volgorde te wijzigen"
          >
            <GripVertical className="w-5 h-5 text-muted-foreground" />
          </div>
          
          <Badge variant="outline" className="w-7 h-7 flex items-center justify-center text-xs bg-green-50 text-green-700 border-green-200 flex-shrink-0">
            {index + 1}
          </Badge>
          
          <button
            onClick={() => !isEditMode && onComplete(task)}
            className="flex-1 flex items-start gap-2 py-2 px-2 hover:bg-accent/50 rounded transition-colors text-left min-w-0"
            disabled={isEditMode}
          >
            <span className="font-medium text-sm flex-1 break-words leading-tight min-w-0">{customer.name}</span>
            {task._offlinePending && (
              <CloudOff className="w-3 h-3 text-yellow-500 flex-shrink-0 mt-0.5" />
            )}
            {estimatedArrival && (
              <Badge variant="secondary" className="text-xs flex-shrink-0 font-mono">
                {new Date(estimatedArrival).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}
              </Badge>
            )}
            {customer.importance_score > 70 && (
              <Star className="w-3 h-3 text-amber-500 fill-amber-500 flex-shrink-0 mt-0.5" />
            )}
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
            <button
              onClick={() => openInMaps(customer.address)}
              className="text-blue-600 hover:text-blue-800 text-xs underline flex items-center gap-1"
            >
              <MapPin className="w-3 h-3" />
              {customer.address}
            </button>
            
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs text-muted-foreground">Klant #{customer.customer_number}</p>
              {customer.importance_score > 50 && (
                <Badge variant="secondary" className="text-xs">
                  Score: {customer.importance_score}
                </Badge>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const SortableTask = React.memo(SortableTaskInner);
export default SortableTask;
