
import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { Plus, Edit2, Trash2, MapPin, User, UserPlus, Route } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import AddToRoute from '@/components/driver/AddToRoute';
import { logger } from '@/utils/logger';

interface RouteManagementProps {
  companyId?: string;
}

const RouteManagement = ({ companyId }: RouteManagementProps) => {
  const { routes, addRoute, updateRoute, deleteRoute, loading, assignDriverToRoute } = useSupabaseData();
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  
  // Filter routes by companyId if provided
  const filteredRoutes = companyId 
    ? routes.filter(r => r.company_id === companyId)
    : routes;
  
  // Get all users that are drivers from the current company
  const [drivers, setDrivers] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [temporaryNote, setTemporaryNote] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [selectedRouteForAdd, setSelectedRouteForAdd] = useState<string | null>(null);

  // Load drivers
  useEffect(() => {
    const loadDrivers = async () => {
      if (!user?.company_id) return;
      
      // Get driver user IDs from user_roles table
      const { data: driverRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'driver');
      
      const driverIds = driverRoles?.map(r => r.user_id) || [];
      
      if (driverIds.length === 0) {
        setDrivers([]);
        return;
      }
      
      // Get driver profiles
      const { data } = await supabase
        .from('profiles')
        .select('id, name, email')
        .eq('company_id', user.company_id)
        .in('id', driverIds)
        .eq('approved', true);
      
      setDrivers(data || []);
    };
    
    loadDrivers();
  }, [user?.company_id]);

  useEffect(() => {
    if (editingRouteId) {
      const routeToEdit = routes.find(r => r.id === editingRouteId);
      if (routeToEdit) {
        setName(routeToEdit.name);
        setDescription(routeToEdit.description || '');
        setTemporaryNote(routeToEdit.temporary_note || '');
        setIsActive(routeToEdit.is_active);
      }
    } else {
      resetForm();
    }
  }, [editingRouteId, routes]);

  const resetForm = () => {
    setName('');
    setDescription('');
    setTemporaryNote('');
    setIsActive(true);
  };

  const handleCreate = () => {
    setIsCreating(true);
    setEditingRouteId(null);
  };

  const handleEdit = (routeId: string) => {
    setEditingRouteId(routeId);
    setIsCreating(false);
  };

  const handleCancel = () => {
    setIsCreating(false);
    setEditingRouteId(null);
    resetForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    logger.log('🚗 Route form submitted with data:', { name, description, isActive });

    if (!name || !description) {
      logger.log('❌ Route validation failed - missing name or description');
      toast({
        title: "Fout",
        description: "Naam en beschrijving zijn verplicht",
        variant: "destructive",
      });
      return;
    }

    const routeData = {
      name,
      description,
      temporary_note: temporaryNote,
      is_active: isActive,
    };

    logger.log('📝 Route data to save:', routeData);

    try {
      let routeId = editingRouteId;
      
      if (editingRouteId) {
        logger.log('✏️ Updating route with ID:', editingRouteId);
        await updateRoute(editingRouteId, routeData);
        logger.log('✅ Route updated successfully');
      } else {
        logger.log('➕ Adding new route');
        await addRoute(routeData, companyId);
        logger.log('✅ Route added successfully');
        
        // Get the newly created route ID
        const { data: newRoute } = await supabase
          .from('routes')
          .select('id')
          .eq('name', name)
          .eq('company_id', user?.company_id)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();
        
        routeId = newRoute?.id;
      }

      // Handle note task creation/update
      if (routeId && temporaryNote && temporaryNote.trim()) {
        // Check if a note task already exists for this route
        const { data: existingNoteTasks } = await supabase
          .from('tasks')
          .select('id')
          .eq('route_id', routeId)
          .eq('is_note', true)
          .eq('status', 'pending');

        if (existingNoteTasks && existingNoteTasks.length > 0) {
          // Update existing note task
          await supabase
            .from('tasks')
            .update({ 
              note_text: temporaryNote.trim(),
              updated_at: new Date().toISOString()
            })
            .eq('id', existingNoteTasks[0].id);
        } else {
          // Create new note task
          await supabase
            .from('tasks')
            .insert({
              company_id: user?.company_id,
              route_id: routeId,
              status: 'pending',
              is_note: true,
              note_text: temporaryNote.trim()
            });
        }
      } else if (routeId) {
        // If temporaryNote is empty, delete any existing note tasks
        await supabase
          .from('tasks')
          .delete()
          .eq('route_id', routeId)
          .eq('is_note', true)
          .eq('status', 'pending');
      }

      toast({
        title: editingRouteId ? "Route bijgewerkt" : "Route aangemaakt",
        description: editingRouteId 
          ? "De route is succesvol bijgewerkt." 
          : "De route is succesvol aangemaakt.",
      });

      handleCancel();
    } catch (error) {
      console.error('❌ Route operation failed:', error);
      toast({
        title: "Fout",
        description: "Er is een fout opgetreden bij het opslaan van de route.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (routeId: string) => {
    await deleteRoute(routeId);
    toast({
      title: "Route verwijderd",
      description: "De route is succesvol verwijderd.",
    });
  };

  const handleDriverAssignment = async (routeId: string, driverId: string) => {
    const driver = driverId === "none" ? null : driverId;
    await assignDriverToRoute(routeId, driver);
  };

  const getDriverName = (driverId: string | null) => {
    if (!driverId) return "Geen chauffeur";
    const driver = drivers.find(d => d.id === driverId);
    return driver ? driver.name : "Onbekende chauffeur";
  };

  const handleQuickAdd = (routeId: string) => {
    setSelectedRouteForAdd(routeId);
  };

  const handleCloseAdd = () => {
    setSelectedRouteForAdd(null);
  };

  const handleEntityAdded = () => {
    handleCloseAdd();
    toast({
      title: "✅ Klant/Leverancier toegevoegd",
      description: "Gekoppelde chauffeurs hebben nu automatisch toegang.",
    });
  };

  return (
    <div className="space-y-4 px-3 md:px-0">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center space-x-2 text-base md:text-lg">
            <MapPin className="w-4 h-4 md:w-5 md:h-5" />
            <span>Routes Beheren</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isCreating || editingRouteId ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <Label htmlFor="name" className="text-xs md:text-sm">Naam</Label>
                <Input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-11 touch-target text-sm"
                />
              </div>
              <div>
                <Label htmlFor="description" className="text-xs md:text-sm">Beschrijving</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  className="touch-target text-sm"
                />
              </div>
              <div>
                <Label htmlFor="temporary_note" className="text-xs md:text-sm">Tijdelijke notitie (optioneel)</Label>
                <Textarea
                  id="temporary_note"
                  value={temporaryNote}
                  onChange={(e) => setTemporaryNote(e.target.value)}
                  placeholder="Voeg een tijdelijke notitie toe voor extra uitleg..."
                  className="min-h-[80px] touch-target text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="is_active"
                  checked={isActive}
                  onCheckedChange={setIsActive}
                />
                <Label htmlFor="is_active" className="text-xs md:text-sm">Actief</Label>
              </div>
              <div className="flex flex-col sm:flex-row justify-end gap-2">
                <Button type="button" variant="ghost" onClick={handleCancel} className="w-full sm:w-auto touch-manipulation">
                  Annuleren
                </Button>
                <Button type="submit" disabled={loading} className="w-full sm:w-auto touch-manipulation">
                  {loading ? 'Opslaan...' : 'Opslaan'}
                </Button>
              </div>
            </form>
          ) : (
            <Button onClick={handleCreate} className="bg-green-600 hover:bg-green-700 w-full sm:w-auto touch-manipulation">
              <Plus className="w-4 h-4 mr-2" />
              Nieuwe Route
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        {filteredRoutes.length === 0 && !isCreating && (
          <Card>
            <CardContent className="p-0">
              <EmptyState
                icon={Route}
                title="Geen routes gevonden"
                description="Maak je eerste route aan om te beginnen"
                actionLabel="Nieuwe route"
                onAction={handleCreate}
              />
            </CardContent>
          </Card>
        )}
        
        {filteredRoutes.map((route) => (
          <Card key={route.id} className="card-hover">
            <CardHeader className="pb-3">
              <CardTitle className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-sm md:text-base font-semibold line-clamp-1">{route.name}</span>
                <Badge 
                  variant={route.is_active ? 'default' : 'secondary'} 
                  className="self-start sm:self-center flex-shrink-0 text-xs"
                >
                  {route.is_active ? 'Actief' : 'Inactief'}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground line-clamp-2">{route.description}</p>
              {route.temporary_note && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-200 mb-1">Tijdelijke notitie:</p>
                  <p className="text-sm text-amber-700 dark:text-amber-300 line-clamp-2">{route.temporary_note}</p>
                </div>
              )}
              
              {/* Driver Assignment */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm font-medium">Chauffeur:</span>
                  <span className="text-sm text-muted-foreground truncate">{getDriverName(route.assigned_driver_id)}</span>
                </div>
                <Select 
                  value={route.assigned_driver_id || "none"} 
                  onValueChange={(value) => handleDriverAssignment(route.id, value)}
                >
                  <SelectTrigger className="w-full h-11 touch-target text-sm">
                    <SelectValue placeholder="Kies chauffeur" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" className="min-h-[44px]">Geen chauffeur</SelectItem>
                    {drivers.map((driver) => (
                      <SelectItem key={driver.id} value={driver.id} className="min-h-[44px]">
                        {driver.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleQuickAdd(route.id)}
                  className="w-full sm:w-auto touch-manipulation min-h-[44px]"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Snel Toevoegen
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEdit(route.id)}
                  className="w-full sm:w-auto touch-manipulation min-h-[44px]"
                >
                  <Edit2 className="w-4 h-4 mr-2" />
                  Bewerken
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDelete(route.id)}
                  className="w-full sm:w-auto touch-manipulation min-h-[44px]"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Verwijderen
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Add Dialog */}
      <Dialog open={!!selectedRouteForAdd} onOpenChange={(open) => !open && handleCloseAdd()}>
        <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[85vh] overflow-y-auto p-3 md:p-6">
          <DialogHeader className="pb-2">
            <DialogTitle className="text-base md:text-lg">Snel Toevoegen aan Route</DialogTitle>
          </DialogHeader>
          {selectedRouteForAdd && (
            <AddToRoute
              routeId={selectedRouteForAdd}
              onClose={handleCloseAdd}
              onEntityAdded={handleEntityAdded}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RouteManagement;
