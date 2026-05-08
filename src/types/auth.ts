export type AppRole = 'super_admin' | 'admin' | 'balie' | 'driver' | 'customer';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  roles: AppRole[]; // Nieuw: array van roles
  primary_role: AppRole; // Nieuw: primaire rol (hoogste privilege)
  role: AppRole; // @deprecated: backwards compatibility, gebruik primary_role
  company_id?: string;
  approved?: boolean;
  phone_number?: string;
  last_seen_at?: string;
}

// Helper functie om te checken of user een specifieke rol heeft
export const hasRole = (user: AuthUser | null, role: AppRole): boolean => {
  return user?.roles?.includes(role) || false;
};

// Helper functie om te checken of user admin of hoger is
export const isAdminOrHigher = (user: AuthUser | null): boolean => {
  return hasRole(user, 'admin') || hasRole(user, 'super_admin');
};

// Helper functie om te checken of user super admin is
export const isSuperAdmin = (user: AuthUser | null): boolean => {
  return hasRole(user, 'super_admin');
};

// Helper functie om te checken of user customer is
export const isCustomer = (user: AuthUser | null): boolean => {
  return hasRole(user, 'customer');
};

// Helper functie om te checken of user balie is
export const isBalie = (user: AuthUser | null): boolean => {
  return hasRole(user, 'balie');
};

export interface DemoAccount {
  id: string;
  email: string;
  password: string;
  name: string;
  role: 'super_admin' | 'admin' | 'driver';
  company_id: string;
  approved: boolean;
}
