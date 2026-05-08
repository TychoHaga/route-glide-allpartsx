import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FABProps {
  onClick: () => void;
  icon: React.ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
}

export const FAB: React.FC<FABProps> = ({
  onClick,
  icon,
  className,
  variant = 'primary',
  size = 'md'
}) => {
  const sizeClasses = {
    sm: 'h-12 w-12',
    md: 'h-14 w-14',
    lg: 'h-16 w-16'
  };

  const variantClasses = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/90 shadow-md'
  };

  return (
    <Button
      onClick={onClick}
      className={cn(
        'fixed bottom-20 right-4 rounded-full z-40 touch-manipulation active:scale-95 transition-all duration-200',
        sizeClasses[size],
        variantClasses[variant],
        'shadow-xl hover:shadow-2xl',
        className
      )}
      size="icon"
    >
      {icon}
    </Button>
  );
};