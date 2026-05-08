import React, { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { Search, Edit2, Trash2, Plus, Download, Upload, FileText, ChevronDown, History, Users } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Checkbox } from '@/components/ui/checkbox';
import { CustomerHistory } from '@/components/driver/CustomerHistory';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from '@/hooks/use-toast';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';

// Customer validation schema
const customerSchema = z.object({
  name: z.string().trim().min(1, 'Naam is verplicht').max(200, 'Naam mag maximaal 200 karakters zijn'),
  customer_number: z.string().trim().min(1, 'Klantnummer is verplicht').max(50, 'Klantnummer mag maximaal 50 karakters zijn'),
  address: z.string().trim().min(1, 'Adres is verplicht').max(500, 'Adres mag maximaal 500 karakters zijn'),
  barcode: z.string().trim().max(100, 'Barcode mag maximaal 100 karakters zijn').optional(),
  importance_score: z.number().min(1).max(100).optional(),
  is_active: z.boolean().optional()
});

const dayTranslations: Record<string, string> = {
  monday: 'Ma',
  tuesday: 'Di',
  wednesday: 'Wo',
  thursday: 'Do',
  friday: 'Vr',
  saturday: 'Za',
  sunday: 'Zo'
};

interface CustomerManagementProps {
  companyId?: string; // Optional: for super admin to filter by company
}

const CustomerManagement = ({ companyId }: CustomerManagementProps) => {
  const { customers: allCustomers, addCustomer, updateCustomer, deleteCustomer, routes } = useSupabaseData();
  const { user } = useSimpleAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [editingCustomer, setEditingCustomer] = useState<any>(null);
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [expandedCustomers, setExpandedCustomers] = useState<Set<string>>(new Set());
  const [selectedRoutes, setSelectedRoutes] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState<{
    name: string;
    address: string;
    customer_number: string;
    barcode: string;
    importance_score: number | null;
    is_active: boolean;
    search_aliases: string;
    opening_hours: Record<string, boolean>;
  }>({
    name: '',
    address: '',
    customer_number: '',
    barcode: '',
    importance_score: 50,
    is_active: true,
    search_aliases: '',
    opening_hours: {
      monday: true,
      tuesday: true,
      wednesday: true,
      thursday: true,
      friday: true,
      saturday: false,
      sunday: false
    }
  });

  // Filter customers based on selected company for super admin
  const customers = companyId 
    ? allCustomers.filter(c => c.company_id === companyId)
    : allCustomers;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    logger.log('Form submitted with data:', formData);
    logger.log('editingCustomer:', editingCustomer);
    
    try {
      if (editingCustomer) {
        logger.log('Updating customer...');
        await updateCustomer(editingCustomer.id, formData);
        toast({
          title: "Klant bijgewerkt",
          description: "De klant is succesvol bijgewerkt.",
        });
        setEditingCustomer(null);
      } else {
        logger.log('Adding new customer...');
        const newCustomer = await addCustomer(formData, companyId);
        
        // Grant driver access for selected routes (without adding as permanent stop)
        if (selectedRoutes.length > 0 && newCustomer?.id) {
          const effectiveCompanyId = companyId || user?.company_id;
          
          // Find all drivers assigned to these routes (permanent + daily)
          const today = new Date().toISOString().split('T')[0];
          const [routesRes, dailyRes] = await Promise.all([
            supabase.from('routes').select('id, assigned_driver_id').in('id', selectedRoutes),
            supabase.from('daily_driver_assignments').select('route_id, assigned_driver_id').in('route_id', selectedRoutes).eq('assignment_date', today),
          ]);
          
          const driverIds = new Set<string>();
          (routesRes.data || []).forEach(r => { if (r.assigned_driver_id) driverIds.add(r.assigned_driver_id); });
          (dailyRes.data || []).forEach(d => { if (d.assigned_driver_id) driverIds.add(d.assigned_driver_id); });
          
          if (driverIds.size > 0 && effectiveCompanyId) {
            await Promise.all(
              Array.from(driverIds).map(driverId =>
                supabase.from('driver_customer_access').upsert({
                  driver_id: driverId,
                  customer_id: newCustomer.id,
                  company_id: effectiveCompanyId,
                }, { onConflict: 'driver_id,customer_id' }).select()
              )
            );
          }
          
          toast({
            title: "Klant toegevoegd",
            description: `Klant toegevoegd. Chauffeurs op ${selectedRoutes.length} route(s) hebben toegang om deze klant toe te voegen.`,
          });
        } else {
          toast({
            title: "Klant toegevoegd",
            description: "De klant is succesvol toegevoegd.",
          });
        }
        setIsAddingCustomer(false);
      }
      
      logger.log('Customer operation completed successfully');
      
      setSelectedRoutes([]);
      setFormData({
        name: '',
        address: '',
        customer_number: '',
        barcode: '',
        importance_score: 50,
        is_active: true,
        search_aliases: '',
        opening_hours: {
          monday: true,
          tuesday: true,
          wednesday: true,
          thursday: true,
          friday: true,
          saturday: false,
          sunday: false
        }
      });
    } catch (error) {
      console.error('Error in handleSubmit:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Weet je zeker dat je deze klant wilt verwijderen?')) {
      await deleteCustomer(id);
    }
  };

  const downloadCSVTemplate = () => {
    const csvContent = "name,customer_number,address,barcode,importance_score,route,driver_email\nVoorbeeld Klant,K001,Voorbeeldstraat 123,123456789,75,Route Noord,chauffeur@example.com\n";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', 'klanten_template.csv');
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const exportCustomersToCSV = async () => {
    if (customers.length === 0) {
      toast({
        title: "Fout",
        description: 'Geen klanten om te exporteren',
        variant: "destructive",
      });
      return;
    }

    // Fetch driver access data to include driver emails
    const { data: accessData } = await supabase
      .from('driver_customer_access')
      .select('customer_id, driver_id');

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, email');

    const driverEmailMap = new Map<string, string>();
    accessData?.forEach(access => {
      const driverProfile = profiles?.find(p => p.id === access.driver_id);
      if (driverProfile) {
        driverEmailMap.set(access.customer_id, driverProfile.email);
      }
    });

    const csvContent = [
      'name,customer_number,address,barcode,importance_score,route,driver_email',
      ...customers.map(customer => 
        `"${customer.name}","${customer.customer_number}","${customer.address}","${customer.barcode || ''}",${customer.importance_score || 50},"","${driverEmailMap.get(customer.id) || ''}"`
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', 'klanten_export.csv');
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast({
        title: "Succes",
        description: 'Klanten geëxporteerd naar CSV',
      });
    }
  };

  // Helper function to properly parse CSV lines
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // Handle escaped quotes
          current += '"';
          i++; // Skip next quote
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        // End of field
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    
    // Don't forget the last field
    result.push(current.trim());
    return result;
  };

  const handleCSVImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!user?.company_id) {
      toast({
        title: "Fout",
        description: 'Je moet ingelogd zijn en aan een bedrijf gekoppeld zijn om klanten te importeren',
        variant: "destructive",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        logger.log('Starting CSV import process...');
        const csv = e.target?.result as string;
        const lines = csv.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
          toast({
            title: "Fout",
            description: 'CSV bestand moet een header rij en minimaal één data rij bevatten',
            variant: "destructive",
          });
          return;
        }
        
        const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim());
        
        // Check required columns
        const requiredColumns = ['name', 'customer_number', 'address'];
        const missingColumns = requiredColumns.filter(col => !headers.includes(col));
        
        if (missingColumns.length > 0) {
          toast({
            title: "Fout", 
            description: `CSV bestand mist vereiste kolommen: ${missingColumns.join(', ')}`,
            variant: "destructive",
          });
          return;
        }

        // Pre-fetch all drivers for email lookup
        const { data: driverProfiles } = await supabase
          .from('profiles')
          .select('id, email, company_id')
          .eq('company_id', user.company_id);

        const { data: userRoles } = await supabase
          .from('user_roles')
          .select('user_id, role');

        const drivers = driverProfiles?.filter(profile =>
          userRoles?.some(ur => ur.user_id === profile.id && ur.role === 'driver')
        ) || [];

        const driverEmailToIdMap = new Map(
          drivers.map(d => [d.email.toLowerCase(), d.id])
        );

        let successCount = 0;
        let errorCount = 0;
        const errors: string[] = [];

        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;

          try {
            const values = parseCSVLine(line);
            
            if (values.length !== headers.length) {
              errors.push(`Rij ${i + 1}: Verkeerd aantal kolommen (verwacht ${headers.length}, kreeg ${values.length})`);
              errorCount++;
              continue;
            }
            
            const nameIndex = headers.indexOf('name');
            const customerNumberIndex = headers.indexOf('customer_number');
            const addressIndex = headers.indexOf('address');
            const barcodeIndex = headers.indexOf('barcode');
            const importanceScoreIndex = headers.indexOf('importance_score');
            const routeIndex = headers.indexOf('route');
            const driverEmailIndex = headers.indexOf('driver_email');
            
            // Parse importance score safely
            let importanceScore = 50;
            if (importanceScoreIndex >= 0 && values[importanceScoreIndex]?.trim()) {
              const parsed = parseInt(values[importanceScoreIndex].trim());
              if (!isNaN(parsed) && parsed >= 1 && parsed <= 100) {
                importanceScore = parsed;
              }
            }

            // Get driver ID from email if provided
            let driverId: string | null = null;
            if (driverEmailIndex >= 0 && values[driverEmailIndex]?.trim()) {
              const driverEmail = values[driverEmailIndex].trim().toLowerCase();
              driverId = driverEmailToIdMap.get(driverEmail) || null;
              if (!driverId && driverEmail) {
                errors.push(`Rij ${i + 1}: Chauffeur met email "${driverEmail}" niet gevonden`);
              }
            }

            // Get route ID from route name if provided
            let routeId: string | null = null;
            if (routeIndex >= 0 && values[routeIndex]?.trim()) {
              const routeName = values[routeIndex].trim();
              const matchedRoute = routes.find(r => 
                r.name.toLowerCase() === routeName.toLowerCase()
              );
              if (matchedRoute) {
                routeId = matchedRoute.id;
              } else if (routeName) {
                errors.push(`Rij ${i + 1}: Route "${routeName}" niet gevonden`);
              }
            }

            const customerData = {
              name: values[nameIndex]?.trim() || '',
              customer_number: values[customerNumberIndex]?.trim() || '',
              address: values[addressIndex]?.trim() || '',
              barcode: barcodeIndex >= 0 ? (values[barcodeIndex]?.trim() || '') : '',
              importance_score: importanceScore,
              is_active: true
            };

            // Validate with zod
            const validationResult = customerSchema.safeParse(customerData);
            
            if (!validationResult.success) {
              const errorMessages = validationResult.error.errors.map(e => e.message).join(', ');
              errors.push(`Rij ${i + 1}: ${errorMessages}`);
              errorCount++;
              continue;
            }

            // Type-safe validated data
            const validatedData = {
              name: validationResult.data.name,
              customer_number: validationResult.data.customer_number,
              address: validationResult.data.address,
              barcode: validationResult.data.barcode || '',
              importance_score: validationResult.data.importance_score || 50,
              is_active: validationResult.data.is_active ?? true
            };

            await addCustomer(validatedData, companyId);
            logger.log('Successfully added customer:', customerData.name);

            // Get the customer ID from database to link route and driver
            // Wait a bit for database triggers to complete
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const { data: newCustomer } = await supabase
              .from('customers')
              .select('id')
              .eq('customer_number', validatedData.customer_number)
              .eq('company_id', user.company_id)
              .single();

            if (newCustomer) {
              // Link to route if provided
              if (routeId) {
                await supabase
                  .from('route_customers')
                  .insert({
                    customer_id: newCustomer.id,
                    route_id: routeId,
                  });
              }

              // If driver was specified and found, create driver_customer_access
              if (driverId && user?.id) {
                await supabase
                  .from('driver_customer_access')
                  .insert({
                    driver_id: driverId,
                    customer_id: newCustomer.id,
                    company_id: user.company_id,
                    granted_by: user.id
                  });
              }
            }

            successCount++;
            
            // Small delay to prevent rate limiting
            if (i % 5 === 0) {
              await new Promise(resolve => setTimeout(resolve, 100));
            }
          } catch (error) {
            console.error('Fout bij toevoegen klant:', error);
            errors.push(`Rij ${i + 1}: ${error instanceof Error ? error.message : 'Onbekende fout'}`);
            errorCount++;
          }
        }

        // Show results
        if (successCount > 0) {
          toast({
            title: "Succes",
            description: `${successCount} klanten succesvol geïmporteerd${errorCount > 0 ? `, ${errorCount} fouten` : ''}`,
          });
        }
        
        if (errorCount > 0) {
          logger.log('Import errors:', errors);
          if (successCount === 0) {
            toast({
              title: "Fout",
              description: `Geen klanten konden worden geïmporteerd. ${errorCount} fouten gevonden. Check de console voor details.`,
              variant: "destructive",
            });
          } else if (errors.length > 0) {
            // Show some errors in a second toast
            toast({
              title: "Waarschuwingen",
              description: errors.slice(0, 3).join('; ') + (errors.length > 3 ? '...' : ''),
              variant: "default",
            });
          }
        }
        
      } catch (error) {
        console.error('CSV import fout:', error);
        toast({
          title: "Fout",
          description: error instanceof Error ? error.message : 'Fout bij het lezen van het CSV bestand',
          variant: "destructive",
        });
      }
    };

    reader.readAsText(file, 'UTF-8');
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.customer_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (customer.search_aliases && customer.search_aliases.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <h2 className="text-xl sm:text-2xl font-bold text-foreground truncate">Klantenbeheer</h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="file"
            accept=".csv"
            onChange={handleCSVImport}
            ref={fileInputRef}
            className="hidden"
          />
          
          <Button 
            onClick={downloadCSVTemplate}
            variant="outline"
            className="w-full sm:w-auto flex-shrink-0 touch-manipulation"
          >
            <FileText className="w-4 h-4 mr-2" />
            Download Template
          </Button>
          
          <Button 
            onClick={() => fileInputRef.current?.click()}
            variant="outline"
            className="w-full sm:w-auto flex-shrink-0 touch-manipulation"
          >
            <Upload className="w-4 h-4 mr-2" />
            Import CSV
          </Button>
          
          <Button 
            onClick={exportCustomersToCSV}
            variant="outline"
            className="w-full sm:w-auto flex-shrink-0 touch-manipulation"
          >
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          
          <Button 
            onClick={() => {
              logger.log('Klant toevoegen knop geklikt');
              setIsAddingCustomer(true);
              logger.log('isAddingCustomer set to true');
            }}
            className="bg-primary hover:bg-primary/90 w-full sm:w-auto flex-shrink-0 touch-manipulation"
          >
            <Plus className="w-4 h-4 mr-2" />
            Klant Toevoegen
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          placeholder="Zoek klanten..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 h-11"
        />
      </div>

      {(isAddingCustomer || editingCustomer) && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editingCustomer ? 'Klant Bewerken' : 'Nieuwe Klant Toevoegen'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Klantnaam</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                    className="h-11"
                  />
                </div>
                <div>
                  <Label htmlFor="customer_number">Klantnummer</Label>
                  <Input
                    id="customer_number"
                    value={formData.customer_number}
                    onChange={(e) => setFormData({...formData, customer_number: e.target.value})}
                    required
                    className="h-11"
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="address">Adres</Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({...formData, address: e.target.value})}
                  required
                  className="h-11"
                />
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="barcode">Barcode</Label>
                  <Input
                    id="barcode"
                    value={formData.barcode}
                    onChange={(e) => setFormData({...formData, barcode: e.target.value})}
                    className="h-11"
                  />
                </div>
                <div>
                  <Label htmlFor="importance_score">Belangrijkheidscore (1-100)</Label>
                  <Input
                    id="importance_score"
                    type="number"
                    min="1"
                    max="100"
                    value={formData.importance_score}
                    onChange={(e) => setFormData({...formData, importance_score: parseInt(e.target.value)})}
                    className="h-11"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="search_aliases">Zoektermen / Afkortingen</Label>
                <Input
                  id="search_aliases"
                  value={formData.search_aliases}
                  onChange={(e) => setFormData({...formData, search_aliases: e.target.value})}
                  placeholder="bijv. AH, Albert Heijn, supermarkt"
                  className="h-11"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Extra zoektermen gescheiden door komma's, bijv. afkortingen of alternatieve namen
                </p>
              </div>
              
              {!editingCustomer && (
                <div>
                  <Label htmlFor="routes">Route koppelen (optioneel)</Label>
                  <Select 
                    value={selectedRoutes[0] || "none"} 
                    onValueChange={(value) => {
                      if (value === "none") {
                        setSelectedRoutes([]);
                      } else {
                        setSelectedRoutes([value]);
                      }
                    }}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Selecteer route..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Geen route</SelectItem>
                      {routes
                        .filter(r => !companyId || r.company_id === companyId)
                        .map(route => (
                          <SelectItem key={route.id} value={route.id}>
                            {route.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground mt-1">
                    Chauffeurs krijgen toegang om deze klant toe te voegen aan hun route (niet als vaste stop)
                  </p>
                </div>
              )}
              
              <div className="md:col-span-2">
                <Label>Openingstijden</Label>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-3 mt-2">
                  {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                    <label key={day} className="flex flex-col items-center gap-2 cursor-pointer touch-manipulation p-2 rounded hover:bg-muted">
                      <Checkbox
                        checked={formData.opening_hours?.[day as keyof typeof formData.opening_hours] ?? true}
                        onCheckedChange={(checked) => setFormData({
                          ...formData,
                          opening_hours: {
                            ...formData.opening_hours,
                            [day]: checked === true
                          }
                        })}
                        className="h-5 w-5"
                      />
                      <span className="text-xs font-medium">{dayTranslations[day]}</span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Vink aan op welke dagen de klant open is
                </p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2">
                <Button type="submit" className="bg-green-600 hover:bg-green-700 w-full sm:w-auto touch-manipulation">
                  {editingCustomer ? 'Bijwerken' : 'Toevoegen'}
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setIsAddingCustomer(false);
                    setEditingCustomer(null);
                    setFormData({
                      name: '',
                      address: '',
                      customer_number: '',
                      barcode: '',
                      importance_score: 50,
                      is_active: true,
                      search_aliases: '',
                      opening_hours: {
                        monday: true,
                        tuesday: true,
                        wednesday: true,
                        thursday: true,
                        friday: true,
                        saturday: false,
                        sunday: false
                      }
                    });
                  }}
                >
                  Annuleren
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Desktop table view */}
      <div className="hidden lg:block border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-3 font-medium">Naam</th>
              <th className="text-left p-3 font-medium">Klantnr</th>
              <th className="text-left p-3 font-medium">Adres</th>
              <th className="text-center p-3 font-medium">Score</th>
              <th className="text-center p-3 font-medium">Status</th>
              <th className="text-right p-3 font-medium">Acties</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredCustomers.map((customer) => {
              const isExpanded = expandedCustomers.has(customer.id);
              return (
                <React.Fragment key={customer.id}>
                  <tr className="hover:bg-muted/30 transition-colors">
                    <td className="p-3 font-medium">{customer.name}</td>
                    <td className="p-3 text-muted-foreground">#{customer.customer_number}</td>
                    <td className="p-3 text-muted-foreground max-w-[280px] truncate">{customer.address}</td>
                    <td className="p-3 text-center">
                      <Badge variant="outline" className="text-xs px-1.5 py-0">
                        {customer.importance_score}
                      </Badge>
                    </td>
                    <td className="p-3 text-center">
                      <Badge variant={customer.is_active ? 'default' : 'secondary'} className="text-xs">
                        {customer.is_active ? 'Actief' : 'Inactief'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0"
                          onClick={() => {
                            const newExpanded = new Set(expandedCustomers);
                            isExpanded ? newExpanded.delete(customer.id) : newExpanded.add(customer.id);
                            setExpandedCustomers(newExpanded);
                          }}>
                          <History className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-primary"
                          onClick={() => {
                            setEditingCustomer(customer);
                            setSelectedRoutes([]);
                            setFormData({
                              name: customer.name, address: customer.address,
                              customer_number: customer.customer_number, barcode: customer.barcode || '',
                              importance_score: customer.importance_score ?? 50, is_active: customer.is_active,
                              search_aliases: customer.search_aliases || '',
                              opening_hours: (customer.opening_hours as Record<string, boolean>) || {
                                monday: true, tuesday: true, wednesday: true, thursday: true,
                                friday: true, saturday: false, sunday: false
                              }
                            });
                          }}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive"
                          onClick={() => handleDelete(customer.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={6} className="p-3 bg-muted/20">
                        <CustomerHistory customerId={customer.id} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile card view */}
      <div className="lg:hidden grid grid-cols-1 gap-3">
        {filteredCustomers.map((customer) => {
          const isExpanded = expandedCustomers.has(customer.id);
          return (
            <Card key={customer.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm mb-0.5 break-words">{customer.name}</h3>
                    <p className="text-xs text-muted-foreground truncate">#{customer.customer_number}</p>
                  </div>
                  <Badge variant="outline" className="text-xs px-1.5 py-0 flex-shrink-0">
                    {customer.importance_score}
                  </Badge>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0"
                      onClick={() => {
                        const newExpanded = new Set(expandedCustomers);
                        isExpanded ? newExpanded.delete(customer.id) : newExpanded.add(customer.id);
                        setExpandedCustomers(newExpanded);
                      }}>
                      <History className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-primary"
                      onClick={() => {
                        setEditingCustomer(customer);
                        setSelectedRoutes([]);
                        setFormData({
                          name: customer.name, address: customer.address,
                          customer_number: customer.customer_number, barcode: customer.barcode || '',
                          importance_score: customer.importance_score ?? 50, is_active: customer.is_active,
                          search_aliases: customer.search_aliases || '',
                          opening_hours: (customer.opening_hours as Record<string, boolean>) || {
                            monday: true, tuesday: true, wednesday: true, thursday: true,
                            friday: true, saturday: false, sunday: false
                          }
                        });
                      }}>
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive"
                      onClick={() => handleDelete(customer.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <Collapsible open={isExpanded}>
                  <CollapsibleContent className="mt-3 pt-3 border-t">
                    <CustomerHistory customerId={customer.id} />
                  </CollapsibleContent>
                </Collapsible>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredCustomers.length === 0 && (
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={Users}
              title="Geen klanten gevonden"
              description="Voeg je eerste klant toe of pas je zoekopdracht aan"
              actionLabel="Klant toevoegen"
              onAction={() => setIsAddingCustomer(true)}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CustomerManagement;
