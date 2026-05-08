
import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Customer } from '@/types';
import { Search, MapPin } from 'lucide-react';

interface CustomerSearchProps {
  customers: Customer[];
  onCustomerSelect: (customer: Customer) => void;
}

const CustomerSearch: React.FC<CustomerSearchProps> = ({ customers, onCustomerSelect }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([]);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (searchTerm.length >= 2) {
      const filtered = customers.filter(customer =>
        customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.customer_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (customer.search_aliases && customer.search_aliases.toLowerCase().includes(searchTerm.toLowerCase()))
      ).slice(0, 5);

      setFilteredCustomers(filtered);
      setShowResults(true);
    } else {
      setFilteredCustomers([]);
      setShowResults(false);
    }
  }, [searchTerm, customers]);

  const handleCustomerClick = (customer: Customer) => {
    setSearchTerm('');
    setShowResults(false);
    onCustomerSelect(customer);
  };

  const openInMaps = (address: string) => {
    const encodedAddress = encodeURIComponent(address);
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
    window.open(mapsUrl, '_blank');
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Zoek klant op naam, nummer of adres..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 text-lg py-6"
        />
      </div>

      {showResults && filteredCustomers.length > 0 && (
        <Card className="absolute top-full left-0 right-0 mt-2 z-50 max-h-80 overflow-y-auto">
          <CardContent className="p-0">
            {filteredCustomers.map((customer) => (
              <div
                key={customer.id}
                className="p-4 border-b last:border-b-0 hover:bg-muted cursor-pointer"
                onClick={() => handleCustomerClick(customer)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold text-foreground">{customer.name}</h4>
                    <p className="text-sm text-muted-foreground">#{customer.customer_number}</p>
                    <p className="text-sm text-muted-foreground">{customer.address}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {customer.importance_score && customer.importance_score > 50 && (
                      <Badge variant="secondary" className="text-xs">
                        Prioriteit: {customer.importance_score}
                      </Badge>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openInMaps(customer.address);
                      }}
                      className="p-2 text-blue-600 hover:text-blue-800"
                    >
                      <MapPin className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {showResults && filteredCustomers.length === 0 && searchTerm.length >= 2 && (
        <Card className="absolute top-full left-0 right-0 mt-2 z-50">
          <CardContent className="p-4 text-center text-muted-foreground">
            Geen klanten gevonden voor "{searchTerm}"
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CustomerSearch;
