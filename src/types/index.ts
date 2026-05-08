
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'admin' | 'driver';
  company_id?: string;
  assignedRoutes?: string[];
}

export interface Company {
  id: string;
  name: string;
  address?: string;
  contact_email?: string;
  contact_phone?: string;
  phone_number?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  company_id: string;
  name: string;
  address: string;
  customer_number: string;
  barcode?: string | null;
  importance_score?: number | null;
  is_active: boolean;
  search_aliases?: string | null;
  opening_hours?: Record<string, boolean> | null;
  closed_dates?: string[];
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  company_id: string;
  name: string;
  address: string;
  supplier_number: string;
  contact?: string;
  search_aliases?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Route {
  id: string;
  company_id: string;
  name: string;
  description?: string;
  temporary_note?: string;
  assigned_driver_id?: string;
  is_active: boolean;
  start_address?: string;
  end_address?: string;
  created_at: string;
  updated_at: string;
  customers?: Customer[];
  suppliers?: Supplier[];
}

export interface Task {
  id: string;
  company_id: string;
  customer_id?: string;
  supplier_id?: string;
  route_id: string;
  assigned_driver_id?: string;
  status: 'pending' | 'completed';
  completed_at?: string;
  photo_url?: string;
  photo_urls?: string[];
  notes?: string;
  duration_minutes?: number;
  is_note?: boolean;
  note_text?: string;
  visible_from?: string;
  signature_url?: string;
  failure_reason?: string;
  barcode_scanned?: string;
  created_at: string;
  updated_at: string;
}

export interface Return {
  id: string;
  company_id: string;
  customer_id: string;
  route_id: string;
  product_code: string;
  quantity: number;
  reason: string;
  notes?: string;
  status: 'pending' | 'collected';
  collected_at?: string;
  is_reported_by_driver?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CustomerVisitHistory {
  id: string;
  customer_id: string;
  route_id: string;
  visit_date: string;
  estimated_time_minutes?: number;
  actual_time_minutes?: number;
  driver_id?: string;
  created_at: string;
}

export interface DailyDriverAssignment {
  id: string;
  route_id: string;
  assigned_driver_id: string;
  assignment_date: string;
  created_at: string;
}

export interface CompanyTimeSettings {
  id: string;
  company_id: string;
  time_tracking_enabled: boolean;
  paid_time_start: string;
  paid_time_end: string;
  lunch_break_duration_minutes: number;
  overtime_multiplier: number;
  weekend_multiplier: number;
  auto_start_time?: string;
  auto_stop_time?: string;
  auto_tracking_enabled?: boolean;
  idle_timeout_minutes?: number;
  created_at: string;
  updated_at: string;
}

export interface TimeEntry {
  id: string;
  company_id: string;
  user_id: string;
  route_id?: string;
  start_time: string;
  end_time?: string;
  break_duration_minutes: number;
  is_overtime: boolean;
  is_weekend: boolean;
  hourly_rate?: number;
  notes?: string;
  status: 'active' | 'completed' | 'approved' | 'paid';
  approved_by?: string;
  approved_at?: string;
  auto_started?: boolean;
  auto_stopped?: boolean;
  last_location_update?: string;
  driver_name?: string; // Name of driver for shared accounts
  created_at: string;
  updated_at: string;
}
