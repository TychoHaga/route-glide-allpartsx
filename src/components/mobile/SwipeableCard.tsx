import React, { useState, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { cn } from '@/lib/utils';

interface SwipeableCardProps {
  children: React.ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  leftAction?: {
    icon: React.ReactNode;
    label: string;
    color: string;
  };
  rightAction?: {
    icon: React.ReactNode;
    label: string;
    color: string;
  };
  className?: string;
}

export const SwipeableCard: React.FC<SwipeableCardProps> = ({
  children,
  onSwipeLeft,
  onSwipeRight,
  leftAction,
  rightAction,
  className
}) => {
  const [translateX, setTranslateX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);
  const currentXRef = useRef(0);
  const { triggerHapticFeedback } = useMobileFeatures();

  const SWIPE_THRESHOLD = 100;
  const MAX_TRANSLATE = 120;

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true);
    startXRef.current = e.touches[0].clientX;
    currentXRef.current = translateX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;

    const currentX = e.touches[0].clientX;
    const deltaX = currentX - startXRef.current;
    const newTranslateX = currentXRef.current + deltaX;

    // Limit the translation
    const clampedTranslateX = Math.max(-MAX_TRANSLATE, Math.min(MAX_TRANSLATE, newTranslateX));
    setTranslateX(clampedTranslateX);
  };

  const handleTouchEnd = async () => {
    setIsDragging(false);

    if (Math.abs(translateX) > SWIPE_THRESHOLD) {
      await triggerHapticFeedback();
      
      if (translateX > 0 && onSwipeRight) {
        onSwipeRight();
      } else if (translateX < 0 && onSwipeLeft) {
        onSwipeLeft();
      }
    }

    // Reset position
    setTranslateX(0);
  };

  return (
    <div className="relative overflow-hidden">
      {/* Background actions */}
      {rightAction && (
        <div 
          className={cn(
            "absolute left-0 top-0 bottom-0 flex items-center justify-start pl-6 w-32 z-0",
            rightAction.color
          )}
          style={{
            opacity: Math.min(1, Math.abs(translateX) / SWIPE_THRESHOLD),
          }}
        >
          <div className="flex flex-col items-center">
            {rightAction.icon}
            <span className="text-xs font-medium text-white mt-1">
              {rightAction.label}
            </span>
          </div>
        </div>
      )}

      {leftAction && (
        <div 
          className={cn(
            "absolute right-0 top-0 bottom-0 flex items-center justify-end pr-6 w-32 z-0",
            leftAction.color
          )}
          style={{
            opacity: Math.min(1, Math.abs(translateX) / SWIPE_THRESHOLD),
          }}
        >
          <div className="flex flex-col items-center">
            {leftAction.icon}
            <span className="text-xs font-medium text-white mt-1">
              {leftAction.label}
            </span>
          </div>
        </div>
      )}

      {/* Main card */}
      <Card
        className={cn(
          "relative z-10 transition-transform duration-200 touch-manipulation",
          isDragging && "transition-none",
          className
        )}
        style={{
          transform: `translateX(${translateX}px)`,
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <CardContent className="p-4">
          {children}
        </CardContent>
      </Card>
    </div>
  );
};