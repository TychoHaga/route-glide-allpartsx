import React, { useState, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { cn } from '@/lib/utils';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
  className?: string;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  children,
  className
}) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const startYRef = useRef(0);
  const { triggerHapticFeedback } = useMobileFeatures();

  const PULL_THRESHOLD = 80;
  const MAX_PULL_DISTANCE = 120;

  const handleTouchStart = (e: React.TouchEvent) => {
    const scrollTop = (e.currentTarget as HTMLElement).scrollTop;
    if (scrollTop === 0) {
      startYRef.current = e.touches[0].clientY;
      setIsPulling(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isPulling || isRefreshing) return;

    const currentY = e.touches[0].clientY;
    const deltaY = currentY - startYRef.current;

    if (deltaY > 0) {
      e.preventDefault();
      const distance = Math.min(deltaY * 0.5, MAX_PULL_DISTANCE);
      setPullDistance(distance);
    }
  };

  const handleTouchEnd = async () => {
    if (!isPulling) return;
    
    setIsPulling(false);

    if (pullDistance > PULL_THRESHOLD && !isRefreshing) {
      setIsRefreshing(true);
      await triggerHapticFeedback();
      
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    }
    
    setPullDistance(0);
  };

  const showRefreshIndicator = pullDistance > 0 || isRefreshing;

  return (
    <div
      className={cn("relative overflow-hidden", className)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull to refresh indicator */}
      <div
        className={cn(
          "absolute top-0 left-0 right-0 flex items-center justify-center bg-primary/5 transition-all duration-200 z-10",
          showRefreshIndicator ? "opacity-100" : "opacity-0"
        )}
        style={{
          height: pullDistance || (isRefreshing ? 60 : 0),
        }}
      >
        <div className="flex flex-col items-center">
          <RefreshCw 
            className={cn(
              "h-5 w-5 text-primary",
              (isRefreshing || pullDistance > PULL_THRESHOLD) && "animate-spin"
            )} 
          />
          <span className="text-xs text-primary mt-1">
            {isRefreshing 
              ? 'Vernieuwen...' 
              : pullDistance > PULL_THRESHOLD 
                ? 'Loslaten om te vernieuwen' 
                : 'Trek omlaag om te vernieuwen'
            }
          </span>
        </div>
      </div>

      {/* Content */}
      <div
        className="transition-transform duration-200"
        style={{
          transform: `translateY(${pullDistance}px)`,
        }}
      >
        {children}
      </div>
    </div>
  );
};