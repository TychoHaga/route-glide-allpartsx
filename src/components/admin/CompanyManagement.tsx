import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { isSuperAdmin as checkIsSuperAdmin } from '@/types/auth';
import { Search, Edit2, Trash2, Plus, Building2, Phone, Mail, Users } from 'lucide-react';
import UserManagement from './UserManagement';

const CompanyManagement = () => {
  const { companies, addCompany, updateCompany } = useSupabaseData();
  const { user } = useSimpleAuth();
  
  // Check if user is super_admin using secure helper
  const isSuperAdmin = checkIsSuperAdmin(user);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingCompany, setEditingCompany] = useState<any>(null);
  const [isAddingCompany, setIsAddingCompany] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    contact_email: '',
    contact_phone: '',
    phone_number: '',
    is_active: true
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingCompany) {
      await updateCompany(editingCompany.id, formData);
      setEditingCompany(null);
    } else {
      await addCompany(formData);
      setIsAddingCompany(false);
    }
    
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      name: '',
      address: '',
      contact_email: '',
      contact_phone: '',
      phone_number: '',
      is_active: true
    });
  };

  const handleEdit = (company: any) => {
    setEditingCompany(company);
    setFormData({
      name: company.name,
      address: company.address || '',
      contact_email: company.contact_email || '',
      contact_phone: company.contact_phone || '',
      phone_number: company.phone_number || '',
      is_active: company.is_active
    });
    setIsAddingCompany(true);
  };

  const filteredCompanies = companies.filter(company =>
    company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (company.contact_email && company.contact_email.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center">
          <Building2 className="w-5 sm:w-6 h-5 sm:h-6 mr-2" />
          Bedrijfsbeheer
        </h2>
        {isSuperAdmin && (
          <Button 
            onClick={() => setIsAddingCompany(true)}
            className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto touch-manipulation"
            size="lg"
          >
            <Plus className="w-4 h-4 mr-2" />
            Bedrijf Toevoegen
          </Button>
        )}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          placeholder="Zoek bedrijven..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 h-12 text-base"
        />
      </div>

      {isSuperAdmin && (isAddingCompany || editingCompany) && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editingCompany ? 'Bedrijf Bewerken' : 'Nieuw Bedrijf Toevoegen'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name" className="text-base">Bedrijfsnaam</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                    className="h-12 text-base"
                  />
                </div>
                <div>
                  <Label htmlFor="contact_email" className="text-base">Contact E-mail</Label>
                  <Input
                    id="contact_email"
                    type="email"
                    value={formData.contact_email}
                    onChange={(e) => setFormData({...formData, contact_email: e.target.value})}
                    className="h-12 text-base"
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="address" className="text-base">Adres</Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({...formData, address: e.target.value})}
                  className="h-12 text-base"
                />
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="contact_phone" className="text-base">Contact Telefoon</Label>
                  <Input
                    id="contact_phone"
                    value={formData.contact_phone}
                    onChange={(e) => setFormData({...formData, contact_phone: e.target.value})}
                    className="h-12 text-base"
                  />
                </div>
                <div>
                  <Label htmlFor="phone_number" className="text-base">Hoofdtelefoon</Label>
                  <Input
                    id="phone_number"
                    value={formData.phone_number}
                    onChange={(e) => setFormData({...formData, phone_number: e.target.value})}
                    className="h-12 text-base"
                  />
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({...formData, is_active: checked})}
                />
                <Label htmlFor="is_active">Bedrijf actief</Label>
              </div>
              
              <div className="flex flex-col sm:flex-row sm:space-x-2 space-y-2 sm:space-y-0">
                <Button type="submit" className="bg-green-600 hover:bg-green-700 h-12 text-base touch-manipulation">
                  {editingCompany ? 'Bijwerken' : 'Toevoegen'}
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  className="h-12 text-base touch-manipulation"
                  onClick={() => {
                    setIsAddingCompany(false);
                    setEditingCompany(null);
                    resetForm();
                  }}
                >
                  Annuleren
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredCompanies.map((company) => (
          <Card key={company.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 sm:p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-2">
                    <Building2 className="w-5 h-5 text-blue-600 flex-shrink-0" />
                    <h3 className="font-semibold text-gray-900 truncate">{company.name}</h3>
                  </div>
                  {company.address && (
                    <p className="text-sm text-gray-600 mb-2 break-words">{company.address}</p>
                  )}
                </div>
                <div className="flex items-center space-x-2 flex-shrink-0 ml-2">
                  <Badge variant={company.is_active ? 'default' : 'secondary'} className="text-xs">
                    {company.is_active ? 'Actief' : 'Inactief'}
                  </Badge>
                  {isSuperAdmin && (
                    <>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="touch-manipulation p-2"
                            title="Gebruikers beheren"
                          >
                            <Users className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>Gebruikers beheren - {company.name}</DialogTitle>
                          </DialogHeader>
                          <UserManagement companyId={company.id} />
                        </DialogContent>
                      </Dialog>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleEdit(company)}
                        className="touch-manipulation p-2"
                        title="Bedrijf bewerken"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
              
              <div className="space-y-2">
                {company.contact_email && (
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Mail className="w-4 h-4 flex-shrink-0" />
                    <a href={`mailto:${company.contact_email}`} className="hover:text-blue-600 truncate">
                      {company.contact_email}
                    </a>
                  </div>
                )}
                {company.contact_phone && (
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Phone className="w-4 h-4 flex-shrink-0" />
                    <a href={`tel:${company.contact_phone}`} className="hover:text-blue-600">
                      {company.contact_phone}
                    </a>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredCompanies.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">Geen bedrijven gevonden</p>
            <p className="text-gray-400">Voeg je eerste bedrijf toe om te beginnen</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CompanyManagement;
