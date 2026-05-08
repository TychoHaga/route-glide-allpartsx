import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Ban, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import ModalShell from './ModalShell';
import ModalHeader from './ModalHeader';
import ModalFooter from './ModalFooter';

const DEFAULT_REASONS = [
  { label: 'Niet thuis' },
  { label: 'Adres niet gevonden' },
  { label: 'Geweigerd' },
  { label: 'Gesloten' },
];

interface FailureFlowProps {
  customerName: string;
  onSubmit: (reason: string, notes?: string) => void;
  onBack: () => void;
  reasons?: { label: string }[];
}

const FailureFlow: React.FC<FailureFlowProps> = ({ customerName, onSubmit, onBack, reasons }) => {
  const list = (reasons && reasons.length > 0 ? reasons : DEFAULT_REASONS);
  const OTHER = '__other__';
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = () => {
    if (!reason) return;
    const label = reason === OTHER ? `Anders: ${notes}` : reason;
    onSubmit(label, notes || undefined);
  };

  return (
    <ModalShell>
      <ModalHeader
        title="Kan niet leveren"
        subtitle={customerName}
        icon={<Ban className="w-4 h-4 text-destructive shrink-0" />}
        onClose={onBack}
      />

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 md:space-y-4">
        <div>
          <label className="block text-xs font-medium mb-2">Reden</label>
          <div className="space-y-2">
            {[...list, { label: 'Anders', value: OTHER }].map((r: any) => {
              const value = r.value ?? r.label;
              const selected = reason === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setReason(value)}
                  className={cn(
                    "w-full h-12 px-4 rounded-md border text-sm font-medium text-left flex items-center justify-between transition-colors",
                    selected
                      ? "border-destructive bg-destructive/10 text-destructive"
                      : "border-input bg-background hover:bg-accent"
                  )}
                >
                  <span>{r.label}</span>
                  {selected && <Check className="w-4 h-4" />}
                </button>
              );
            })}
          </div>
        </div>
        {reason === OTHER && (
          <div>
            <label className="block text-xs font-medium mb-1.5">Toelichting</label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Beschrijf de reden..."
              rows={2}
              className="text-sm"
            />
          </div>
        )}
      </div>

      <ModalFooter>
        <div className="flex gap-2">
          <Button
            onClick={handleSubmit}
            disabled={!reason || (reason === OTHER && !notes.trim())}
            variant="destructive"
            className="flex-1 h-11 text-sm"
          >
            Bevestigen
          </Button>
          <Button variant="outline" className="h-11 text-sm" onClick={onBack}>
            Terug
          </Button>
        </div>
      </ModalFooter>
    </ModalShell>
  );
};

export default FailureFlow;
