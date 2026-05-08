import React, { useState, useEffect } from 'react';
import { getErrorMessage } from '@/utils/logger';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Plus, Car, User, Calendar, Edit, Trash2 } from "lucide-react";
import { useVehicles } from "@/hooks/useVehicles";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface VehicleManagementProps {
  companyId?: string;
}

export const VehicleManagement = ({ companyId }: VehicleManagementProps) => {
  const { 
    vehicles, 
    assignments, 
    isLoading, 
    searchVehicleByLicensePlate, 
    createVehicle, 
    assignVehicleToDriver,
    unassignVehicleFromDriver 
  } = useVehicles();
  const { toast } = useToast();
  const [drivers, setDrivers] = useState([]);
  const [searchLicensePlate, setSearchLicensePlate] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [editingVehicle, setEditingVehicle] = useState(null);

  const [newVehicle, setNewVehicle] = useState({
    license_plate: '',
    brand: '',
    model: '',
    year: '',
    fuel_type: 'diesel',
    max_capacity_kg: ''
  });

  // Load drivers on component mount
  useEffect(() => {
    const loadDrivers = async () => {
      try {
        // Get current user's company_id
        const { data: currentUser } = await supabase
          .from('profiles')
          .select('company_id')
          .eq('id', (await supabase.auth.getUser()).data.user?.id)
          .single();

        if (!currentUser?.company_id) {
          setDrivers([]);
          return;
        }

        // First get user_ids with driver role from same company
        const { data: driverRoles, error: roleError } = await supabase
          .from('user_roles')
          .select('user_id, company_id')
          .eq('role', 'driver')
          .eq('company_id', currentUser.company_id);

        if (roleError) throw roleError;

        const driverIds = (driverRoles || []).map(r => r.user_id);

        if (driverIds.length === 0) {
          setDrivers([]);
          return;
        }

        // Then get the profiles for those user_ids from same company
        const { data, error } = await supabase
          .from('profiles')
          .select('id, name, email')
          .in('id', driverIds)
          .eq('company_id', currentUser.company_id)
          .eq('is_active', true);

        if (error) throw error;
        setDrivers(data || []);
      } catch (error) {
        console.error('Error loading drivers:', error);
      }
    };

    loadDrivers();
  }, []);

  const handleSearch = async () => {
    if (!searchLicensePlate.trim()) return;
    
    setIsSearching(true);
    const result = await searchVehicleByLicensePlate(searchLicensePlate);
    setSearchResult(result);
    setIsSearching(false);
  };

  const handleCreateVehicle = async () => {
    const vehicleData = {
      ...newVehicle,
      year: newVehicle.year ? parseInt(newVehicle.year) : undefined,
      max_capacity_kg: newVehicle.max_capacity_kg ? parseInt(newVehicle.max_capacity_kg) : undefined,
      is_active: true
    };

    const created = await createVehicle(vehicleData);
    if (created) {
      setNewVehicle({
        license_plate: '',
        brand: '',
        model: '',
        year: '',
        fuel_type: 'diesel',
        max_capacity_kg: ''
      });
      setIsAddDialogOpen(false);
    }
  };

  const handleAssignVehicle = async (driverId: string) => {
    if (!selectedVehicle) return;
    
    await assignVehicleToDriver(selectedVehicle.id, driverId);
    setIsAssignDialogOpen(false);
    setSelectedVehicle(null);
  };

  const handleEditVehicle = (vehicle) => {
    setEditingVehicle({
      ...vehicle,
      year: vehicle.year?.toString() || '',
      max_capacity_kg: vehicle.max_capacity_kg?.toString() || ''
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateVehicle = async () => {
    if (!editingVehicle) return;

    try {
      const { error } = await supabase
        .from('vehicles')
        .update({
          license_plate: editingVehicle.license_plate,
          brand: editingVehicle.brand,
          model: editingVehicle.model,
          year: editingVehicle.year ? parseInt(editingVehicle.year) : null,
          fuel_type: editingVehicle.fuel_type,
          max_capacity_kg: editingVehicle.max_capacity_kg ? parseInt(editingVehicle.max_capacity_kg) : null
        })
        .eq('id', editingVehicle.id);

      if (error) throw error;

      setIsEditDialogOpen(false);
      setEditingVehicle(null);
      // Refresh vehicles list
      window.location.reload();
    } catch (error) {
      console.error('Error updating vehicle:', error);
    }
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    try {
      // First check if vehicle is assigned
      const assignment = assignments.find(a => a.vehicle_id === vehicleId && a.is_active);
      if (assignment) {
        alert('Kan voertuig niet verwijderen: nog toegewezen aan een chauffeur');
        return;
      }

      const { error } = await supabase
        .from('vehicles')
        .update({ is_active: false })
        .eq('id', vehicleId);

      if (error) throw error;

      toast({
        title: 'Voertuig verwijderd',
        description: 'Het voertuig is gedeactiveerd. Pagina wordt herladen...'
      });
      
      // Refresh page to show updated data
      setTimeout(() => window.location.reload(), 1000);
    } catch (error: unknown) {
      console.error('Error deleting vehicle:', error);
      toast({
        title: 'Fout',
        description: getErrorMessage(error) || 'Kon voertuig niet verwijderen.',
        variant: 'destructive'
      });
    }
  };

  const getAssignedDriver = (vehicleId: string) => {
    const assignment = assignments.find(a => a.vehicle_id === vehicleId && a.is_active);
    return assignment?.driver;
  };

  if (isLoading) {
    return <div className="flex justify-center p-4">Laden...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Voertuigbeheer</h2>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Voertuig Toevoegen
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nieuw Voertuig Toevoegen</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="license_plate">Kenteken</Label>
                <Input
                  id="license_plate"
                  value={newVehicle.license_plate}
                  onChange={(e) => setNewVehicle(prev => ({ ...prev, license_plate: e.target.value.toUpperCase() }))}
                  placeholder="XX-XXX-X"
                />
              </div>
              <div>
                <Label htmlFor="brand">Merk</Label>
                <Input
                  id="brand"
                  value={newVehicle.brand}
                  onChange={(e) => setNewVehicle(prev => ({ ...prev, brand: e.target.value }))}
                  placeholder="Mercedes, Volvo, etc."
                />
              </div>
              <div>
                <Label htmlFor="model">Model</Label>
                <Input
                  id="model"
                  value={newVehicle.model}
                  onChange={(e) => setNewVehicle(prev => ({ ...prev, model: e.target.value }))}
                  placeholder="Sprinter, FH, etc."
                />
              </div>
              <div>
                <Label htmlFor="year">Bouwjaar</Label>
                <Input
                  id="year"
                  type="number"
                  value={newVehicle.year}
                  onChange={(e) => setNewVehicle(prev => ({ ...prev, year: e.target.value }))}
                  placeholder="2020"
                />
              </div>
              <div>
                <Label htmlFor="fuel_type">Brandstoftype</Label>
                <Select 
                  value={newVehicle.fuel_type} 
                  onValueChange={(value) => setNewVehicle(prev => ({ ...prev, fuel_type: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="diesel">Diesel</SelectItem>
                    <SelectItem value="benzine">Benzine</SelectItem>
                    <SelectItem value="elektrisch">Elektrisch</SelectItem>
                    <SelectItem value="hybride">Hybride</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="max_capacity">Max. Laadvermogen (kg)</Label>
                <Input
                  id="max_capacity"
                  type="number"
                  value={newVehicle.max_capacity_kg}
                  onChange={(e) => setNewVehicle(prev => ({ ...prev, max_capacity_kg: e.target.value }))}
                  placeholder="1000"
                />
              </div>
              <Button onClick={handleCreateVehicle} className="w-full">
                Voertuig Toevoegen
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Zoeken op kenteken */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Voertuig Zoeken op Kenteken
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Input
              placeholder="Voer kenteken in (XX-XXX-X)"
              value={searchLicensePlate}
              onChange={(e) => setSearchLicensePlate(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              className="flex-1"
            />
            <Button onClick={handleSearch} disabled={isSearching}>
              {isSearching ? 'Zoeken...' : 'Zoeken'}
            </Button>
          </div>
          
          {searchResult && (
            <div className="mt-4 p-4 border rounded-lg bg-muted/50">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-lg">{searchResult.license_plate}</h3>
                  <p className="text-muted-foreground">{searchResult.brand} {searchResult.model}</p>
                  <p className="text-sm">Bouwjaar: {searchResult.year || 'Onbekend'}</p>
                  <p className="text-sm">Brandstof: {searchResult.fuel_type}</p>
                  {searchResult.max_capacity_kg && (
                    <p className="text-sm">Max. laadvermogen: {searchResult.max_capacity_kg} kg</p>
                  )}
                </div>
                <div className="text-right">
                  <Badge variant={searchResult.is_active ? "default" : "secondary"}>
                    {searchResult.is_active ? 'Actief' : 'Inactief'}
                  </Badge>
                  {getAssignedDriver(searchResult.id) && (
                    <div className="mt-2">
                      <p className="text-sm font-medium">Toegewezen aan:</p>
                      <p className="text-sm">{getAssignedDriver(searchResult.id)?.name}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {searchLicensePlate && !searchResult && !isSearching && (
            <div className="mt-4 p-4 border rounded-lg bg-destructive/10">
              <p className="text-destructive">Geen voertuig gevonden met kenteken: {searchLicensePlate}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Voertuigenlijst */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="h-5 w-5" />
            Alle Voertuigen
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mobile-table-container">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kenteken</TableHead>
                  <TableHead>Merk & Model</TableHead>
                  <TableHead>Jaar</TableHead>
                  <TableHead>Brandstof</TableHead>
                  <TableHead>Chauffeur</TableHead>
                  <TableHead>Acties</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vehicles.map((vehicle) => {
                  const assignedDriver = getAssignedDriver(vehicle.id);
                  return (
                    <TableRow key={vehicle.id}>
                      <TableCell className="font-medium mobile-text">{vehicle.license_plate}</TableCell>
                      <TableCell className="mobile-text">{vehicle.brand} {vehicle.model}</TableCell>
                      <TableCell>{vehicle.year || '-'}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{vehicle.fuel_type}</Badge>
                      </TableCell>
                      <TableCell>
                        {assignedDriver ? (
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4" />
                            <span className="mobile-text">{assignedDriver.name}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Niet toegewezen</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="mobile-safe-flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditVehicle(vehicle)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedVehicle(vehicle);
                              setIsAssignDialogOpen(true);
                            }}
                            className="whitespace-nowrap"
                          >
                            {assignedDriver ? 'Herindelen' : 'Toewijzen'}
                          </Button>
                          {assignedDriver && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => unassignVehicleFromDriver(assignedDriver.id)}
                              className="whitespace-nowrap"
                            >
                              Ontkoppelen
                            </Button>
                          )}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Voertuig verwijderen</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Weet je zeker dat je voertuig {vehicle.license_plate} wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Annuleren</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteVehicle(vehicle.id)}>
                                  Verwijderen
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Toewijzingsdialoog */}
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Voertuig Toewijzen: {selectedVehicle?.license_plate}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p>Selecteer een chauffeur om dit voertuig aan toe te wijzen:</p>
            <div className="space-y-2">
              {drivers.map((driver) => (
                <Button
                  key={driver.id}
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => handleAssignVehicle(driver.id)}
                >
                  <User className="h-4 w-4 mr-2" />
                  {driver.name} ({driver.email})
                </Button>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Vehicle Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Voertuig Bewerken</DialogTitle>
          </DialogHeader>
          {editingVehicle && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit_license_plate">Kenteken</Label>
                <Input
                  id="edit_license_plate"
                  value={editingVehicle.license_plate}
                  onChange={(e) => setEditingVehicle(prev => ({ ...prev, license_plate: e.target.value.toUpperCase() }))}
                  placeholder="XX-XXX-X"
                />
              </div>
              <div>
                <Label htmlFor="edit_brand">Merk</Label>
                <Input
                  id="edit_brand"
                  value={editingVehicle.brand}
                  onChange={(e) => setEditingVehicle(prev => ({ ...prev, brand: e.target.value }))}
                  placeholder="Mercedes, Volvo, etc."
                />
              </div>
              <div>
                <Label htmlFor="edit_model">Model</Label>
                <Input
                  id="edit_model"
                  value={editingVehicle.model}
                  onChange={(e) => setEditingVehicle(prev => ({ ...prev, model: e.target.value }))}
                  placeholder="Sprinter, FH, etc."
                />
              </div>
              <div>
                <Label htmlFor="edit_year">Bouwjaar</Label>
                <Input
                  id="edit_year"
                  type="number"
                  value={editingVehicle.year}
                  onChange={(e) => setEditingVehicle(prev => ({ ...prev, year: e.target.value }))}
                  placeholder="2020"
                />
              </div>
              <div>
                <Label htmlFor="edit_fuel_type">Brandstoftype</Label>
                <Select 
                  value={editingVehicle.fuel_type} 
                  onValueChange={(value) => setEditingVehicle(prev => ({ ...prev, fuel_type: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="diesel">Diesel</SelectItem>
                    <SelectItem value="benzine">Benzine</SelectItem>
                    <SelectItem value="elektrisch">Elektrisch</SelectItem>
                    <SelectItem value="hybride">Hybride</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit_max_capacity">Max. Laadvermogen (kg)</Label>
                <Input
                  id="edit_max_capacity"
                  type="number"
                  value={editingVehicle.max_capacity_kg}
                  onChange={(e) => setEditingVehicle(prev => ({ ...prev, max_capacity_kg: e.target.value }))}
                  placeholder="1000"
                />
              </div>
              <Button onClick={handleUpdateVehicle} className="w-full">
                Voertuig Bijwerken
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};