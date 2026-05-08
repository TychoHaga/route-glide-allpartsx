import { useState, useEffect } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from "@/hooks/use-toast";

export interface Vehicle {
  id: string;
  license_plate: string;
  brand: string;
  model: string;
  year?: number;
  fuel_type: string;
  max_capacity_kg?: number;
  company_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface VehicleAssignment {
  id: string;
  vehicle_id: string;
  driver_id: string;
  assigned_at: string;
  unassigned_at?: string;
  is_active: boolean;
  vehicle?: Vehicle;
  driver?: {
    id: string;
    name: string;
    email: string;
  };
}

export const useVehicles = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [assignments, setAssignments] = useState<VehicleAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadVehicles();
      loadAssignments();
    }
  }, [user]);

  const loadVehicles = async () => {
    try {
      // RLS policies handle filtering automatically based on user's company
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('is_active', true)
        .order('license_plate', { ascending: true });

      if (error) throw error;
      setVehicles(data || []);
    } catch (error) {
      console.error('Error loading vehicles:', error);
      toast({
        title: "Fout",
        description: "Kon voertuigen niet laden.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from('vehicle_assignments')
        .select(`
          *,
          vehicle:vehicles(*),
          driver:profiles(id, name, email)
        `)
        .eq('is_active', true)
        .order('assigned_at', { ascending: false });

      if (error) throw error;
      setAssignments(data || []);
    } catch (error) {
      console.error('Error loading vehicle assignments:', error);
    }
  };

  const searchVehicleByLicensePlate = async (licensePlate: string): Promise<Vehicle | null> => {
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('license_plate', licensePlate.toUpperCase())
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error searching vehicle:', error);
      toast({
        title: "Fout",
        description: "Kon voertuig niet zoeken.",
        variant: "destructive",
      });
      return null;
    }
  };

  const getDriverVehicle = async (driverId: string): Promise<Vehicle | null> => {
    try {
      const { data, error } = await supabase
        .from('vehicle_assignments')
        .select('vehicle:vehicles(*)')
        .eq('driver_id', driverId)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      return data?.vehicle || null;
    } catch (error) {
      console.error('Error getting driver vehicle:', error);
      return null;
    }
  };

  const createVehicle = async (vehicleData: Omit<Vehicle, 'id' | 'created_at' | 'updated_at' | 'company_id'>) => {
    try {
      // Get user's company ID
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user?.id)
        .single();

      if (!profile?.company_id) {
        throw new Error('Gebruiker heeft geen bedrijf toegewezen');
      }

      const { data, error } = await supabase
        .from('vehicles')
        .insert({
          ...vehicleData,
          license_plate: vehicleData.license_plate.toUpperCase(),
          company_id: profile.company_id
        })
        .select()
        .single();

      if (error) throw error;

      setVehicles(prev => [...prev, data]);
      toast({
        title: "Succes",
        description: "Voertuig succesvol toegevoegd.",
      });

      return data;
    } catch (error) {
      console.error('Error creating vehicle:', error);
      toast({
        title: "Fout",
        description: "Kon voertuig niet toevoegen.",
        variant: "destructive",
      });
      return null;
    }
  };

  const assignVehicleToDriver = async (vehicleId: string, driverId: string) => {
    try {
      // First, unassign any existing active assignment for this driver
      await supabase
        .from('vehicle_assignments')
        .update({
          is_active: false,
          unassigned_at: new Date().toISOString()
        })
        .eq('driver_id', driverId)
        .eq('is_active', true);

      // Create new assignment
      const { data, error } = await supabase
        .from('vehicle_assignments')
        .insert({
          vehicle_id: vehicleId,
          driver_id: driverId,
          is_active: true
        })
        .select(`
          *,
          vehicle:vehicles(*),
          driver:profiles(id, name, email)
        `)
        .single();

      if (error) throw error;

      setAssignments(prev => [data, ...prev.filter(a => a.driver_id !== driverId || !a.is_active)]);
      toast({
        title: "Succes",
        description: "Voertuig succesvol toegewezen aan chauffeur.",
      });

      return data;
    } catch (error) {
      console.error('Error assigning vehicle:', error);
      toast({
        title: "Fout",
        description: "Kon voertuig niet toewijzen.",
        variant: "destructive",
      });
      return null;
    }
  };

  const unassignVehicleFromDriver = async (driverId: string) => {
    try {
      const { error } = await supabase
        .from('vehicle_assignments')
        .update({
          is_active: false,
          unassigned_at: new Date().toISOString()
        })
        .eq('driver_id', driverId)
        .eq('is_active', true);

      if (error) throw error;

      setAssignments(prev => prev.map(a => 
        a.driver_id === driverId && a.is_active 
          ? { ...a, is_active: false, unassigned_at: new Date().toISOString() }
          : a
      ));

      toast({
        title: "Succes",
        description: "Voertuig ontkoppeld van chauffeur.",
      });
    } catch (error) {
      console.error('Error unassigning vehicle:', error);
      toast({
        title: "Fout",
        description: "Kon voertuig niet ontkoppelen.",
        variant: "destructive",
      });
    }
  };

  return {
    vehicles,
    assignments,
    isLoading,
    searchVehicleByLicensePlate,
    getDriverVehicle,
    createVehicle,
    assignVehicleToDriver,
    unassignVehicleFromDriver,
    loadVehicles,
    loadAssignments
  };
};