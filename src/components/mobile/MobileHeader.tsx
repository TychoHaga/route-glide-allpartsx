import React from 'react';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { cn } from '@/lib/utils';

interface MobileHeaderProps {
  title: string;
  showBackButton?: boolean;
  onBack?: () => void;
  rightElement?: React.ReactNode;
  className?: string;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  title,
  showBackButton = false,
  onBack,
  rightElement,
  className
}) => {
  const navigate = useNavigate();
  const { triggerHapticFeedback, isNativeApp } = useMobileFeatures();
  const hasFloatingMenuOffset = !showBackButton;

  const handleBackClick = async () => {
    await triggerHapticFeedback();
    if (onBack) {
      onBack();
    } else {
      navigate(-1);
    }
  };

  return (
    <header 
      className={cn(
        "sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border/60 shadow-sm",
        isNativeApp && "pt-safe-area-inset-top",
        className
      )}
    >
      <div className="flex h-14 items-center justify-between px-4">
        <div
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3",
            hasFloatingMenuOffset && "pl-14 md:pl-0"
          )}
        >
          {showBackButton && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBackClick}
              className="p-2 -ml-2 touch-manipulation active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          <h1 className="min-w-0 truncate text-lg font-semibold text-foreground">
            {title}
          </h1>
        </div>
        
        <div className="flex flex-shrink-0 items-center gap-2">
          {rightElement || (
            <Button
              variant="ghost"
              size="sm"
              className="p-2 touch-manipulation active:scale-95"
            >
              <MoreVertical className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};