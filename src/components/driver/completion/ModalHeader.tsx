import React from 'react';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

interface ModalHeaderProps {
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  onClose: () => void;
  actions?: React.ReactNode;
}

const ModalHeader: React.FC<ModalHeaderProps> = ({ title, subtitle, icon, onClose, actions }) => {
  return (
    <div className="flex items-center justify-between border-b px-3 shrink-0 h-12 md:p-4 md:h-auto">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {icon}
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold leading-tight truncate">{title}</h2>
          <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>
        </div>
        {actions}
      </div>
      <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={onClose}>
        <X className="w-4 h-4" />
      </Button>
    </div>
  );
};

export default ModalHeader;
