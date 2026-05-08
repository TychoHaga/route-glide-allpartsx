import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { ArrowLeft, Package, AlertCircle } from 'lucide-react';
import { logger } from '@/utils/logger';

interface ReturnDashboardProps {
  routeId: string;
  onBack: () => void;
}

const ReturnDashboard: React.FC<ReturnDashboardProps> = ({ routeId, onBack }) => {
  const { customers, returns, addReturn, updateReturn } = useSupabaseData();
  const [isAddingReturn, setIsAddingReturn] = useState(false);
  const [formData, setFormData] = useState({
    customer_id: '',
    product_code: '',
    quantity: 1,
    reason: '',
    notes: ''
  });

  const routeCustomers = customers; // Filter by route if needed
  const routeReturns = returns.filter(r => r.route_id === routeId);
  const pendingReturns = routeReturns.filter(r => r.status === 'pending');
  const driverReportedReturns = routeReturns.filter(r => r.is_reported_by_driver);

  const commonReasons = [
    'Beschadigd product',
    'Verkeerde levering',
    'Klant niet thuis',
    'Product geweigerd',
    'Teveel geleverd',
    'Anders'
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.customer_id || !formData.product_code || !formData.reason) {
      console.error('Missing required fields');
      return;
    }

    try {
      await addReturn({
        customer_id: formData.customer_id,
        route_id: routeId,
        product_code: formData.product_code,
        quantity: formData.quantity,
        reason: formData.reason,
        notes: formData.notes,
        status: 'pending',
        is_reported_by_driver: true
      });

      setFormData({
        customer_id: '',
        product_code: '',
        quantity: 1,
        reason: '',
        notes: ''
      });
      setIsAddingReturn(false);
      logger.log('Return reported successfully');
    } catch (error: unknown) {
      console.error('Error reporting return:', error);
    }
  };

  const markAsCollected = async (returnId: string) => {
    try {
      await updateReturn(returnId, {
        status: 'collected',
        collected_at: new Date().toISOString()
      });
      logger.log('Return collected');
    } catch (error: unknown) {
      console.error('Error updating return status:', error);
    }
  };

  const getCustomerName = (customerId: string) => {
    return customers.find(c => c.id === customerId)?.name || 'Onbekende klant';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Button variant="ghost" onClick={onBack} size="sm">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Terug
        </Button>
        <h2 className="text-2xl font-bold text-gray-900">Retouren</h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Package className="w-5 h-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Openstaand</p>
                <p className="text-2xl font-bold text-blue-600">{pendingReturns.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              <div>
                <p className="text-sm text-gray-600">Door mij gemeld</p>
                <p className="text-2xl font-bold text-amber-600">{driverReportedReturns.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Retour melden</h3>
        <Button 
          onClick={() => setIsAddingReturn(!isAddingReturn)}
          variant={isAddingReturn ? "outline" : "default"}
        >
          {isAddingReturn ? 'Annuleren' : 'Nieuwe Retour'}
        </Button>
      </div>

      {isAddingReturn && (
        <Card>
          <CardHeader>
            <CardTitle>Nieuwe Retour Melden</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Klant *</label>
                  <Select 
                    value={formData.customer_id} 
                    onValueChange={(value) => setFormData({...formData, customer_id: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecteer klant" />
                    </SelectTrigger>
                    <SelectContent>
                      {routeCustomers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name} (#{customer.customer_number})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Product code *</label>
                  <Input
                    value={formData.product_code}
                    onChange={(e) => setFormData({...formData, product_code: e.target.value})}
                    placeholder="Voer product code in"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Aantal</label>
                  <Input
                    type="number"
                    min="1"
                    value={formData.quantity}
                    onChange={(e) => setFormData({...formData, quantity: parseInt(e.target.value)})}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Reden *</label>
                  <Select 
                    value={formData.reason} 
                    onValueChange={(value) => setFormData({...formData, reason: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecteer reden" />
                    </SelectTrigger>
                    <SelectContent>
                      {commonReasons.map((reason) => (
                        <SelectItem key={reason} value={reason}>
                          {reason}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Notities</label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  placeholder="Extra opmerkingen..."
                  rows={3}
                />
              </div>

              <Button type="submit" className="w-full">
                Retour Melden
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Openstaande Retouren</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {pendingReturns.map((returnItem) => (
              <div key={returnItem.id} className="p-4 border rounded-lg">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold">{getCustomerName(returnItem.customer_id)}</h4>
                    <p className="text-sm text-gray-600">Product: {returnItem.product_code}</p>
                    <p className="text-sm text-gray-600">Aantal: {returnItem.quantity}</p>
                    <p className="text-sm text-gray-600">Reden: {returnItem.reason}</p>
                    {returnItem.notes && (
                      <p className="text-sm text-gray-500 mt-1">"{returnItem.notes}"</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    {returnItem.is_reported_by_driver && (
                      <Badge variant="outline" className="bg-amber-50 text-amber-700">
                        Door mij gemeld
                      </Badge>
                    )}
                    <Button
                      size="sm"
                      onClick={() => markAsCollected(returnItem.id)}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      Opgehaald
                    </Button>
                  </div>
                </div>
              </div>
            ))}

            {pendingReturns.length === 0 && (
              <p className="text-center text-gray-500 py-8">Geen openstaande retouren</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ReturnDashboard;
