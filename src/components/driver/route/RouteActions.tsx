import React from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { MapPin, Plus } from 'lucide-react';
import CompanyCallButton from '../../CompanyCallButton';

interface RouteActionsProps {
  isEditMode: boolean;
  showCompleted: boolean;
  completedTasksCount: number;
  sortedTasksCount: number;
  onShowAddToRoute: () => void;
  onOpenRouteInMaps: () => void;
  onToggleShowCompleted: (value: boolean) => void;
}

const RouteActions: React.FC<RouteActionsProps> = ({
  isEditMode,
  showCompleted,
  completedTasksCount,
  sortedTasksCount,
  onShowAddToRoute,
  onOpenRouteInMaps,
  onToggleShowCompleted,
}) => {
  if (isEditMode) return null;

  return (
    <div className="px-4 py-3 bg-card border-b space-y-2">
      <CompanyCallButton className="w-full" size="lg" />
      
      <div className="flex gap-2">
        <Button
          onClick={onShowAddToRoute}
          variant="outline"
          size="sm"
          className="flex-1 bg-green-50 hover:bg-green-100 text-green-700 border-green-200 h-11 touch-target active:scale-95"
        >
          <Plus className="w-4 h-4 mr-1" />
          <span className="text-sm">Toevoegen</span>
        </Button>
        
        {sortedTasksCount > 0 && (
          <Button 
            onClick={onOpenRouteInMaps}
            variant="outline" 
            size="sm"
            className="flex-1 h-11 touch-target active:scale-95"
          >
            <MapPin className="w-4 h-4 mr-1" />
            <span className="text-sm">Route in Maps</span>
          </Button>
        )}
      </div>
    
      {(showCompleted || completedTasksCount > 0) && (
        <div className="flex items-center justify-between">
          <label htmlFor="show-completed" className="text-sm text-muted-foreground">
            Voltooide taken tonen
          </label>
          <Switch
            id="show-completed"
            checked={showCompleted}
            onCheckedChange={onToggleShowCompleted}
          />
        </div>
      )}
    </div>
  );
};

export default RouteActions;
