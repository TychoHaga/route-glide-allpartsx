import React from 'react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import AdminDashboard from '@/components/AdminDashboard';
import { SuperAdminDashboard } from '@/components/SuperAdminDashboard';
import { isAdminOrHigher, isSuperAdmin, isBalie } from '@/types/auth';

const AdminPage = () => {
  const { user } = useSimpleAuth();

  if (!user || (!isAdminOrHigher(user) && !isBalie(user))) {
    return (
      <div className="min-h-screen bg-background">
        <main className="px-4 pt-16 pb-20">
          <div className="max-w-md mx-auto text-center">
            <h1 className="text-2xl font-bold mb-4">Toegang Geweigerd</h1>
            <p className="text-muted-foreground">Je hebt geen toegang tot deze pagina.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="pb-4">
        {isSuperAdmin(user) ? <SuperAdminDashboard /> : <AdminDashboard />}
      </main>
    </div>
  );
};

export default AdminPage;