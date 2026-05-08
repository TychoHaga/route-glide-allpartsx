import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useToast } from '@/hooks/use-toast';
import { Search, Package, Calendar, User, MapPin, CheckCircle2, Clock, Plus, Edit2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

interface ReturnsManagementProps {
  companyId?: string;
}

const ReturnsManagement = ({ companyId }: ReturnsManagementProps) => {
  const { returns, customers, routes, addReturn, updateReturn, deleteReturn } = useSupabaseData();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isAddingReturn, setIsAddingReturn] = useState(false);
  const [editingReturn, setEditingReturn] = useState<any>(null);
  const [formData, setFormData] = useState({
    customer_id: '',
    route_id: '',
    product_code: '',
    quantity: 1,
    reason: '',
    notes: ''
  });

  // Filter data by companyId if provided
  const filteredReturns = companyId ? returns.filter(r => r.company_id === companyId) : returns;
  const filteredCustomers = companyId ? customers.filter(c => c.company_id === companyId) : customers;
  const filteredRoutes = companyId ? routes.filter(r => r.company_id === companyId) : routes;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingReturn) {
        await updateReturn(editingReturn.id, formData);
        toast({
          title: "Retour bijgewerkt",
          description: "Retour is succesvol bijgewerkt.",
        });
        setEditingReturn(null);
      } else {
        await addReturn({
          ...formData,
          status: 'pending' as const,
          is_reported_by_driver: false
        }, companyId);
        toast({
          title: "Retour toegevoegd",
          description: "Nieuwe retour is aangemaakt.",
        });
      }
      setIsAddingReturn(false);
      resetForm();
    } catch (error) {
      toast({
        title: "Fout",
        description: "Er is een fout opgetreden.",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      customer_id: '',
      route_id: '',
      product_code: '',
      quantity: 1,
      reason: '',
      notes: ''
    });
  };

  const handleEdit = (returnItem: any) => {
    setEditingReturn(returnItem);
    setFormData({
      customer_id: returnItem.customer_id,
      route_id: returnItem.route_id,
      product_code: returnItem.product_code,
      quantity: returnItem.quantity,
      reason: returnItem.reason,
      notes: returnItem.notes || ''
    });
    setIsAddingReturn(true);
  };

  const handleDelete = async (returnId: string) => {
    if (confirm('Weet je zeker dat je deze retour wilt verwijderen?')) {
      try {
        await deleteReturn(returnId);
        toast({
          title: "Retour verwijderd",
          description: "Retour is succesvol verwijderd.",
        });
      } catch (error) {
        toast({
          title: "Fout",
          description: "Kon retour niet verwijderen.",
          variant: "destructive",
        });
      }
    }
  };

  const handleCancel = () => {
    setIsAddingReturn(false);
    setEditingReturn(null);
    resetForm();
  };

  const handleMarkAsCollected = async (returnId: string) => {
    await updateReturn(returnId, {
      status: 'collected',
      collected_at: new Date().toISOString()
    });
  };

  const getCustomerName = (customerId: string) => {
    const customer = filteredCustomers.find(c => c.id === customerId) || customers.find(c => c.id === customerId);
    return customer ? customer.name : 'Onbekende klant';
  };

  const getRouteName = (routeId: string) => {
    const route = filteredRoutes.find(r => r.id === routeId) || routes.find(r => r.id === routeId);
    return route ? route.name : 'Onbekende route';
  };

  const displayedReturns = filteredReturns.filter(returnItem => {
    const customerName = getCustomerName(returnItem.customer_id);
    const matchesSearch = customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         returnItem.product_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         returnItem.reason.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || returnItem.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <h2 className="text-xl sm:text-2xl font-bold text-foreground flex items-center">
          <Package className="w-5 sm:w-6 h-5 sm:h-6 mr-2" />
          Retourenbeheer
        </h2>
        <Button 
          onClick={() => setIsAddingReturn(true)}
          className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto touch-manipulation"
          size="lg"
        >
          <Plus className="w-4 h-4 mr-2" />
          Retour Toevoegen
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Zoek retouren..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-12 text-base"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48 h-12">
            <SelectValue placeholder="Status filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle statussen</SelectItem>
            <SelectItem value="pending">In behandeling</SelectItem>
            <SelectItem value="collected">Opgehaald</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isAddingReturn && (
        <Card>
          <CardHeader>
            <CardTitle>{editingReturn ? 'Retour Bewerken' : 'Nieuwe Retour Toevoegen'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="customer_id" className="text-base">Klant</Label>
                  <Select value={formData.customer_id} onValueChange={(value) => setFormData({...formData, customer_id: value})}>
                    <SelectTrigger className="h-12">
                      <SelectValue placeholder="Selecteer klant" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredCustomers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="route_id" className="text-base">Route</Label>
                  <Select value={formData.route_id} onValueChange={(value) => setFormData({...formData, route_id: value})}>
                    <SelectTrigger className="h-12">
                      <SelectValue placeholder="Selecteer route" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredRoutes.map((route) => (
                        <SelectItem key={route.id} value={route.id}>
                          {route.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="product_code" className="text-base">Productcode</Label>
                  <Input
                    id="product_code"
                    value={formData.product_code}
                    onChange={(e) => setFormData({...formData, product_code: e.target.value})}
                    required
                    className="h-12 text-base"
                  />
                </div>
                <div>
                  <Label htmlFor="quantity" className="text-base">Aantal</Label>
                  <Input
                    id="quantity"
                    type="number"
                    min="1"
                    value={formData.quantity}
                    onChange={(e) => setFormData({...formData, quantity: parseInt(e.target.value)})}
                    required
                    className="h-12 text-base"
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="reason" className="text-base">Reden</Label>
                <Input
                  id="reason"
                  value={formData.reason}
                  onChange={(e) => setFormData({...formData, reason: e.target.value})}
                  required
                  className="h-12 text-base"
                />
              </div>
              
              <div>
                <Label htmlFor="notes" className="text-base">Notities</Label>
                <Input
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  className="h-12 text-base"
                />
              </div>
              
              <div className="flex flex-col sm:flex-row sm:space-x-2 space-y-2 sm:space-y-0">
                <Button type="submit" className="bg-green-600 hover:bg-green-700 h-12 text-base touch-manipulation">
                  {editingReturn ? 'Bijwerken' : 'Toevoegen'}
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  className="h-12 text-base touch-manipulation"
                  onClick={handleCancel}
                >
                  Annuleren
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {displayedReturns.map((returnItem) => (
          <Card key={returnItem.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 sm:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-2">
                    <Package className="w-5 h-5 text-blue-600 flex-shrink-0" />
                    <h3 className="font-semibold text-foreground truncate">{returnItem.product_code}</h3>
                  </div>
                  <div className="flex items-center space-x-2 mb-2">
                    <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <p className="text-sm text-muted-foreground truncate">{getCustomerName(returnItem.customer_id)}</p>
                  </div>
                  <div className="flex items-center space-x-2 mb-2">
                    <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <p className="text-sm text-muted-foreground truncate">{getRouteName(returnItem.route_id)}</p>
                  </div>
                </div>
                <Badge variant={returnItem.status === 'collected' ? 'default' : 'secondary'} className="text-xs flex-shrink-0">
                  {returnItem.status === 'collected' ? (
                    <div className="flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Opgehaald</span>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>In behandeling</span>
                    </div>
                  )}
                </Badge>
              </div>
              
              <div className="space-y-2 mb-4">
                <p className="text-sm"><strong>Aantal:</strong> {returnItem.quantity}</p>
                <p className="text-sm"><strong>Reden:</strong> {returnItem.reason}</p>
                {returnItem.notes && (
                  <p className="text-sm"><strong>Notities:</strong> {returnItem.notes}</p>
                )}
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {format(new Date(returnItem.created_at), 'dd MMM yyyy HH:mm', { locale: nl })}
                  </span>
                </div>
                {returnItem.collected_at && (
                  <div className="flex items-center space-x-2 text-sm text-green-600">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Opgehaald: {format(new Date(returnItem.collected_at), 'dd MMM yyyy HH:mm', { locale: nl })}
                    </span>
                  </div>
                )}
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2">
                {returnItem.status === 'pending' && (
                  <Button
                    onClick={() => handleMarkAsCollected(returnItem.id)}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    size="sm"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Markeer als Opgehaald
                  </Button>
                )}
                <div className="flex gap-1">
                  <Button
                    onClick={() => handleEdit(returnItem)}
                    variant="outline"
                    size="sm"
                    className="p-2"
                  >
                    <Edit2 className="w-4 h-4" />
                  </Button>
                  <Button
                    onClick={() => handleDelete(returnItem.id)}
                    variant="outline"
                    size="sm"
                    className="text-red-600 hover:text-red-800 p-2"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {displayedReturns.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground text-lg">Geen retouren gevonden</p>
            <p className="text-muted-foreground/70">Voeg je eerste retour toe om te beginnen</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ReturnsManagement;