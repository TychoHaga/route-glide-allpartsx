import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, AlertCircle, Camera } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PhotoSectionProps {
  photos: File[];
  photoPreviews: string[];
  maxPhotos: number;
  required: boolean;
  showError: boolean;
  onAdd: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (index: number) => void;
}

const PhotoSection: React.FC<PhotoSectionProps> = ({
  photos, photoPreviews, maxPhotos, required, showError, onAdd, onRemove,
}) => (
  <div>
    <label className="block text-xs font-medium mb-1">
      Foto's {required ? (
        <Badge variant="destructive" className="ml-1 text-[10px] px-1 py-0 leading-tight">Verplicht</Badge>
      ) : '(optioneel)'}
      <span className="text-muted-foreground font-normal ml-1">({photos.length}/{maxPhotos})</span>
    </label>

    <div className="flex gap-1.5 flex-wrap items-center">
      {photoPreviews.map((preview, index) => (
        <div key={index} className="relative">
          <img src={preview} alt={`Foto ${index + 1}`} className="w-14 h-14 object-cover rounded border" />
          <Button
            size="sm"
            variant="destructive"
            className="absolute -top-1 -right-1 h-4 w-4 p-0 rounded-full"
            onClick={() => onRemove(index)}
          >
            <X className="w-2.5 h-2.5" />
          </Button>
        </div>
      ))}

      {photos.length < maxPhotos && (
        <div className="relative w-14 h-14">
          <input
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={onAdd}
            onClick={(event) => {
              event.currentTarget.value = '';
            }}
            aria-label="Foto's toevoegen"
            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          />
          <div
            className={cn(
              'flex h-full w-full flex-col items-center justify-center border border-dashed rounded-md transition-colors',
              'bg-background text-muted-foreground hover:bg-muted/50',
              showError && 'border-destructive'
            )}
          >
            <Camera className="w-4 h-4" />
            <span className="text-[9px] mt-0.5">Foto</span>
          </div>
        </div>
      )}
    </div>

    {showError && (
      <div className="flex items-center gap-1 text-destructive text-xs mt-1">
        <AlertCircle className="w-3 h-3" />
        <span>Minimaal één foto verplicht</span>
      </div>
    )}
  </div>
);

export default PhotoSection;
