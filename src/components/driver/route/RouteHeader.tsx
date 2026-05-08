import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Edit3, Plus, CloudOff, RefreshCw } from 'lucide-react';

interface RouteHeaderProps {
  route: any;
  sortedTasksCount: number;
  completedTasksCount: number;
  editingNote: boolean;
  onEditNote: () => void;
  onSetTemporaryNote: (note: string) => void;
  offlinePendingCount?: number;
  offlineSyncing?: boolean;
  isOnline?: boolean;
  onSyncNow?: () => void;
}

const RouteHeader: React.FC<RouteHeaderProps> = ({ route, sortedTasksCount, completedTasksCount, editingNote, onEditNote, onSetTemporaryNote, offlinePendingCount = 0, offlineSyncing = false, isOnline = true, onSyncNow }) => {
  return (
    <div className="bg-card border-b px-4 py-3">
      <div className="space-y-2">
        {route.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{route.description}</p>
        )}
        
        {route.temporary_note && !editingNote && (
          <div className="bg-amber-50 border border-amber-200 rounded-md p-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <p className="text-xs font-medium text-amber-800">Tijdelijke notitie:</p>
                <p className="text-sm text-amber-700">{route.temporary_note}</p>
              </div>
              <Button
                onClick={() => {
                  onSetTemporaryNote(route.temporary_note || '');
                  onEditNote();
                }}
                variant="ghost"
                size="sm"
                className="p-1 h-6 w-6"
              >
                <Edit3 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        )}
        
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="bg-green-50 text-green-700 text-xs">
            {sortedTasksCount} openstaand
          </Badge>
          <Badge variant="outline" className="bg-muted text-muted-foreground text-xs">
            {completedTasksCount} voltooid
          </Badge>

          {/* Offline sync indicator */}
          {(!isOnline || offlinePendingCount > 0) && (
            <div className="flex items-center gap-1">
              {!isOnline && (
                <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 text-xs">
                  <CloudOff className="w-3 h-3 mr-1" />
                  Offline
                </Badge>
              )}
              {offlinePendingCount > 0 && (
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs">
                  {offlinePendingCount} wachtend
                </Badge>
              )}
              {isOnline && offlinePendingCount > 0 && onSyncNow && (
                <Button onClick={onSyncNow} variant="ghost" size="sm" className="h-6 w-6 p-0" disabled={offlineSyncing}>
                  <RefreshCw className={`w-3 h-3 ${offlineSyncing ? 'animate-spin' : ''}`} />
                </Button>
              )}
            </div>
          )}
          
          {!route.temporary_note && !editingNote && (
            <Button
              onClick={onEditNote}
              variant="ghost"
              size="sm"
              className="text-xs px-2 py-1 h-6"
            >
              <Plus className="w-3 h-3 mr-1" />
              Notitie
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default RouteHeader;
