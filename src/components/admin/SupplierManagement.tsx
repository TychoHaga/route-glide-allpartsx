import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { Supplier } from '@/types';
import { Plus, Edit2, Trash2, Package, Calendar as CalendarIcon, Clock, MapPin, Repeat } from 'lucide-react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { logger } from '@/utils/logger';

interface SupplierFormData {
  name: string;
  address: string;
  supplier_number: string;
  contact: string;
  search_aliases: string;
  is_active: boolean;
}

interface SupplierSchedule {
  id: string;
  supplier_name: string;
  supplier_contact: string;
  pickup_address: string;
  route_id: string;
  days_of_week: number[];
  is_active: boolean;
  start_date: string;
  end_date: string | null;
  pickup_time: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  supplier_id: string | null;
}

interface SupplierManagementProps {
  companyId?: string;
}

const SupplierManagement = ({ companyId }: SupplierManagementProps) => {
  const { suppliers, routes, addSupplier, updateSupplier, deleteSupplier } = useSupabaseData();
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  
  // Filter data by companyId if provided
  const filteredSuppliers = companyId ? suppliers.filter(s => s.company_id === companyId) : suppliers;
  const filteredRoutes = companyId ? routes.filter(r => r.company_id === companyId) : routes;
  
  // Regular supplier states
  const [isAddingSupplier, setIsAddingSupplier] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierFormData, setSupplierFormData] = useState<SupplierFormData>({
    name: '',
    address: '',
    supplier_number: '',
    contact: '',
    search_aliases: '',
    is_active: true
  });

  // Schedule states
  const [schedules, setSchedules] = useState<SupplierSchedule[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(true);
  const [isAddingSchedule, setIsAddingSchedule] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<SupplierSchedule | null>(null);
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [scheduleFormData, setScheduleFormData] = useState({
    supplier_name: '',
    supplier_contact: '',
    pickup_address: '',
    route_id: '',
    days_of_week: [] as number[],
    pickup_time: '08:00',
    notes: '',
    is_active: true
  });

  const daysOfWeek = [
    { value: 1, label: 'Maandag', short: 'Ma' },
    { value: 2, label: 'Dinsdag', short: 'Di' },
    { value: 3, label: 'Woensdag', short: 'Wo' },
    { value: 4, label: 'Donderdag', short: 'Do' },
    { value: 5, label: 'Vrijdag', short: 'Vr' },
    { value: 6, label: 'Zaterdag', short: 'Za' },
    { value: 0, label: 'Zondag', short: 'Zo' }
  ];

  const loadSchedules = async () => {
    try {
      const { data, error } = await supabase
        .from('supplier_recurring_schedules')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSchedules(data || []);
    } catch (error) {
      console.error('Error loading schedules:', error);
      toast({
        title: 'Fout',
        description: 'Kon schema\'s niet laden.',
        variant: 'destructive'
      });
    } finally {
      setIsLoadingSchedules(false);
    }
  };

  useEffect(() => {
    loadSchedules();
  }, []);

  // Regular supplier functions
  const resetSupplierForm = () => {
    setSupplierFormData({
      name: '',
      address: '',
      supplier_number: '',
      contact: '',
      search_aliases: '',
      is_active: true
    });
    setIsAddingSupplier(false);
    setEditingSupplier(null);
  };

  const handleSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingSupplier) {
      await updateSupplier(editingSupplier.id, supplierFormData);
    } else {
      await addSupplier(supplierFormData, companyId);
    }
    
    resetSupplierForm();
  };

  const handleSupplierEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setSupplierFormData({
      name: supplier.name,
      address: supplier.address,
      supplier_number: supplier.supplier_number,
      contact: supplier.contact || '',
      search_aliases: supplier.search_aliases || '',
      is_active: supplier.is_active
    });
    setIsAddingSupplier(true);
  };

  const handleSupplierDelete = async (supplier: Supplier) => {
    if (confirm(`Weet je zeker dat je leverancier "${supplier.name}" wilt verwijderen?`)) {
      await deleteSupplier(supplier.id);
    }
  };

  // Schedule functions
  const resetScheduleForm = () => {
    setScheduleFormData({
      supplier_name: '',
      supplier_contact: '',
      pickup_address: '',
      route_id: '',
      days_of_week: [],
      pickup_time: '08:00',
      notes: '',
      is_active: true
    });
    setStartDate(undefined);
    setEndDate(undefined);
    setIsAddingSchedule(false);
    setEditingSchedule(null);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!scheduleFormData.supplier_name || !scheduleFormData.pickup_address || !scheduleFormData.route_id || scheduleFormData.days_of_week.length === 0) {
      toast({
        title: 'Fout',
        description: 'Vul alle verplichte velden in en selecteer minimaal één dag.',
        variant: 'destructive'
      });
      return;
    }

    if (!startDate) {
      toast({
        title: 'Fout',
        description: 'Selecteer een startdatum.',
        variant: 'destructive'
      });
      return;
    }

    if (!user?.company_id) {
      toast({
        title: 'Fout',
        description: 'Bedrijfs-ID niet gevonden',
        variant: 'destructive'
      });
      return;
    }

    try {
      // Find or create supplier
      let supplierId: string | null = null;
      
      // Check if supplier already exists
      const { data: existingSuppliers, error: supplierSearchError } = await supabase
        .from('suppliers')
        .select('id')
        .eq('company_id', user.company_id)
        .eq('name', scheduleFormData.supplier_name)
        .eq('address', scheduleFormData.pickup_address)
        .limit(1);

      if (supplierSearchError) throw supplierSearchError;

      if (existingSuppliers && existingSuppliers.length > 0) {
        supplierId = existingSuppliers[0].id;
        logger.log('✅ Found existing supplier:', supplierId);
      } else {
        // Create new supplier
        const supplierNumber = `SUP-${Date.now().toString().slice(-6)}`;
        const { data: newSupplier, error: supplierCreateError } = await supabase
          .from('suppliers')
          .insert([{
            company_id: user.company_id,
            name: scheduleFormData.supplier_name,
            address: scheduleFormData.pickup_address,
            contact: scheduleFormData.supplier_contact || null,
            supplier_number: supplierNumber,
            is_active: true
          }])
          .select()
          .single();

        if (supplierCreateError) throw supplierCreateError;
        supplierId = newSupplier.id;
        logger.log('✅ Created new supplier:', supplierId);
      }

      // Link supplier to route via route_suppliers
      const { error: linkError } = await supabase
        .from('route_suppliers')
        .upsert({
          route_id: scheduleFormData.route_id,
          supplier_id: supplierId
        }, {
          onConflict: 'route_id,supplier_id'
        });

      if (linkError) throw linkError;

      const scheduleData = {
        ...scheduleFormData,
        company_id: user.company_id,
        supplier_id: supplierId,
        start_date: format(startDate, 'yyyy-MM-dd'),
        end_date: endDate ? format(endDate, 'yyyy-MM-dd') : null,
      };

      if (editingSchedule) {
        const { error } = await supabase
          .from('supplier_recurring_schedules')
          .update(scheduleData)
          .eq('id', editingSchedule.id);

        if (error) throw error;

        toast({
          title: 'Schema bijgewerkt',
          description: 'Leverancier automatisch gekoppeld aan route en zichtbaar in route view.'
        });
      } else {
        const { error } = await supabase
          .from('supplier_recurring_schedules')
          .insert([scheduleData]);

        if (error) throw error;

        toast({
          title: 'Schema aangemaakt',
          description: 'Leverancier automatisch gekoppeld aan route en zichtbaar in route view.'
        });
      }

      resetScheduleForm();
      loadSchedules();
    } catch (error) {
      console.error('Error saving schedule:', error);
      toast({
        title: 'Fout',
        description: 'Er is een fout opgetreden bij het opslaan.',
        variant: 'destructive'
      });
    }
  };

  const handleScheduleEdit = (schedule: SupplierSchedule) => {
    setEditingSchedule(schedule);
    setScheduleFormData({
      supplier_name: schedule.supplier_name,
      supplier_contact: schedule.supplier_contact || '',
      pickup_address: schedule.pickup_address,
      route_id: schedule.route_id,
      days_of_week: schedule.days_of_week,
      pickup_time: schedule.pickup_time,
      notes: schedule.notes || '',
      is_active: schedule.is_active
    });
    setStartDate(new Date(schedule.start_date));
    setEndDate(schedule.end_date ? new Date(schedule.end_date) : undefined);
    setIsAddingSchedule(true);
  };

  const handleScheduleDelete = async (scheduleId: string) => {
    if (!confirm('Weet je zeker dat je dit schema wilt verwijderen?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('supplier_recurring_schedules')
        .delete()
        .eq('id', scheduleId);

      if (error) throw error;

      toast({
        title: 'Schema verwijderd',
        description: 'Het schema is succesvol verwijderd.'
      });

      loadSchedules();
    } catch (error) {
      console.error('Error deleting schedule:', error);
      toast({
        title: 'Fout',
        description: 'Kon het schema niet verwijderen.',
        variant: 'destructive'
      });
    }
  };

  const toggleDayOfWeek = (dayValue: number) => {
    setScheduleFormData(prev => ({
      ...prev,
      days_of_week: prev.days_of_week.includes(dayValue)
        ? prev.days_of_week.filter(d => d !== dayValue)
        : [...prev.days_of_week, dayValue]
    }));
  };

  const getRouteName = (routeId: string) => {
    const route = routes.find(r => r.id === routeId);
    return route ? route.name : 'Onbekende route';
  };

  const getDayNames = (dayNumbers: number[]) => {
    return dayNumbers
      .sort()
      .map(num => daysOfWeek.find(d => d.value === num)?.short)
      .filter(Boolean)
      .join(', ');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-foreground">Leveranciers</h2>
      </div>

      <Tabs defaultValue="regular" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="regular" className="flex items-center space-x-2">
            <Package className="w-4 h-4" />
            <span>Leveranciers</span>
          </TabsTrigger>
          <TabsTrigger value="schedules" className="flex items-center space-x-2">
            <Repeat className="w-4 h-4" />
            <span>Terugkerende Schema's</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="regular" className="mt-6 space-y-6">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">Beheer leveranciers voor eenmalige ophaalacties</p>
            <Button 
              onClick={() => setIsAddingSupplier(true)}
              className="bg-orange-600 hover:bg-orange-700"
              size="sm"
            >
              <Plus className="w-4 h-4 mr-2" />
              Leverancier Toevoegen
            </Button>
          </div>

          {isAddingSupplier && (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center">
                  <Package className="w-5 h-5 mr-2" />
                  {editingSupplier ? 'Leverancier Bewerken' : 'Nieuwe Leverancier Toevoegen'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSupplierSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="name">Leveranciersnaam</Label>
                      <Input
                        id="name"
                        value={supplierFormData.name}
                        onChange={(e) => setSupplierFormData({...supplierFormData, name: e.target.value})}
                        required
                        placeholder="bijv. Onderdelen Groothandel B.V."
                      />
                    </div>
                    <div>
                      <Label htmlFor="supplier_number">Leveranciernummer</Label>
                      <Input
                        id="supplier_number"
                        value={supplierFormData.supplier_number}
                        onChange={(e) => setSupplierFormData({...supplierFormData, supplier_number: e.target.value})}
                        required
                        placeholder="bijv. LEV001"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <Label htmlFor="address">Adres</Label>
                    <Input
                      id="address"
                      value={supplierFormData.address}
                      onChange={(e) => setSupplierFormData({...supplierFormData, address: e.target.value})}
                      required
                      placeholder="bijv. Industrieweg 123, 1234 AB Rotterdam"
                    />
                  </div>

                  <div>
                    <Label htmlFor="contact">Contactpersoon</Label>
                    <Input
                      id="contact"
                      value={supplierFormData.contact}
                      onChange={(e) => setSupplierFormData({...supplierFormData, contact: e.target.value})}
                      placeholder="bijv. Jan de Vries"
                    />
                  </div>

                  <div>
                    <Label htmlFor="search_aliases">Zoektermen / Afkortingen</Label>
                    <Input
                      id="search_aliases"
                      value={supplierFormData.search_aliases}
                      onChange={(e) => setSupplierFormData({...supplierFormData, search_aliases: e.target.value})}
                      placeholder="bijv. OGH, groothandel, parts"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Extra zoektermen gescheiden door komma's
                    </p>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Switch
                      id="is_active"
                      checked={supplierFormData.is_active}
                      onCheckedChange={(checked) => setSupplierFormData({...supplierFormData, is_active: checked})}
                    />
                    <Label htmlFor="is_active">Leverancier actief</Label>
                  </div>
                  
                  <div className="flex space-x-2">
                    <Button type="submit" className="bg-green-600 hover:bg-green-700" size="sm">
                      {editingSupplier ? 'Bijwerken' : 'Toevoegen'}
                    </Button>
                    <Button type="button" variant="outline" onClick={resetSupplierForm} size="sm">
                      Annuleren
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredSuppliers.map((supplier) => (
              <Card key={supplier.id} className="p-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <Package className="w-4 h-4 text-orange-600" />
                        <h3 className="font-semibold text-foreground">{supplier.name}</h3>
                        <Badge variant={supplier.is_active ? "default" : "secondary"} className="text-xs">
                          {supplier.is_active ? 'Actief' : 'Inactief'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-1">{supplier.address}</p>
                      <p className="text-xs text-gray-500">#{supplier.supplier_number}</p>
                      {supplier.contact && (
                        <p className="text-xs text-gray-500">Contact: {supplier.contact}</p>
                      )}
                    </div>
                    <div className="flex space-x-1">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleSupplierEdit(supplier)}
                        className="text-xs px-2 py-1 h-auto"
                      >
                        <Edit2 className="w-3 h-3" />
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleSupplierDelete(supplier)}
                        className="text-red-600 hover:text-red-700 text-xs px-2 py-1 h-auto"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {suppliers.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">Nog geen leveranciers aangemaakt</p>
                <p className="text-gray-400">Voeg je eerste leverancier toe om te beginnen</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="schedules" className="mt-6 space-y-6">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-600">Beheer terugkerende ophaalschema's voor leveranciers</p>
            <Button onClick={() => setIsAddingSchedule(true)} className="bg-orange-600 hover:bg-orange-700">
              <Plus className="w-4 h-4 mr-2" />
              Schema Toevoegen
            </Button>
          </div>

          {isAddingSchedule && (
            <Card>
              <CardHeader>
                <CardTitle>
                  {editingSchedule ? 'Schema Bewerken' : 'Nieuw Leverancier Schema'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleScheduleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="supplier_name">Leverancier naam *</Label>
                      <Input
                        id="supplier_name"
                        value={scheduleFormData.supplier_name}
                        onChange={(e) => setScheduleFormData({...scheduleFormData, supplier_name: e.target.value})}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="supplier_contact">Contactpersoon</Label>
                      <Input
                        id="supplier_contact"
                        value={scheduleFormData.supplier_contact}
                        onChange={(e) => setScheduleFormData({...scheduleFormData, supplier_contact: e.target.value})}
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="pickup_address">Ophaaladres *</Label>
                    <Input
                      id="pickup_address"
                      value={scheduleFormData.pickup_address}
                      onChange={(e) => setScheduleFormData({...scheduleFormData, pickup_address: e.target.value})}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="route_id">Route *</Label>
                      <Select value={scheduleFormData.route_id} onValueChange={(value) => setScheduleFormData({...scheduleFormData, route_id: value})}>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecteer route" />
                        </SelectTrigger>
                        <SelectContent>
                          {routes.filter(r => r.is_active).map((route) => (
                            <SelectItem key={route.id} value={route.id}>
                              {route.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="pickup_time">Ophaaltijd</Label>
                      <Input
                        id="pickup_time"
                        type="time"
                        value={scheduleFormData.pickup_time}
                        onChange={(e) => setScheduleFormData({...scheduleFormData, pickup_time: e.target.value})}
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Dagen van de week *</Label>
                    <div className="grid grid-cols-7 gap-2 mt-2">
                      {daysOfWeek.map((day) => (
                        <div key={day.value} className="flex items-center space-x-2">
                          <Checkbox
                            id={`day-${day.value}`}
                            checked={scheduleFormData.days_of_week.includes(day.value)}
                            onCheckedChange={() => toggleDayOfWeek(day.value)}
                          />
                          <Label htmlFor={`day-${day.value}`} className="text-sm font-medium">
                            {day.short}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Startdatum *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !startDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {startDate ? format(startDate, "PPP", { locale: nl }) : <span>Kies startdatum</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={startDate}
                            onSelect={setStartDate}
                            initialFocus
                            className={cn("p-3 pointer-events-auto")}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div>
                      <Label>Einddatum (optioneel)</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !endDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {endDate ? format(endDate, "PPP", { locale: nl }) : <span>Kies einddatum</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={endDate}
                            onSelect={setEndDate}
                            initialFocus
                            className={cn("p-3 pointer-events-auto")}
                            disabled={(date) => startDate ? date < startDate : false}
                          />
                        </PopoverContent>
                      </Popover>
                      {endDate && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEndDate(undefined)}
                          className="mt-1"
                        >
                          Einddatum wissen
                        </Button>
                      )}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="notes">Notities</Label>
                    <Textarea
                      id="notes"
                      value={scheduleFormData.notes}
                      onChange={(e) => setScheduleFormData({...scheduleFormData, notes: e.target.value})}
                      rows={3}
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      id="is_active"
                      checked={scheduleFormData.is_active}
                      onCheckedChange={(checked) => setScheduleFormData({...scheduleFormData, is_active: checked})}
                    />
                    <Label htmlFor="is_active">Schema actief</Label>
                  </div>

                  <div className="flex space-x-2">
                    <Button type="submit" className="bg-green-600 hover:bg-green-700">
                      {editingSchedule ? 'Bijwerken' : 'Toevoegen'}
                    </Button>
                    <Button type="button" variant="outline" onClick={resetScheduleForm}>
                      Annuleren
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {isLoadingSchedules ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="grid gap-4">
              {schedules.map((schedule) => (
                <Card key={schedule.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center space-x-3">
                          <h3 className="font-semibold text-lg">{schedule.supplier_name}</h3>
                          <Badge variant={schedule.is_active ? 'default' : 'secondary'}>
                            {schedule.is_active ? 'Actief' : 'Inactief'}
                          </Badge>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-muted-foreground">
                          <div className="flex items-center space-x-2">
                            <MapPin className="w-4 h-4" />
                            <span>{schedule.pickup_address}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Clock className="w-4 h-4" />
                            <span>{schedule.pickup_time}</span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2 text-sm">
                          <span className="font-medium">Route:</span>
                          <span>{getRouteName(schedule.route_id)}</span>
                        </div>

                        <div className="flex items-center space-x-2 text-sm">
                          <span className="font-medium">Dagen:</span>
                          <span>{getDayNames(schedule.days_of_week)}</span>
                        </div>

                        <div className="flex items-center space-x-2 text-sm">
                          <CalendarIcon className="w-4 h-4" />
                          <span>
                            {format(new Date(schedule.start_date), 'dd MMM yyyy', { locale: nl })}
                            {schedule.end_date && ` - ${format(new Date(schedule.end_date), 'dd MMM yyyy', { locale: nl })}`}
                          </span>
                        </div>

                        {schedule.notes && (
                          <div className="bg-muted p-2 rounded text-sm">
                            <strong>Notities:</strong> {schedule.notes}
                          </div>
                        )}
                      </div>

                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleScheduleEdit(schedule)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleScheduleDelete(schedule.id)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {schedules.length === 0 && (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Repeat className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 text-lg">Nog geen schema's aangemaakt</p>
                    <p className="text-gray-400">Voeg je eerste leverancier schema toe om te beginnen</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SupplierManagement;