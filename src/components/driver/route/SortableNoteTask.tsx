import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Package, GripVertical, ChevronDown } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export interface SortableNoteTaskProps {
  task: any;
  index: number;
  onComplete: (task: any) => void;
  isEditMode: boolean;
  onLongPress: () => void;
  isExpanded: boolean;
  onToggleExpand: (taskId: string) => void;
}

const SortableNoteTaskInner: React.FC<SortableNoteTaskProps> = ({ task, index, onComplete, isEditMode, isExpanded, onToggleExpand }) => {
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
      className={`border-l-4 border-l-amber-500 transition-colors ${isDragging ? 'z-50 shadow-xl scale-105' : ''} ${isEditMode ? 'animate-shake' : ''} ${isExpanded ? 'bg-amber-50' : ''}`}
    >
      <CardContent className="p-2">
        <div className="flex items-center gap-2">
          <div 
            {...attributes} 
            {...listeners}
            className="cursor-grab active:cursor-grabbing min-h-11 min-w-11 flex items-center justify-center bg-amber-100/60 hover:bg-amber-100 active:bg-amber-200 rounded-md flex-shrink-0"
            style={{ touchAction: 'none' }}
            aria-label="Versleep om volgorde te wijzigen"
          >
            <GripVertical className="w-5 h-5 text-amber-600" />
          </div>
          
          <Badge variant="outline" className="w-7 h-7 flex items-center justify-center text-xs bg-amber-100 text-amber-800 border-amber-300 flex-shrink-0">
            {index + 1}
          </Badge>
          
          <button
            onClick={() => !isEditMode && onComplete(task)}
            className="flex-1 flex items-start gap-2 py-2 px-2 hover:bg-accent/50 rounded transition-colors text-left min-w-0"
            disabled={isEditMode}
          >
            <Package className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
            <span className="font-medium text-sm text-amber-900 flex-1 break-words leading-tight">Route Notitie</span>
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
            <p className="text-sm text-amber-800 whitespace-pre-wrap bg-amber-50 p-2 rounded">{task.note_text}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const SortableNoteTask = React.memo(SortableNoteTaskInner);
export default SortableNoteTask;
