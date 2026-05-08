import React from 'react';
import { useLocation } from 'react-router-dom';

interface AnimatedRouteProps {
  children: React.ReactNode;
}

export const AnimatedRoute = ({ children }: AnimatedRouteProps) => {
  const location = useLocation();

  return (
    <div key={location.pathname} className="animate-page-enter">
      {children}
    </div>
  );
};
