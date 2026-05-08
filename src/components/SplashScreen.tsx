import React, { useState, useEffect } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fadeOut, setFadeOut] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Animate progress bar
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 4;
      });
    }, 20);

    const fadeTimer = setTimeout(() => setFadeOut(true), 500);
    const completeTimer = setTimeout(() => onComplete(), 800);
    return () => {
      clearInterval(progressInterval);
      clearTimeout(fadeTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity duration-500 ${
        fadeOut ? 'opacity-0' : 'opacity-100'
      }`}
      style={{ background: 'var(--gradient-primary, hsl(var(--primary)))' }}
    >
      <div className="animate-scale-in flex flex-col items-center gap-3">
        <div className="h-20 w-20 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
          <picture>
            <source srcSet="/assets/allparts-a-logo-v2.webp" type="image/webp" />
            <img
              src="/assets/allparts-a-logo-v2.png"
              alt="AllParts"
              width="90"
              height="80"
              className="h-14 w-auto object-contain drop-shadow-md"
            />
          </picture>
        </div>
        <div className="text-center">
          <p className="text-base font-bold text-white tracking-wide animate-fade-in" style={{ animationDelay: '200ms' }}>
            AllParts Route
          </p>
          <p className="text-[11px] text-white/50 mt-1 animate-fade-in" style={{ animationDelay: '400ms' }}>
            v2.0
          </p>
        </div>
      </div>

      {/* Loading bar */}
      <div className="absolute bottom-16 left-1/2 -translate-x-1/2 w-32">
        <div className="h-1 w-full rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-white/70 transition-all duration-100 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export default SplashScreen;
