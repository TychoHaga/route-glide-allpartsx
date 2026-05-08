import React, { Suspense, lazy } from 'react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';

import { TimeTrackerSkeleton } from '@/components/ui/skeleton-loader';

const TimeTracker = lazy(() => import('@/components/driver/TimeTracker'));

const TimePage = () => {
  const { user } = useSimpleAuth();

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      
      <main className="px-4 pt-14 pb-4">
        <div className="max-w-md mx-auto">
          <h1 className="text-lg font-bold mb-3 font-heading">Tijd Registratie</h1>
          <Suspense fallback={<TimeTrackerSkeleton />}>
            <TimeTracker />
          </Suspense>
        </div>
      </main>
    </div>
  );
};

export default TimePage;