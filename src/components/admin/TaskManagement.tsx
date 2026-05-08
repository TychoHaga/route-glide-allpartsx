import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useToast } from '@/hooks/use-toast';
import { Edit2, Trash2, Clock, Calendar } from 'lucide-react';
import { format, addDays, setHours, setMinutes } from 'date-fns';
import { nl } from 'date-fns/locale';
import { TaskPhotoGallery } from '@/components/common/TaskPhotoGallery';

interface TaskManagementProps {
  companyId?: string;
}

const TaskManagement = ({ companyId }: TaskManagementProps) => {
  const { tasks, customers, suppliers, routes, addTask, updateTask, deleteTask } = useSupabaseData();
  const { toast } = useToast();
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [entityType, setEntityType] = useState<'customer' | 'supplier'>('customer');
  const [formData, setFormData] = useState({
    customer_id: '',
    supplier_id: '',
    route_id: '',
    visible_from: '' // ISO string or empty for immediate
  });

  // Filter data by companyId if provided
  const filteredTasks = companyId ? tasks.filter(t => t.company_id === companyId) : tasks;
  const filteredCustomers = companyId ? customers.filter(c => c.company_id === companyId) : customers;
  const filteredSuppliers = companyId ? suppliers.filter(s => s.company_id === companyId) : suppliers;
  const filteredRoutes = companyId ? routes.filter(r => r.company_id === companyId) : routes;

  // Helper to get tomorrow at 06:00
  const getTomorrowAt6 = () => {
    const tomorrow = addDays(new Date(), 1);
    return setMinutes(setHours(tomorrow, 6), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if ((!formData.customer_id && !formData.supplier_id) || !formData.route_id) {
      toast({
        title: "Fout",
        description: "Selecteer een klant of leverancier en een route.",
        variant: "destructive",
      });
      return;
    }

    try {
      const taskData: any = {
        route_id: formData.route_id,
        status: 'pending',
        visible_from: formData.visible_from || null // null = immediately visible
      };

      if (formData.customer_id) {
        taskData.customer_id = formData.customer_id;
      } else if (formData.supplier_id) {
        taskData.supplier_id = formData.supplier_id;
      }

      if (editingTask) {
        await updateTask(editingTask.id, taskData);
        toast({
          title: "Taak bijgewerkt",
          description: "Taak is succesvol bijgewerkt.",
        });
        setEditingTask(null);
      } else {
        await addTask(taskData, companyId);
        const scheduledMsg = formData.visible_from 
          ? `Zichtbaar vanaf ${format(new Date(formData.visible_from), 'dd MMM HH:mm', { locale: nl })}`
          : 'Direct zichtbaar voor chauffeur';
        toast({
          title: "Taak toegevoegd",
          description: scheduledMsg,
        });
        setIsAddingTask(false);
      }
      
      setFormData({ customer_id: '', supplier_id: '', route_id: '', visible_from: '' });
      setEntityType('customer');
    } catch (error) {
      toast({
        title: "Fout",
        description: "Er is een fout opgetreden.",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (task: any) => {
    setEditingTask(task);
    setEntityType(task.customer_id ? 'customer' : 'supplier');
    setFormData({
      customer_id: task.customer_id || '',
      supplier_id: task.supplier_id || '',
      route_id: task.route_id,
      visible_from: task.visible_from || ''
    });
    setIsAddingTask(true);
  };

  const handleDelete = async (taskId: string) => {
    if (confirm('Weet je zeker dat je deze taak wilt verwijderen?')) {
      try {
        await deleteTask(taskId);
        toast({
          title: "Taak verwijderd",
          description: "Taak is succesvol verwijderd.",
        });
      } catch (error) {
        toast({
          title: "Fout",
          description: "Kon taak niet verwijderen.",
          variant: "destructive",
        });
      }
    }
  };

  const handleCancel = () => {
    setIsAddingTask(false);
    setEditingTask(null);
    setEntityType('customer');
    setFormData({ customer_id: '', supplier_id: '', route_id: '', visible_from: '' });
  };

  const isScheduledForFuture = (task: any) => {
    if (!task.visible_from) return false;
    return new Date(task.visible_from) > new Date();
  };

  const getEntityName = (task: any) => {
    if (task.customer_id) {
      return filteredCustomers.find(c => c.id === task.customer_id)?.name || customers.find(c => c.id === task.customer_id)?.name || 'Onbekende klant';
    } else if (task.supplier_id) {
      return filteredSuppliers.find(s => s.id === task.supplier_id)?.name || suppliers.find(s => s.id === task.supplier_id)?.name || 'Onbekende leverancier';
    }
    return 'Onbekend';
  };

  const getEntityType = (task: any) => {
    if (task.customer_id) return 'Klant';
    if (task.supplier_id) return 'Leverancier';
    return '';
  };

  const getRouteName = (routeId: string) => {
    return filteredRoutes.find(r => r.id === routeId)?.name || routes.find(r => r.id === routeId)?.name || 'Onbekende route';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('nl-NL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-4 px-3 md:px-0">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <h2 className="text-lg md:text-2xl font-bold text-foreground">Takenbeheer</h2>
        <Button 
          onClick={() => setIsAddingTask(true)}
          className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto touch-manipulation"
        >
          Taak Toevoegen
        </Button>
      </div>

      {isAddingTask && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base md:text-lg">{editingTask ? 'Taak Bewerken' : 'Nieuwe Levering Taak'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs md:text-sm font-medium mb-1.5">Type</label>
                <Select value={entityType} onValueChange={(value: 'customer' | 'supplier') => {
                  setEntityType(value);
                  setFormData({ ...formData, customer_id: '', supplier_id: '' });
                }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="customer">Klant</SelectItem>
                    <SelectItem value="supplier">Leverancier</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {entityType === 'customer' ? (
                  <div>
                    <label className="block text-xs md:text-sm font-medium mb-1.5">Klant</label>
                    <Select value={formData.customer_id} onValueChange={(value) => setFormData({...formData, customer_id: value, supplier_id: ''})}>
                      <SelectTrigger className="h-11 touch-target">
                        <SelectValue placeholder="Selecteer een klant" />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredCustomers.map((customer) => (
                          <SelectItem key={customer.id} value={customer.id}>
                            {customer.name} ({customer.customer_number})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs md:text-sm font-medium mb-1.5">Leverancier</label>
                    <Select value={formData.supplier_id} onValueChange={(value) => setFormData({...formData, supplier_id: value, customer_id: ''})}>
                      <SelectTrigger className="h-11 touch-target">
                        <SelectValue placeholder="Selecteer een leverancier" />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredSuppliers.map((supplier) => (
                          <SelectItem key={supplier.id} value={supplier.id}>
                            {supplier.name} ({supplier.supplier_number})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                
                <div>
                  <label className="block text-xs md:text-sm font-medium mb-1.5">Route</label>
                  <Select value={formData.route_id} onValueChange={(value) => setFormData({...formData, route_id: value})}>
                    <SelectTrigger className="h-11 touch-target">
                      <SelectValue placeholder="Selecteer een route" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredRoutes.filter(r => r.is_active).map((route) => (
                        <SelectItem key={route.id} value={route.id}>
                          {route.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Scheduled visibility */}
                <div>
                  <label className="block text-xs md:text-sm font-medium mb-1.5">
                    <Clock className="w-3 h-3 inline mr-1" />
                    Zichtbaar vanaf
                  </label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={!formData.visible_from ? 'default' : 'outline'}
                      onClick={() => setFormData({...formData, visible_from: ''})}
                      className="text-xs"
                    >
                      Direct
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={formData.visible_from === getTomorrowAt6().toISOString() ? 'default' : 'outline'}
                      onClick={() => setFormData({...formData, visible_from: getTomorrowAt6().toISOString()})}
                      className="text-xs"
                    >
                      <Calendar className="w-3 h-3 mr-1" />
                      Morgen 06:00
                    </Button>
                  </div>
                  {formData.visible_from && (
                    <p className="text-xs text-muted-foreground">
                      Gepland: {format(new Date(formData.visible_from), 'EEEE d MMMM HH:mm', { locale: nl })}
                    </p>
                  )}
                  {!formData.visible_from && (
                    <p className="text-xs text-muted-foreground">
                      Taak is direct zichtbaar voor de chauffeur
                    </p>
                  )}
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2">
                <Button type="submit" className="bg-green-600 hover:bg-green-700 w-full sm:w-auto touch-manipulation">
                  {editingTask ? 'Bijwerken' : 'Taak Aanmaken'}
                </Button>
                <Button type="button" variant="outline" onClick={handleCancel} className="w-full sm:w-auto touch-manipulation">
                  Annuleren
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        {filteredTasks.map((task) => (
          <Card key={task.id}>
            <CardContent className="p-3 md:p-6">
              <div className="flex flex-col gap-3">
                <div className="flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm md:text-base font-semibold text-foreground flex-1 break-words">
                      {getEntityName(task)}
                    </h3>
                    <div className="flex flex-col sm:flex-row gap-1 flex-shrink-0">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleEdit(task)}
                        className="h-9 w-9 p-0 touch-manipulation"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(task.id)}
                        className="text-red-600 hover:text-red-800 h-9 w-9 p-0 touch-manipulation"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-xs px-1.5 py-0">
                      {getEntityType(task)}
                    </Badge>
                    <Badge variant={task.status === 'completed' ? 'default' : 'secondary'} className="text-xs px-1.5 py-0">
                      {task.status === 'completed' ? 'Voltooid' : 'Openstaand'}
                    </Badge>
                    {isScheduledForFuture(task) && (
                      <Badge variant="outline" className="text-xs px-1.5 py-0 bg-amber-50 text-amber-700 border-amber-200">
                        <Clock className="w-3 h-3 mr-1" />
                        {format(new Date(task.visible_from), 'd MMM HH:mm', { locale: nl })}
                      </Badge>
                    )}
                    {(task as any).failure_reason && (
                      <Badge variant="destructive" className="text-xs px-1.5 py-0">Mislukt</Badge>
                    )}
                  </div>
                  <p className="text-xs md:text-sm text-muted-foreground">Route: {getRouteName(task.route_id)}</p>
                  <p className="text-xs text-muted-foreground">
                    Aangemaakt: {formatDate(task.created_at)}
                  </p>
                  {task.completed_at && (
                    <p className="text-xs text-muted-foreground">
                      Voltooid: {formatDate(task.completed_at)}
                    </p>
                  )}
                  {(task as any).failure_reason && (
                    <div className="mt-1 p-2 rounded bg-destructive/10 border border-destructive/20">
                      <p className="text-xs font-medium text-destructive">Niet afgeleverd</p>
                      <p className="text-xs text-destructive/90 break-words">{(task as any).failure_reason}</p>
                    </div>
                  )}
                  {task.notes && (
                    <p className="text-xs md:text-sm text-muted-foreground mt-1 break-words">
                      Notities: {task.notes}
                    </p>
                  )}
                  {task.duration_minutes && (
                    <p className="text-xs text-muted-foreground">
                      Duur: {Math.round(task.duration_minutes / 60)} minuten
                    </p>
                  )}
                  {(() => {
                    const urls = task.photo_urls?.length ? task.photo_urls : task.photo_url ? [task.photo_url] : [];
                    return urls.length > 0 && (
                      <TaskPhotoGallery refs={urls} alt={`Levering foto`} />
                    );
                  })()}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        
        {filteredTasks.length === 0 && (
          <Card>
            <CardContent className="p-6 md:p-8 text-center">
              <p className="text-muted-foreground text-sm md:text-base">Geen taken aangemaakt</p>
              <p className="text-muted-foreground/70 text-xs md:text-sm">Voeg je eerste levering taak toe</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default TaskManagement;
