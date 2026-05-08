export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_navigation_preferences: {
        Row: {
          created_at: string | null
          id: string
          navigation_structure: Json
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          navigation_structure?: Json
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          navigation_structure?: Json
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      App: {
        Row: {
          created_at: string
          id: number
        }
        Insert: {
          created_at?: string
          id?: number
        }
        Update: {
          created_at?: string
          id?: number
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          id: string
          ip_address: unknown
          new_values: Json | null
          old_values: Json | null
          record_id: string | null
          table_name: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          ip_address?: unknown
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          ip_address?: unknown
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      companies: {
        Row: {
          address: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          phone_number: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          phone_number?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          phone_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      company_feature_settings: {
        Row: {
          auto_time_tracking_enabled: boolean
          barcode_scanning_enabled: boolean
          company_id: string
          created_at: string
          customer_map_enabled: boolean
          customer_tracking_enabled: boolean
          failure_reasons: Json
          failure_reasons_enabled: boolean
          fuel_price_per_liter: number
          fuel_saving_percentage: number
          id: string
          live_location_enabled: boolean
          location_update_interval: number
          photo_required_on_delivery: boolean
          returns_enabled: boolean
          signature_required_on_delivery: boolean
          time_cost_per_minute: number
          tracking_update_interval_seconds: number
          updated_at: string
        }
        Insert: {
          auto_time_tracking_enabled?: boolean
          barcode_scanning_enabled?: boolean
          company_id: string
          created_at?: string
          customer_map_enabled?: boolean
          customer_tracking_enabled?: boolean
          failure_reasons?: Json
          failure_reasons_enabled?: boolean
          fuel_price_per_liter?: number
          fuel_saving_percentage?: number
          id?: string
          live_location_enabled?: boolean
          location_update_interval?: number
          photo_required_on_delivery?: boolean
          returns_enabled?: boolean
          signature_required_on_delivery?: boolean
          time_cost_per_minute?: number
          tracking_update_interval_seconds?: number
          updated_at?: string
        }
        Update: {
          auto_time_tracking_enabled?: boolean
          barcode_scanning_enabled?: boolean
          company_id?: string
          created_at?: string
          customer_map_enabled?: boolean
          customer_tracking_enabled?: boolean
          failure_reasons?: Json
          failure_reasons_enabled?: boolean
          fuel_price_per_liter?: number
          fuel_saving_percentage?: number
          id?: string
          live_location_enabled?: boolean
          location_update_interval?: number
          photo_required_on_delivery?: boolean
          returns_enabled?: boolean
          signature_required_on_delivery?: boolean
          time_cost_per_minute?: number
          tracking_update_interval_seconds?: number
          updated_at?: string
        }
        Relationships: []
      }
      company_registrations: {
        Row: {
          additional_info: string | null
          company_address: string | null
          company_name: string
          contact_email: string
          contact_name: string
          contact_phone: string | null
          created_at: string
          id: string
          number_of_drivers: number | null
          processed_at: string | null
          processed_by: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
        }
        Insert: {
          additional_info?: string | null
          company_address?: string | null
          company_name: string
          contact_email: string
          contact_name: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          number_of_drivers?: number | null
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          additional_info?: string | null
          company_address?: string | null
          company_name?: string
          contact_email?: string
          contact_name?: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          number_of_drivers?: number | null
          processed_at?: string | null
          processed_by?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      company_time_settings: {
        Row: {
          auto_start_time: string | null
          auto_stop_time: string | null
          auto_tracking_enabled: boolean | null
          company_id: string
          created_at: string
          id: string
          idle_timeout_minutes: number | null
          lunch_break_duration_minutes: number | null
          overtime_multiplier: number | null
          paid_time_end: string
          paid_time_start: string
          time_tracking_enabled: boolean
          updated_at: string
          weekend_multiplier: number | null
        }
        Insert: {
          auto_start_time?: string | null
          auto_stop_time?: string | null
          auto_tracking_enabled?: boolean | null
          company_id: string
          created_at?: string
          id?: string
          idle_timeout_minutes?: number | null
          lunch_break_duration_minutes?: number | null
          overtime_multiplier?: number | null
          paid_time_end?: string
          paid_time_start?: string
          time_tracking_enabled?: boolean
          updated_at?: string
          weekend_multiplier?: number | null
        }
        Update: {
          auto_start_time?: string | null
          auto_stop_time?: string | null
          auto_tracking_enabled?: boolean | null
          company_id?: string
          created_at?: string
          id?: string
          idle_timeout_minutes?: number | null
          lunch_break_duration_minutes?: number | null
          overtime_multiplier?: number | null
          paid_time_end?: string
          paid_time_start?: string
          time_tracking_enabled?: boolean
          updated_at?: string
          weekend_multiplier?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "company_time_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_delivery_tracking: {
        Row: {
          actual_arrival: string | null
          company_id: string
          created_at: string
          current_driver_location: Json | null
          customer_id: string
          driver_id: string | null
          estimated_arrival: string | null
          id: string
          notes: string | null
          route_id: string
          status: string
          stops_remaining: number | null
          task_id: string | null
          updated_at: string
        }
        Insert: {
          actual_arrival?: string | null
          company_id: string
          created_at?: string
          current_driver_location?: Json | null
          customer_id: string
          driver_id?: string | null
          estimated_arrival?: string | null
          id?: string
          notes?: string | null
          route_id: string
          status: string
          stops_remaining?: number | null
          task_id?: string | null
          updated_at?: string
        }
        Update: {
          actual_arrival?: string | null
          company_id?: string
          created_at?: string
          current_driver_location?: Json | null
          customer_id?: string
          driver_id?: string | null
          estimated_arrival?: string | null
          id?: string
          notes?: string | null
          route_id?: string
          status?: string
          stops_remaining?: number | null
          task_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_delivery_tracking_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_delivery_tracking_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_delivery_tracking_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "customer_delivery_tracking_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_delivery_tracking_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_customer_delivery_tracking_task"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_invitations: {
        Row: {
          accepted_at: string | null
          company_id: string
          created_at: string
          customer_id: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          status: string
          token: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          company_id: string
          created_at?: string
          customer_id: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          status?: string
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          company_id?: string
          created_at?: string
          customer_id?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_invitations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_invitations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_users: {
        Row: {
          accepted_at: string | null
          company_id: string
          created_at: string
          customer_id: string
          email: string
          id: string
          invited_at: string
          invited_by: string | null
          is_active: boolean
          last_seen_at: string | null
          phone_number: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          accepted_at?: string | null
          company_id: string
          created_at?: string
          customer_id: string
          email: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          is_active?: boolean
          last_seen_at?: string | null
          phone_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          company_id?: string
          created_at?: string
          customer_id?: string
          email?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          is_active?: boolean
          last_seen_at?: string | null
          phone_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_users_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_users_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_visit_history: {
        Row: {
          actual_time_minutes: number | null
          company_id: string | null
          created_at: string
          customer_id: string | null
          delivery_success: boolean | null
          driver_id: string | null
          estimated_time_minutes: number | null
          id: string
          issues: string | null
          notes: string | null
          photos: string[] | null
          rating: number | null
          route_id: string
          supplier_id: string | null
          visit_date: string
        }
        Insert: {
          actual_time_minutes?: number | null
          company_id?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_success?: boolean | null
          driver_id?: string | null
          estimated_time_minutes?: number | null
          id?: string
          issues?: string | null
          notes?: string | null
          photos?: string[] | null
          rating?: number | null
          route_id: string
          supplier_id?: string | null
          visit_date: string
        }
        Update: {
          actual_time_minutes?: number | null
          company_id?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_success?: boolean | null
          driver_id?: string | null
          estimated_time_minutes?: number | null
          id?: string
          issues?: string | null
          notes?: string | null
          photos?: string[] | null
          rating?: number | null
          route_id?: string
          supplier_id?: string | null
          visit_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_visit_history_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_visit_history_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_visit_history_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "customer_visit_history_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_visit_history_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string
          barcode: string | null
          closed_dates: string[] | null
          company_id: string
          created_at: string
          customer_number: string
          id: string
          importance_score: number | null
          is_active: boolean
          name: string
          opening_hours: Json | null
          search_aliases: string | null
          updated_at: string
        }
        Insert: {
          address: string
          barcode?: string | null
          closed_dates?: string[] | null
          company_id: string
          created_at?: string
          customer_number: string
          id?: string
          importance_score?: number | null
          is_active?: boolean
          name: string
          opening_hours?: Json | null
          search_aliases?: string | null
          updated_at?: string
        }
        Update: {
          address?: string
          barcode?: string | null
          closed_dates?: string[] | null
          company_id?: string
          created_at?: string
          customer_number?: string
          id?: string
          importance_score?: number | null
          is_active?: boolean
          name?: string
          opening_hours?: Json | null
          search_aliases?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_driver_assignments: {
        Row: {
          assigned_driver_id: string
          assignment_date: string
          created_at: string
          id: string
          route_id: string
        }
        Insert: {
          assigned_driver_id: string
          assignment_date: string
          created_at?: string
          id?: string
          route_id: string
        }
        Update: {
          assigned_driver_id?: string
          assignment_date?: string
          created_at?: string
          id?: string
          route_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_driver_assignments_assigned_driver_id_fkey"
            columns: ["assigned_driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_driver_assignments_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "daily_driver_assignments_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_announcements: {
        Row: {
          company_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          is_active: boolean
          message: string
          priority: string
          starts_at: string
          target_audience: string
          title: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          message: string
          priority?: string
          starts_at?: string
          target_audience?: string
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          message?: string
          priority?: string
          starts_at?: string
          target_audience?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_announcements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_customer_access: {
        Row: {
          company_id: string
          created_at: string
          customer_id: string
          driver_id: string
          granted_at: string
          granted_by: string | null
          id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          customer_id: string
          driver_id: string
          granted_at?: string
          granted_by?: string | null
          id?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_id?: string
          driver_id?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_customer_access_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_customer_access_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_locations: {
        Row: {
          accuracy: number | null
          battery_level: number | null
          company_id: string
          created_at: string
          driver_id: string
          heading: number | null
          id: string
          is_active: boolean
          latitude: number
          longitude: number
          route_id: string | null
          speed: number | null
          timestamp: string
          vehicle_id: string | null
        }
        Insert: {
          accuracy?: number | null
          battery_level?: number | null
          company_id: string
          created_at?: string
          driver_id: string
          heading?: number | null
          id?: string
          is_active?: boolean
          latitude: number
          longitude: number
          route_id?: string | null
          speed?: number | null
          timestamp?: string
          vehicle_id?: string | null
        }
        Update: {
          accuracy?: number | null
          battery_level?: number | null
          company_id?: string
          created_at?: string
          driver_id?: string
          heading?: number | null
          id?: string
          is_active?: boolean
          latitude?: number
          longitude?: number
          route_id?: string | null
          speed?: number | null
          timestamp?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_locations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_locations_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_locations_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "driver_locations_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_locations_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_route_order: {
        Row: {
          company_id: string
          created_at: string
          driver_id: string
          id: string
          route_id: string
          scheduled_time: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          driver_id: string
          id?: string
          route_id: string
          scheduled_time?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          driver_id?: string
          id?: string
          route_id?: string
          scheduled_time?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_route_order_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_route_order_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_route_order_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "driver_route_order_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          company_id: string
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone_number: string | null
          replied_at: string | null
          replied_by: string | null
          reply: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone_number?: string | null
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone_number?: string | null
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_replied_by_fkey"
            columns: ["replied_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      geocoding_cache: {
        Row: {
          address: string
          created_at: string | null
          id: string
          latitude: number
          longitude: number
          updated_at: string | null
        }
        Insert: {
          address: string
          created_at?: string | null
          id?: string
          latitude: number
          longitude: number
          updated_at?: string | null
        }
        Update: {
          address?: string
          created_at?: string | null
          id?: string
          latitude?: number
          longitude?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      learned_route_order: {
        Row: {
          avg_position: number
          company_id: string
          completion_count: number
          created_at: string
          customer_id: string
          id: string
          last_completed_at: string | null
          route_id: string
          updated_at: string
        }
        Insert: {
          avg_position?: number
          company_id: string
          completion_count?: number
          created_at?: string
          customer_id: string
          id?: string
          last_completed_at?: string | null
          route_id: string
          updated_at?: string
        }
        Update: {
          avg_position?: number
          company_id?: string
          completion_count?: number
          created_at?: string
          customer_id?: string
          id?: string
          last_completed_at?: string | null
          route_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learned_route_order_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learned_route_order_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learned_route_order_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "learned_route_order_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      ml_predictions: {
        Row: {
          actual_value: Json | null
          company_id: string
          confidence_score: number | null
          created_at: string
          id: string
          model_version: string | null
          predicted_value: Json
          prediction_type: string
          target_date: string
          target_entity_id: string | null
          updated_at: string
        }
        Insert: {
          actual_value?: Json | null
          company_id: string
          confidence_score?: number | null
          created_at?: string
          id?: string
          model_version?: string | null
          predicted_value: Json
          prediction_type: string
          target_date: string
          target_entity_id?: string | null
          updated_at?: string
        }
        Update: {
          actual_value?: Json | null
          company_id?: string
          confidence_score?: number | null
          created_at?: string
          id?: string
          model_version?: string | null
          predicted_value?: Json
          prediction_type?: string
          target_date?: string
          target_entity_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      note_templates: {
        Row: {
          category: string | null
          company_id: string
          created_at: string | null
          id: string
          is_active: boolean | null
          template_text: string
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          company_id: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          template_text: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          company_id?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          template_text?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "note_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          daily_summary: boolean
          id: string
          performance_reports: boolean
          route_changes: boolean
          system_alerts: boolean
          task_completion: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          daily_summary?: boolean
          id?: string
          performance_reports?: boolean
          route_changes?: boolean
          system_alerts?: boolean
          task_completion?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_summary?: boolean
          id?: string
          performance_reports?: boolean
          route_changes?: boolean
          system_alerts?: boolean
          task_completion?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          company_id: string
          created_at: string
          id: string
          is_read: boolean
          message: string
          priority: string
          read_at: string | null
          related_entity_id: string | null
          related_entity_type: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          action_url?: string | null
          company_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          priority?: string
          read_at?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          company_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          priority?: string
          read_at?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_tokens: {
        Row: {
          created_at: string | null
          expires_at: string
          id: string
          token: string
          used_at: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          expires_at: string
          id?: string
          token: string
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      predictive_alerts: {
        Row: {
          action_required: boolean | null
          alert_type: string
          company_id: string
          created_at: string
          expires_at: string | null
          id: string
          is_read: boolean | null
          message: string
          related_entity_id: string | null
          related_entity_type: string | null
          severity: string
          target_date: string | null
          title: string
          user_id: string
        }
        Insert: {
          action_required?: boolean | null
          alert_type: string
          company_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          severity?: string
          target_date?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_required?: boolean | null
          alert_type?: string
          company_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          severity?: string
          target_date?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          approved: boolean | null
          approved_at: string | null
          approved_by: string | null
          company_id: string | null
          created_at: string
          email: string
          id: string
          is_active: boolean
          last_seen_at: string | null
          name: string
          onboarding_completed: boolean | null
          onboarding_completed_at: string | null
          phone_number: string | null
          updated_at: string
        }
        Insert: {
          approved?: boolean | null
          approved_at?: string | null
          approved_by?: string | null
          company_id?: string | null
          created_at?: string
          email: string
          id: string
          is_active?: boolean
          last_seen_at?: string | null
          name: string
          onboarding_completed?: boolean | null
          onboarding_completed_at?: string | null
          phone_number?: string | null
          updated_at?: string
        }
        Update: {
          approved?: boolean | null
          approved_at?: string | null
          approved_by?: string | null
          company_id?: string | null
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          last_seen_at?: string | null
          name?: string
          onboarding_completed?: boolean | null
          onboarding_completed_at?: string | null
          phone_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          created_at: string
          endpoint: string
          id: string
          is_active: boolean
          p256dh_key: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth_key: string
          created_at?: string
          endpoint: string
          id?: string
          is_active?: boolean
          p256dh_key: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth_key?: string
          created_at?: string
          endpoint?: string
          id?: string
          is_active?: boolean
          p256dh_key?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          action: string
          count: number | null
          created_at: string | null
          id: string
          identifier: string
          window_start: string | null
        }
        Insert: {
          action: string
          count?: number | null
          created_at?: string | null
          id?: string
          identifier: string
          window_start?: string | null
        }
        Update: {
          action?: string
          count?: number | null
          created_at?: string | null
          id?: string
          identifier?: string
          window_start?: string | null
        }
        Relationships: []
      }
      returns: {
        Row: {
          collected_at: string | null
          company_id: string
          created_at: string
          customer_id: string
          id: string
          is_reported_by_driver: boolean | null
          notes: string | null
          product_code: string
          quantity: number
          reason: string
          route_id: string
          status: Database["public"]["Enums"]["return_status"]
          updated_at: string
        }
        Insert: {
          collected_at?: string | null
          company_id: string
          created_at?: string
          customer_id: string
          id?: string
          is_reported_by_driver?: boolean | null
          notes?: string | null
          product_code: string
          quantity?: number
          reason: string
          route_id: string
          status?: Database["public"]["Enums"]["return_status"]
          updated_at?: string
        }
        Update: {
          collected_at?: string | null
          company_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          is_reported_by_driver?: boolean | null
          notes?: string | null
          product_code?: string
          quantity?: number
          reason?: string
          route_id?: string
          status?: Database["public"]["Enums"]["return_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "returns_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "returns_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "returns_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "returns_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      route_analytics: {
        Row: {
          company_id: string
          completed_tasks: number
          created_at: string
          customer_satisfaction_score: number | null
          date: string
          fuel_efficiency_score: number | null
          id: string
          on_time_percentage: number | null
          route_id: string
          total_distance_km: number | null
          total_duration_minutes: number | null
          total_tasks: number
          updated_at: string
        }
        Insert: {
          company_id: string
          completed_tasks?: number
          created_at?: string
          customer_satisfaction_score?: number | null
          date: string
          fuel_efficiency_score?: number | null
          id?: string
          on_time_percentage?: number | null
          route_id: string
          total_distance_km?: number | null
          total_duration_minutes?: number | null
          total_tasks?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          completed_tasks?: number
          created_at?: string
          customer_satisfaction_score?: number | null
          date?: string
          fuel_efficiency_score?: number | null
          id?: string
          on_time_percentage?: number | null
          route_id?: string
          total_distance_km?: number | null
          total_duration_minutes?: number | null
          total_tasks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_analytics_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_analytics_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "route_analytics_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      route_customers: {
        Row: {
          customer_id: string
          route_id: string
          sort_order: number | null
        }
        Insert: {
          customer_id: string
          route_id: string
          sort_order?: number | null
        }
        Update: {
          customer_id?: string
          route_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "route_customers_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_customers_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "route_customers_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      route_optimization_sessions: {
        Row: {
          applied_at: string | null
          company_id: string
          cost_saved_euros: number | null
          created_at: string
          distance_saved_km: number | null
          fuel_saved_liters: number | null
          id: string
          optimization_score: number | null
          optimization_type: string
          optimized_by: string
          optimized_order: Json | null
          original_order: Json | null
          route_id: string
          time_saved_minutes: number | null
        }
        Insert: {
          applied_at?: string | null
          company_id: string
          cost_saved_euros?: number | null
          created_at?: string
          distance_saved_km?: number | null
          fuel_saved_liters?: number | null
          id?: string
          optimization_score?: number | null
          optimization_type?: string
          optimized_by: string
          optimized_order?: Json | null
          original_order?: Json | null
          route_id: string
          time_saved_minutes?: number | null
        }
        Update: {
          applied_at?: string | null
          company_id?: string
          cost_saved_euros?: number | null
          created_at?: string
          distance_saved_km?: number | null
          fuel_saved_liters?: number | null
          id?: string
          optimization_score?: number | null
          optimization_type?: string
          optimized_by?: string
          optimized_order?: Json | null
          original_order?: Json | null
          route_id?: string
          time_saved_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "route_optimization_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_optimization_sessions_optimized_by_fkey"
            columns: ["optimized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_optimization_sessions_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "route_optimization_sessions_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      route_performance_history: {
        Row: {
          actual_distance_km: number | null
          actual_duration_minutes: number | null
          company_id: string
          created_at: string
          date: string
          delays_count: number
          driver_id: string
          end_time: string | null
          fuel_consumed_liters: number | null
          id: string
          planned_distance_km: number | null
          planned_duration_minutes: number | null
          route_id: string
          start_time: string | null
          tasks_completed: number
          tasks_total: number
        }
        Insert: {
          actual_distance_km?: number | null
          actual_duration_minutes?: number | null
          company_id: string
          created_at?: string
          date: string
          delays_count?: number
          driver_id: string
          end_time?: string | null
          fuel_consumed_liters?: number | null
          id?: string
          planned_distance_km?: number | null
          planned_duration_minutes?: number | null
          route_id: string
          start_time?: string | null
          tasks_completed?: number
          tasks_total?: number
        }
        Update: {
          actual_distance_km?: number | null
          actual_duration_minutes?: number | null
          company_id?: string
          created_at?: string
          date?: string
          delays_count?: number
          driver_id?: string
          end_time?: string | null
          fuel_consumed_liters?: number | null
          id?: string
          planned_distance_km?: number | null
          planned_duration_minutes?: number | null
          route_id?: string
          start_time?: string | null
          tasks_completed?: number
          tasks_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "route_performance_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_performance_history_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_performance_history_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "route_performance_history_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      route_suppliers: {
        Row: {
          route_id: string
          sort_order: number | null
          supplier_id: string
        }
        Insert: {
          route_id: string
          sort_order?: number | null
          supplier_id: string
        }
        Update: {
          route_id?: string
          sort_order?: number | null
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_suppliers_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "route_suppliers_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_suppliers_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      routes: {
        Row: {
          assigned_driver_id: string | null
          company_id: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          temporary_note: string | null
          updated_at: string
        }
        Insert: {
          assigned_driver_id?: string | null
          company_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          temporary_note?: string | null
          updated_at?: string
        }
        Update: {
          assigned_driver_id?: string | null
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          temporary_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "routes_assigned_driver_id_fkey"
            columns: ["assigned_driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      seasonal_patterns: {
        Row: {
          company_id: string
          confidence_level: number | null
          created_at: string
          day_of_week: number | null
          hour_of_day: number | null
          id: string
          month_of_year: number | null
          pattern_data: Json
          pattern_type: string
          sample_size: number | null
          updated_at: string
        }
        Insert: {
          company_id: string
          confidence_level?: number | null
          created_at?: string
          day_of_week?: number | null
          hour_of_day?: number | null
          id?: string
          month_of_year?: number | null
          pattern_data: Json
          pattern_type: string
          sample_size?: number | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          confidence_level?: number | null
          created_at?: string
          day_of_week?: number | null
          hour_of_day?: number | null
          id?: string
          month_of_year?: number | null
          pattern_data?: Json
          pattern_type?: string
          sample_size?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      shared_account_drivers: {
        Row: {
          account_id: string
          company_id: string
          created_at: string
          driver_name: string
          id: string
          is_active: boolean
          updated_at: string
        }
        Insert: {
          account_id: string
          company_id: string
          created_at?: string
          driver_name: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          account_id?: string
          company_id?: string
          created_at?: string
          driver_name?: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_account_drivers_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_account_drivers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      smart_route_sessions: {
        Row: {
          actual_savings: Json | null
          applied_at: string | null
          company_id: string
          created_at: string
          id: string
          input_constraints: Json
          learning_data: Json | null
          optimization_algorithm: string
          predicted_savings: Json | null
          route_id: string
          success_rate: number | null
          updated_at: string
        }
        Insert: {
          actual_savings?: Json | null
          applied_at?: string | null
          company_id: string
          created_at?: string
          id?: string
          input_constraints: Json
          learning_data?: Json | null
          optimization_algorithm: string
          predicted_savings?: Json | null
          route_id: string
          success_rate?: number | null
          updated_at?: string
        }
        Update: {
          actual_savings?: Json | null
          applied_at?: string | null
          company_id?: string
          created_at?: string
          id?: string
          input_constraints?: Json
          learning_data?: Json | null
          optimization_algorithm?: string
          predicted_savings?: Json | null
          route_id?: string
          success_rate?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_route_sessions_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "smart_route_sessions_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_recurring_schedules: {
        Row: {
          company_id: string
          created_at: string
          days_of_week: number[]
          end_date: string | null
          id: string
          is_active: boolean
          notes: string | null
          pickup_address: string
          pickup_time: string | null
          route_id: string
          start_date: string
          supplier_contact: string | null
          supplier_id: string | null
          supplier_name: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          days_of_week: number[]
          end_date?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          pickup_address: string
          pickup_time?: string | null
          route_id: string
          start_date?: string
          supplier_contact?: string | null
          supplier_id?: string | null
          supplier_name: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          days_of_week?: number[]
          end_date?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          pickup_address?: string
          pickup_time?: string | null
          route_id?: string
          start_date?: string
          supplier_contact?: string | null
          supplier_id?: string | null
          supplier_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_recurring_schedules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_recurring_schedules_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "supplier_recurring_schedules_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_recurring_schedules_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string
          company_id: string
          contact: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          search_aliases: string | null
          supplier_number: string
          updated_at: string
        }
        Insert: {
          address: string
          company_id: string
          contact?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          search_aliases?: string | null
          supplier_number: string
          updated_at?: string
        }
        Update: {
          address?: string
          company_id?: string
          contact?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          search_aliases?: string | null
          supplier_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_driver_id: string | null
          barcode_scanned: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          customer_id: string | null
          duration_minutes: number | null
          failure_reason: string | null
          id: string
          is_note: boolean | null
          note_text: string | null
          notes: string | null
          photo_url: string | null
          photo_urls: string[] | null
          route_id: string
          signature_url: string | null
          status: Database["public"]["Enums"]["task_status"]
          supplier_id: string | null
          updated_at: string
          visible_from: string | null
        }
        Insert: {
          assigned_driver_id?: string | null
          barcode_scanned?: string | null
          company_id: string
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          duration_minutes?: number | null
          failure_reason?: string | null
          id?: string
          is_note?: boolean | null
          note_text?: string | null
          notes?: string | null
          photo_url?: string | null
          photo_urls?: string[] | null
          route_id: string
          signature_url?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          supplier_id?: string | null
          updated_at?: string
          visible_from?: string | null
        }
        Update: {
          assigned_driver_id?: string | null
          barcode_scanned?: string | null
          company_id?: string
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          duration_minutes?: number | null
          failure_reason?: string | null
          id?: string
          is_note?: boolean | null
          note_text?: string | null
          notes?: string | null
          photo_url?: string | null
          photo_urls?: string[] | null
          route_id?: string
          signature_url?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          supplier_id?: string | null
          updated_at?: string
          visible_from?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_driver_id_fkey"
            columns: ["assigned_driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "tasks_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          auto_started: boolean | null
          auto_stopped: boolean | null
          break_duration_minutes: number | null
          company_id: string
          created_at: string
          driver_name: string | null
          end_time: string | null
          hourly_rate: number | null
          id: string
          is_overtime: boolean | null
          is_weekend: boolean | null
          last_location_update: string | null
          notes: string | null
          route_id: string | null
          start_time: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          auto_started?: boolean | null
          auto_stopped?: boolean | null
          break_duration_minutes?: number | null
          company_id: string
          created_at?: string
          driver_name?: string | null
          end_time?: string | null
          hourly_rate?: number | null
          id?: string
          is_overtime?: boolean | null
          is_weekend?: boolean | null
          last_location_update?: string | null
          notes?: string | null
          route_id?: string | null
          start_time: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          auto_started?: boolean | null
          auto_stopped?: boolean | null
          break_duration_minutes?: number | null
          company_id?: string
          created_at?: string
          driver_name?: string | null
          end_time?: string | null
          hourly_rate?: number | null
          id?: string
          is_overtime?: boolean | null
          is_weekend?: boolean | null
          last_location_update?: string | null
          notes?: string | null
          route_id?: string | null
          start_time?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "route_efficiency_view"
            referencedColumns: ["route_id"]
          },
          {
            foreignKeyName: "time_entries_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      traffic_patterns: {
        Row: {
          average_speed_kmh: number | null
          company_id: string
          congestion_level: string
          created_at: string
          day_of_week: number
          hour_of_day: number
          id: string
          last_updated: string
          route_segment_hash: string
          sample_count: number
          travel_time_minutes: number | null
        }
        Insert: {
          average_speed_kmh?: number | null
          company_id: string
          congestion_level?: string
          created_at?: string
          day_of_week: number
          hour_of_day: number
          id?: string
          last_updated?: string
          route_segment_hash: string
          sample_count?: number
          travel_time_minutes?: number | null
        }
        Update: {
          average_speed_kmh?: number | null
          company_id?: string
          congestion_level?: string
          created_at?: string
          day_of_week?: number
          hour_of_day?: number
          id?: string
          last_updated?: string
          route_segment_hash?: string
          sample_count?: number
          travel_time_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "traffic_patterns_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          company_id: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_assignments: {
        Row: {
          assigned_at: string
          created_at: string
          driver_id: string
          id: string
          is_active: boolean
          unassigned_at: string | null
          vehicle_id: string
        }
        Insert: {
          assigned_at?: string
          created_at?: string
          driver_id: string
          id?: string
          is_active?: boolean
          unassigned_at?: string | null
          vehicle_id: string
        }
        Update: {
          assigned_at?: string
          created_at?: string
          driver_id?: string
          id?: string
          is_active?: boolean
          unassigned_at?: string | null
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_assignments_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_assignments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          brand: string
          company_id: string
          created_at: string
          fuel_type: string | null
          id: string
          is_active: boolean
          license_plate: string
          max_capacity_kg: number | null
          model: string
          updated_at: string
          year: number | null
        }
        Insert: {
          brand: string
          company_id: string
          created_at?: string
          fuel_type?: string | null
          id?: string
          is_active?: boolean
          license_plate: string
          max_capacity_kg?: number | null
          model: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          brand?: string
          company_id?: string
          created_at?: string
          fuel_type?: string | null
          id?: string
          is_active?: boolean
          license_plate?: string
          max_capacity_kg?: number | null
          model?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      weather_data: {
        Row: {
          created_at: string
          date: string
          id: string
          impact_score: number | null
          location_hash: string
          precipitation: number | null
          temperature: number | null
          visibility: number | null
          weather_condition: string | null
          wind_speed: number | null
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          impact_score?: number | null
          location_hash: string
          precipitation?: number | null
          temperature?: number | null
          visibility?: number | null
          weather_condition?: string | null
          wind_speed?: number | null
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          impact_score?: number | null
          location_hash?: string
          precipitation?: number | null
          temperature?: number | null
          visibility?: number | null
          weather_condition?: string | null
          wind_speed?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      push_subscriptions_admin_view: {
        Row: {
          created_at: string | null
          endpoint: string | null
          id: string | null
          is_active: boolean | null
          updated_at: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          endpoint?: string | null
          id?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          endpoint?: string | null
          id?: string | null
          is_active?: boolean | null
          updated_at?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      route_efficiency_view: {
        Row: {
          active_drivers: number | null
          avg_task_duration: number | null
          company_id: string | null
          completed_tasks: number | null
          completion_percentage: number | null
          route_id: string | null
          route_name: string | null
          total_tasks: number | null
        }
        Relationships: [
          {
            foreignKeyName: "routes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      add_customer_to_route_secure: {
        Args: { _customer_id: string; _route_id: string }
        Returns: Json
      }
      add_supplier_to_route_secure: {
        Args: { _route_id: string; _supplier_id: string }
        Returns: Json
      }
      auto_create_supplier_tasks_sql: { Args: never; Returns: Json }
      call_edge_function_with_auth: {
        Args: { function_name: string }
        Returns: undefined
      }
      can_upload_task_photo: {
        Args: { _file_path: string; _user_id: string }
        Returns: boolean
      }
      can_view_task_photo: {
        Args: { _file_path: string; _user_id: string }
        Returns: boolean
      }
      check_rate_limit: {
        Args: {
          p_action: string
          p_identifier: string
          p_max_requests?: number
          p_window_minutes?: number
        }
        Returns: boolean
      }
      cleanup_completed_tasks_sql: { Args: never; Returns: Json }
      cleanup_expired_customer_invitations: { Args: never; Returns: undefined }
      cleanup_old_delivery_tracking: { Args: never; Returns: undefined }
      decrement_remaining_stops: {
        Args: { p_driver_id: string; p_route_id: string }
        Returns: undefined
      }
      find_route_customer_by_barcode: {
        Args: { _barcode: string; _route_id: string }
        Returns: {
          barcode: string
          id: string
          is_active: boolean
          name: string
        }[]
      }
      get_driver_route_ids: { Args: { _driver_id: string }; Returns: string[] }
      get_route_company_id: { Args: { route_id: string }; Returns: string }
      get_user_company_id: { Args: { user_id: string }; Returns: string }
      get_user_customer_id: { Args: { _user_id: string }; Returns: string }
      get_user_primary_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_role: {
        Args: { user_id: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      get_user_roles_array: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_or_super_admin: { Args: { user_id?: string }; Returns: boolean }
      is_driver_assigned_to_route: {
        Args: { _driver_id: string; _route_id: string }
        Returns: boolean
      }
      log_audit_event: {
        Args: {
          p_action: string
          p_new_values?: Json
          p_old_values?: Json
          p_record_id?: string
          p_table_name?: string
        }
        Returns: undefined
      }
      lookup_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          company_id: string
          customer_id: string
          customer_name: string
          email: string
          expires_at: string
          id: string
          status: string
        }[]
      }
      repair_route_orphaned_tasks: {
        Args: { _route_id: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "super_admin" | "admin" | "driver" | "customer" | "balie"
      return_status: "pending" | "collected"
      task_status: "pending" | "completed"
      user_role: "super_admin" | "admin" | "driver" | "balie"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin", "admin", "driver", "customer", "balie"],
      return_status: ["pending", "collected"],
      task_status: ["pending", "completed"],
      user_role: ["super_admin", "admin", "driver", "balie"],
    },
  },
} as const
