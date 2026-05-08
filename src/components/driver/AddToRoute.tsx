import React, { useState, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { useFeatureSettings } from '@/hooks/useFeatureSettings';
import { Customer, Supplier } from '@/types';
import { Search, Plus, X, Users, Truck, ScanLine } from 'lucide-react';
import BarcodeScanner from './BarcodeScanner';
import { logger } from '@/utils/logger';

type Entity = (Customer & { type: 'customer' }) | (Supplier & { type: 'supplier' });

const dayTranslations: Record<string, string> = {
  monday: 'maandag',
  tuesday: 'dinsdag',
  wednesday: 'woensdag',
  thursday: 'donderdag',
  friday: 'vrijdag',
  saturday: 'zaterdag',
  sunday: 'zondag'
};

const isClosedToday = (customer: Customer): boolean => {
  const today = new Date();
  const dayName = today.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase() as keyof NonNullable<Customer['opening_hours']>;
  return customer.opening_hours?.[dayName] === false;
};

const getOpenDays = (customer: Customer): string => {
  if (!customer.opening_hours) return 'niet ingesteld';
  
  const openDays = Object.entries(customer.opening_hours)
    .filter(([_, isOpen]) => isOpen)
    .map(([day, _]) => dayTranslations[day]);
  
  if (openDays.length === 0) return 'nooit open';
  if (openDays.length === 7) return 'alle dagen';
  
  return openDays.join(', ');
};

interface AddToRouteProps {
  routeId: string;
  onClose: () => void;
  onEntityAdded: () => void;
}

const AddToRoute: React.FC<AddToRouteProps> = ({ 
  routeId, 
  onClose, 
  onEntityAdded 
}) => {
  const { customers, suppliers, routes, tasks, addCustomerToRoute, addSupplierToRoute } = useSupabaseData();
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const { settings } = useFeatureSettings();
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [scannerKey, setScannerKey] = useState(0);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkAdded, setBulkAdded] = useState<string[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);

  if (!user) {
    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground">Je moet ingelogd zijn om items toe te voegen.</p>
        </CardContent>
      </Card>
    );
  }

  const route = routes.find(r => r.id === routeId);
  
  // Check if entity is already in route with an active (pending) task
  const isCustomerInRoute = (customerId: string) => {
    // Only consider it "in route" if there's actually a pending task
    return tasks.some(task => 
      task.customer_id === customerId && 
      task.route_id === routeId && 
      task.status === 'pending'
    );
  };
  
  const isSupplierInRoute = (supplierId: string) => {
    return tasks.some(task => 
      task.supplier_id === supplierId && 
      task.route_id === routeId && 
      task.status === 'pending'
    );
  };
  
  const searchLower = searchTerm.toLowerCase();
  
  const availableCustomers = customers.filter(customer => {
    const inRoute = isCustomerInRoute(customer.id);
    return !inRoute &&
      customer.is_active &&
      (customer.name.toLowerCase().includes(searchLower) ||
       customer.customer_number.toLowerCase().includes(searchLower) ||
       customer.address.toLowerCase().includes(searchLower) ||
       (customer.search_aliases && customer.search_aliases.toLowerCase().includes(searchLower)));
  });

  const availableSuppliers = suppliers.filter(supplier => 
    !isSupplierInRoute(supplier.id) &&
    supplier.is_active &&
    (supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
     supplier.supplier_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
     supplier.address.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const allEntities: Entity[] = [
    ...availableCustomers.map(c => ({ ...c, type: 'customer' as const })),
    ...availableSuppliers.map(s => ({ ...s, type: 'supplier' as const }))
  ];

  const handleDismissKeyboard = () => {
    if (searchInputRef.current) {
      searchInputRef.current.blur();
    }
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    handleDismissKeyboard();
  };

  const handleAddCustomer = async (customer: Customer) => {
    logger.log('[AddToRoute] handleAddCustomer called:', customer.name, 'isLoading:', isLoading);
    if (isLoading) return;
    
    if (isClosedToday(customer)) {
      logger.log('[AddToRoute] isClosedToday:', true);
      const openDays = getOpenDays(customer);
      toast({
        title: "Let op",
        description: `${customer.name} is vandaag gesloten. Open op: ${openDays}`,
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(customer.id);
    
    try {
      await addCustomerToRoute(routeId, customer.id);
      toast({
        title: "Klant toegevoegd",
        description: `${customer.name} is toegevoegd aan de route`,
      });
      onEntityAdded();
      if (!bulkMode) onClose();
    } catch (error) {
      toast({
        title: "Fout",
        description: "Kon klant niet toevoegen aan route",
        variant: "destructive",
      });
    } finally {
      setIsLoading('');
    }
  };

  const handleAddSupplier = async (supplier: Supplier) => {
    if (isLoading) return;
    
    setIsLoading(supplier.id);
    
    try {
      await addSupplierToRoute(routeId, supplier.id);
      toast({
        title: "Leverancier toegevoegd",
        description: `${supplier.name} is toegevoegd aan de route`,
      });
      onEntityAdded();
      onClose();
    } catch (error) {
      toast({
        title: "Fout",
        description: "Kon leverancier niet toevoegen aan route",
        variant: "destructive",
      });
    } finally {
      setIsLoading('');
    }
  };

  const handleAddEntity = async (entity: Entity) => {
    if (entity.type === 'customer') {
      await handleAddCustomer(entity);
    } else {
      await handleAddSupplier(entity);
    }
  };


  const normalizeBarcode = (raw: string): string => {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return trimmed;
    // EAN-13: strip check digit then leading zeros
    if (trimmed.length === 13) {
      return trimmed.slice(0, 12).replace(/^0+/, '') || trimmed;
    }
    // Generic: strip leading zeros
    return trimmed.replace(/^0+/, '') || trimmed;
  };

  const handleBarcodeScan = async (scannedValue: string) => {
    const normalizedBarcode = scannedValue.trim();
    const strippedBarcode = normalizeBarcode(normalizedBarcode);
    const localMatch = customers.find(
      (c) =>
        c.is_active &&
        (c.barcode?.trim() === normalizedBarcode ||
          c.barcode?.trim() === strippedBarcode ||
          c.customer_number.trim() === normalizedBarcode ||
          c.customer_number.trim() === strippedBarcode ||
          c.search_aliases?.toLowerCase().includes(normalizedBarcode.toLowerCase()) ||
          c.search_aliases?.toLowerCase().includes(strippedBarcode.toLowerCase()))
    );

    let match = localMatch;

    if (!match) {
      const { data, error } = await supabase.rpc('find_route_customer_by_barcode', {
        _route_id: routeId,
        _barcode: normalizedBarcode,
      });

      if (error) {
        toast({
          title: 'Fout',
          description: 'Barcode zoeken is mislukt.',
          variant: 'destructive',
        });
        setScannerKey((k) => k + 1);
        return;
      }

      const remoteMatch = data?.[0];
      if (remoteMatch) {
        match = {
          id: remoteMatch.id,
          name: remoteMatch.name,
          barcode: remoteMatch.barcode,
          is_active: remoteMatch.is_active,
          address: '',
          customer_number: '',
          company_id: '',
          created_at: '',
          updated_at: '',
          importance_score: 50,
          opening_hours: null,
          closed_dates: null,
          search_aliases: null,
        } as Customer;
      }
    }

    if (match) {
      if (bulkMode) {
        setBulkAdded((prev) => [...prev, match.name]);
        try {
          await handleAddCustomer(match);
        } catch (_) {}
        setScannerKey((k) => k + 1);
      } else {
        setShowScanner(false);
        handleAddCustomer(match);
      }
      return;
    }

    toast({
      title: 'Geen klant gevonden',
      description: `Geen klant met barcode "${normalizedBarcode}" gevonden.`,
      variant: 'destructive',
    });
    setScannerKey((k) => k + 1);
  };

  return (
    <div className="h-[100dvh] bg-background md:flex md:items-center md:justify-center md:h-auto md:min-h-screen">
      <Card className="w-full md:max-w-2xl md:mx-auto h-full md:h-auto flex flex-col md:block">
        <CardHeader className="flex flex-row items-center justify-between pb-3 bg-background border-b flex-shrink-0">
          <CardTitle className="text-sm md:text-lg font-semibold truncate">
            Voeg toe aan {route?.name || 'Route'}
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0 flex-shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="space-y-3 flex-1 min-h-0 flex flex-col md:block overflow-hidden md:overflow-visible pt-3">
          {/* Scanner overlay */}
          {showScanner && (
            <div className="border rounded-md p-3 bg-muted/30 space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bulkMode}
                    onChange={(e) => {
                      setBulkMode(e.target.checked);
                      if (!e.target.checked) setBulkAdded([]);
                    }}
                    className="rounded"
                  />
                  Bulk-scan modus
                </label>
                {bulkMode && bulkAdded.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {bulkAdded.length} toegevoegd
                  </Badge>
                )}
              </div>
              {bulkMode && bulkAdded.length > 0 && (
                <div className="text-xs text-muted-foreground bg-background rounded p-2 max-h-20 overflow-y-auto">
                  {bulkAdded.map((name, i) => (
                    <div key={i} className="flex items-center gap-1">
                      <span className="text-primary">✓</span> {name}
                    </div>
                  ))}
                </div>
              )}
              <BarcodeScanner
                key={scannerKey}
                onScan={handleBarcodeScan}
                onClose={() => { setShowScanner(false); setBulkAdded([]); }}
              />
            </div>
          )}

          {/* Search Input */}
          <div className="relative bg-background flex gap-2 flex-shrink-0">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                ref={searchInputRef}
                type="text"
                placeholder="Zoek op naam..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onBlur={handleDismissKeyboard}
                className="pl-10 pr-10 text-sm"
              />
              {searchTerm && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearSearch}
                  className="absolute right-1 top-1/2 transform -translate-y-1/2 h-7 w-7 p-0"
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
            {settings?.barcode_scanning_enabled && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowScanner(!showScanner)}
                className="flex-shrink-0 h-10 w-10"
              >
                <ScanLine className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Entity Count */}
          <div className="text-xs md:text-sm text-muted-foreground px-1 flex-shrink-0">
            {allEntities.length} beschikbaar
          </div>

          {/* Full-screen scrollable entity list */}
          <div 
            ref={listContainerRef}
            onClick={handleDismissKeyboard}
            className="space-y-0 border rounded-md divide-y flex-1 min-h-0 overflow-y-auto overscroll-contain md:max-h-[50vh] pb-[env(safe-area-inset-bottom)]"
          >
            {allEntities.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p className="text-xs md:text-sm">Geen items gevonden</p>
                <p className="text-xs mt-1">Probeer een andere zoekopdracht</p>
              </div>
            ) : (
              allEntities.map((entity) => {
                const isCustomer = entity.type === 'customer';
                const isLoadingEntity = isLoading === entity.id;

                return (
                  <div 
                    key={entity.id} 
                    className="py-3 px-3 hover:bg-accent transition-colors flex items-center justify-between gap-2 min-h-[48px]"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {isCustomer ? (
                        <Users className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                      ) : (
                        <Truck className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                      )}
                      <span className="text-xs md:text-sm font-medium truncate break-words">
                        {entity.name}
                      </span>
                    </div>
                    
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleAddEntity(entity)}
                      disabled={isLoadingEntity}
                      className="h-8 w-8 flex-shrink-0"
                    >
                      {isLoadingEntity ? (
                        <span className="text-xs">...</span>
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AddToRoute;
