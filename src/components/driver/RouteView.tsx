import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import TaskCompletionModal from './TaskCompletionModal';
import AddToRoute from './AddToRoute';
import { MobileHeader } from '../mobile/MobileHeader';
import SortableNoteTask from './route/SortableNoteTask';
import SortableTask from './route/SortableTask';
import SortableReturnTask from './route/SortableReturnTask';
import RouteHeader from './route/RouteHeader';
import RouteActions from './route/RouteActions';
import { useRouteTracking } from './route/useRouteTracking';
import { useRouteEtas } from './route/useRouteEtas';
import { useTaskSorting } from './route/useTaskSorting';

import { ArrowLeft, Check, MapPin, Package, Plus, Info } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useFeatureSettings } from '@/hooks/useFeatureSettings';
import { cn } from '@/lib/utils';
import { offlineDataService } from '@/services/OfflineDataService';
import { offlinePhotoService } from '@/services/OfflinePhotoService';
import { useOfflineTaskSync } from '@/hooks/useOfflineTaskSync';
import { queryClient } from '@/hooks/queries/queryClient';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { logger } from '@/utils/logger';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';

interface RouteViewProps {
  routeId: string;
  onBack: () => void;
}

const RouteView: React.FC<RouteViewProps> = ({ routeId, onBack }) => {
  const { user } = useSimpleAuth();
  const { routes, customers, suppliers, tasks, returns, updateTask, addReturn, syncData } = useSupabaseData();
  const { toast } = useToast();
  const { settings: featureSettings } = useFeatureSettings(user?.company_id);
  const [companyAddress, setCompanyAddress] = useState<string | null>(null);
  const { isOnline: offlineAwareOnline, pendingTasks: offlinePendingCount, syncing: offlineSyncing, syncAll: offlineSyncAll, refreshCount: refreshOfflineCount } = useOfflineTaskSync();
  const [showCompleted, setShowCompleted] = useState(false);
  const [completingTask, setCompletingTask] = useState<any | null>(null);
  const [showAddToRoute, setShowAddToRoute] = useState(false);
  const [editingNote, setEditingNote] = useState(false);
  const [temporaryNote, setTemporaryNote] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [routeSupplierIds, setRouteSupplierIds] = useState<string[]>([]);
  const scrollPositionRef = useRef<number>(0);

  const route = routes.find(r => r.id === routeId);
  const routeTasks = tasks.filter(t => {
    if (t.route_id !== routeId) return false;
    if (t.visible_from && new Date(t.visible_from) > new Date()) return false;
    return true;
  });

  const { routeStatus, startCountdown, startRouteTracking, stopRouteTracking } = useRouteTracking(routeId, user?.id);
  const { taskEtas } = useRouteEtas(routeId, routeStatus);
  const { sortedTasks, handleDragEnd, getTaskEntity } = useTaskSorting({
    routeId,
    tasks,
    customers,
    suppliers,
    returns,
    routeSupplierIds,
    companyId: route?.company_id,
  });

  // No long-press required: drag handle is active immediately on touch.
  // tolerance:8 prevents accidental drags from a normal tap on the handle.
  const sensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: { delay: 0, tolerance: 8 } }),
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const toggleExpanded = (taskId: string) => {
    setExpandedTaskId(prev => prev === taskId ? null : taskId);
  };

  // Fetch company address for route destination
  useEffect(() => {
    if (!user?.company_id) return;
    let isMounted = true;
    supabase.from('companies').select('address').eq('id', user.company_id).single().then(({ data }) => {
      if (isMounted && data?.address) setCompanyAddress(data.address);
    });
    return () => { isMounted = false; };
  }, [user?.company_id]);

  // Load route suppliers only; customers/tasks must never be re-created automatically
  useEffect(() => {
    let isMounted = true;

    const loadRouteSuppliers = async () => {
      const { data, error } = await supabase
        .from('route_suppliers')
        .select('supplier_id')
        .eq('route_id', routeId);

      if (!error && isMounted) {
        setRouteSupplierIds((data || []).map(item => item.supplier_id));
      }
    };

    void loadRouteSuppliers();

    return () => {
      isMounted = false;
    };
  }, [routeId]);

  // Initialize temporary note
  useEffect(() => {
    if (route?.temporary_note) setTemporaryNote(route.temporary_note);
  }, [route?.temporary_note]);

  const pendingTasks = routeTasks.filter(t => t.status === 'pending');
  const completedTasks = routeTasks.filter(t => t.status === 'completed');

  // Auto-cleanup completed tasks after 12 hours
  useEffect(() => {
    const cleanup = setInterval(() => {
      const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
      completedTasks.forEach(task => {
        if (task.completed_at && new Date(task.completed_at) < twelveHoursAgo) {
          supabase.from('tasks').delete().eq('id', task.id).then(() => {});
        }
      });
    }, 30 * 60 * 1000);
    return () => clearInterval(cleanup);
  }, [completedTasks]);

  const completeTask = async (taskId: string, photos?: File[], notes?: string, signatureUrl?: string | null, barcodeScanned?: string) => {
    const startTime = Date.now();
    
    if (taskId.startsWith('return-')) {
      const returnId = taskId.replace('return-', '');
      try {
        await supabase.from('returns').update({ status: 'collected', collected_at: new Date().toISOString(), notes: notes || null }).eq('id', returnId);
        toast({ title: "Retour opgehaald", description: "De retour is gemarkeerd als opgehaald" });
        await syncData();
        setCompletingTask(null);
        requestAnimationFrame(() => window.scrollTo(0, scrollPositionRef.current));
      } catch (error) {
        console.error('Error completing return:', error);
        toast({ title: "Fout", description: "Kon retour niet voltooien", variant: "destructive" });
      }
      return;
    }

    if (taskId.startsWith('route-supplier-')) {
      const supplierId = taskId.replace('route-supplier-', '');
      try {
        const { data: newTask, error: createError } = await supabase
          .from('tasks')
          .insert({ route_id: routeId, supplier_id: supplierId, status: 'completed', completed_at: new Date().toISOString(), notes: notes || null, company_id: user?.company_id })
          .select().single();
        if (createError) throw createError;

        const photoUrls: string[] = [];
        if (photos && photos.length > 0) {
          for (let i = 0; i < photos.length; i++) {
            const photo = photos[i];
            const fileName = `${newTask.id}/${Date.now()}-${i}.jpg`;
            const { data: uploadData, error: uploadError } = await supabase.storage.from('task-photos').upload(fileName, photo, { cacheControl: '3600', upsert: false, contentType: photo.type || 'image/jpeg' });
            if (!uploadError && uploadData) {
              // Store the storage path (bucket is private — signed URLs are generated on read).
              photoUrls.push(uploadData.path);
            }
          }
          await supabase.from('tasks').update({ photo_url: photoUrls[0] || null, photo_urls: photoUrls, signature_url: signatureUrl || null, barcode_scanned: barcodeScanned || null }).eq('id', newTask.id);
        }

        toast({ title: "Leverancier voltooid", description: "De leverancier is gemarkeerd als voltooid" });
        await syncData();
        setCompletingTask(null);
        requestAnimationFrame(() => window.scrollTo(0, scrollPositionRef.current));
      } catch (error) {
        console.error('Error completing supplier fallback task:', error);
        toast({ title: "Fout", description: "Kon leverancier niet voltooien", variant: "destructive" });
      }
      return;
    }

    // OFFLINE FALLBACK: queue task completion locally
    if (!navigator.onLine) {
      try {
        // Store photos offline
        if (photos && photos.length > 0) {
          await offlinePhotoService.storePhotos(taskId, photos);
        }
        if (signatureUrl === null && photos) {
          // signatureUrl is handled in handleDetailedComplete before calling completeTask
        }

        // Queue the task update
        await offlineDataService.queueOperation('update', 'tasks', {
          id: taskId,
          updates: {
            status: 'completed',
            completed_at: new Date().toISOString(),
            notes: notes,
            duration_minutes: Math.round((Date.now() - startTime) / 60000),
            barcode_scanned: barcodeScanned || null,
          }
        });

        // Optimistic UI update
        queryClient.setQueriesData({ queryKey: ['tasks'] }, (old: any) => {
          if (!Array.isArray(old)) return old;
          return old.map((t: any) =>
            t.id === taskId
              ? { ...t, status: 'completed', completed_at: new Date().toISOString(), notes, _offlinePending: true }
              : t
          );
        });

        await refreshOfflineCount();
        toast({ title: "Offline opgeslagen", description: "Taak wordt gesynchroniseerd zodra je weer online bent" });
        setCompletingTask(null);
        requestAnimationFrame(() => window.scrollTo(0, scrollPositionRef.current));
      } catch (error) {
        console.error('Error queuing offline task:', error);
        toast({ title: "Fout", description: "Kon taak niet offline opslaan", variant: "destructive" });
      }
      return;
    }

    try {
      const photoUrls: string[] = [];
      if (photos && photos.length > 0) {
        for (let i = 0; i < photos.length; i++) {
          const photo = photos[i];
          const fileName = `${taskId}/${Date.now()}-${i}.jpg`;
          const { data: uploadData, error: uploadError } = await supabase.storage.from('task-photos').upload(fileName, photo, { cacheControl: '3600', upsert: false, contentType: photo.type || 'image/jpeg' });
          if (uploadError) {
            toast({ title: "Foto upload gefaald", description: `Foto ${i + 1} kon niet worden geüpload.`, variant: "destructive" });
          } else {
            // Store the storage path; signed URLs are generated on read.
            photoUrls.push(uploadData.path);
          }
        }
      }

      await updateTask(taskId, {
        status: 'completed',
        completed_at: new Date().toISOString(),
        photo_url: photoUrls[0] || null,
        photo_urls: photoUrls,
        notes: notes,
        duration_minutes: Math.round((Date.now() - startTime) / 60000),
        signature_url: signatureUrl || undefined,
        barcode_scanned: barcodeScanned || undefined,
      });

      const task = tasks.find(t => t.id === taskId);
      if (task?.is_note) {
        await supabase.from('routes').update({ temporary_note: null }).eq('id', routeId);
        await supabase.from('tasks').delete().eq('id', taskId);
        setTemporaryNote('');
        toast({ title: "Notitie gelezen", description: "De tijdelijke notitie is verwijderd" });
        await syncData();
        return;
      }

      if (routeStatus === 'active' && !task?.is_note) {
        await supabase.from('customer_delivery_tracking').update({ status: 'completed', actual_arrival: new Date().toISOString(), notes: notes || null }).eq('task_id', taskId).eq('route_id', routeId);
        await supabase.rpc('decrement_remaining_stops', { p_route_id: routeId, p_driver_id: user?.id });
        await supabase.from('customer_delivery_tracking').update({ status: 'in_progress' }).eq('route_id', routeId).eq('status', 'scheduled').order('created_at', { ascending: true }).limit(1);

        try {
          let currentLocation = null;
          if ('geolocation' in navigator) {
            try {
              const position = await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 5000, maximumAge: 30000 });
              });
              currentLocation = { latitude: position.coords.latitude, longitude: position.coords.longitude };
            } catch (geoError) { /* ignore */ }
          }
          await supabase.functions.invoke('calculate-route-eta', { body: { route_id: routeId, driver_location: currentLocation, exclude_completed: true } });
        } catch (etaRecalcError) {
          logger.warn('Failed to recalculate ETAs:', etaRecalcError);
        }
      }

      if (task && !task.is_note && (task.customer_id || task.supplier_id)) {
        await supabase.from('customer_visit_history').insert({
          customer_id: task.customer_id || null,
          supplier_id: task.supplier_id || null,
          company_id: route?.company_id || task.company_id || null,
          route_id: routeId,
          visit_date: new Date().toISOString().split('T')[0],
          actual_time_minutes: Math.round((Date.now() - startTime) / 60000),
          driver_id: user?.id,
          notes: notes || null,
          photos: photoUrls.length > 0 ? photoUrls : [],
          delivery_success: true
        });
      }

      if (task && !task.is_note && task.customer_id && route?.company_id) {
        try {
          const completedCount = routeTasks.filter(t => t.status === 'completed' && !t.is_note && t.customer_id).length;
          const position = completedCount;
          const { data: existing } = await supabase.from('learned_route_order').select('avg_position, completion_count').eq('route_id', routeId).eq('customer_id', task.customer_id).maybeSingle();
          if (existing) {
            const newCount = existing.completion_count + 1;
            const newAvg = existing.avg_position + (position - Number(existing.avg_position)) / newCount;
            await supabase.from('learned_route_order').update({ avg_position: Math.round(newAvg * 100) / 100, completion_count: newCount, last_completed_at: new Date().toISOString() }).eq('route_id', routeId).eq('customer_id', task.customer_id);
          } else {
            await supabase.from('learned_route_order').insert({ route_id: routeId, customer_id: task.customer_id, company_id: route.company_id, avg_position: position, completion_count: 1, last_completed_at: new Date().toISOString() });
          }
        } catch (learnErr) {
          logger.warn('Failed to record learned order:', learnErr);
        }
      }
    } catch (error: unknown) {
      console.error('Error completing task:', error);
    }
  };

  const handleTaskComplete = (task: any) => {
    scrollPositionRef.current = window.scrollY;
    setCompletingTask(task);
  };

  const handleDetailedComplete = async (photos?: File[], notes?: string, signature?: Blob, failureReason?: string, barcodeScanned?: string) => {
    if (!completingTask) return;
    
    let signatureUrl: string | null = null;
    if (signature) {
      if (!navigator.onLine) {
        // Store signature offline
        await offlinePhotoService.storeSignature(completingTask.id, signature);
      } else {
        const fileName = `${completingTask.id}/signature-${Date.now()}.png`;
        const { data: uploadData, error: uploadError } = await supabase.storage.from('task-photos').upload(fileName, signature, { cacheControl: '3600', upsert: false, contentType: 'image/png' });
        if (!uploadError && uploadData) {
          // Store the storage path; signed URLs are generated on read.
          signatureUrl = uploadData.path;
        }
      }
    }

    if (failureReason) {
      if (!navigator.onLine) {
        await offlineDataService.queueOperation('update', 'tasks', {
          id: completingTask.id,
          updates: { status: 'completed', completed_at: new Date().toISOString(), notes, failure_reason: failureReason }
        });
        queryClient.setQueriesData({ queryKey: ['tasks'] }, (old: any) => {
          if (!Array.isArray(old)) return old;
          return old.map((t: any) => t.id === completingTask.id ? { ...t, status: 'completed', completed_at: new Date().toISOString(), notes, failure_reason: failureReason, _offlinePending: true } : t);
        });
        await refreshOfflineCount();
        toast({ title: "Offline opgeslagen", description: "Mislukte levering wordt gesynchroniseerd" });
      } else {
        await updateTask(completingTask.id, { status: 'completed', completed_at: new Date().toISOString(), notes, failure_reason: failureReason });
      }
    } else {
      await completeTask(completingTask.id, photos, notes, signatureUrl, barcodeScanned);
    }
    setCompletingTask(null);
    requestAnimationFrame(() => window.scrollTo(0, scrollPositionRef.current));
  };

  const undoTask = (task: any) => {
    updateTask(task.id, { status: 'pending', completed_at: undefined, photo_url: undefined, photo_urls: [], notes: undefined });
  };

  const openInMaps = (address: string) => {
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`, '_blank');
  };

  const openRouteInMaps = () => {
    const pendingAddresses = sortedTasks
      .filter(task => task.status === 'pending')
      .map(task => getTaskEntity(task)?.address)
      .filter(Boolean) as string[];

    if (pendingAddresses.length === 0) return;

    const buildMapsUrl = (origin: string) => {
      // If company address is available, use it as final destination and all pending addresses as waypoints
      // Otherwise fall back to last pending address as destination
      const destination = companyAddress
        ? encodeURIComponent(companyAddress)
        : encodeURIComponent(pendingAddresses[pendingAddresses.length - 1]);
      
      const waypointAddresses = companyAddress
        ? pendingAddresses // all pending stops are waypoints when company is destination
        : pendingAddresses.slice(0, -1); // last stop is destination, rest are waypoints
      
      const waypoints = waypointAddresses.length > 0
        ? waypointAddresses.map(addr => encodeURIComponent(addr)).join('|')
        : '';

      let mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=driving`;
      if (waypoints) mapsUrl += `&waypoints=${waypoints}`;
      return mapsUrl;
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => window.open(buildMapsUrl(`${position.coords.latitude},${position.coords.longitude}`), '_blank'),
        () => window.open(buildMapsUrl(encodeURIComponent(pendingAddresses[0])), '_blank'),
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      window.open(buildMapsUrl(encodeURIComponent(pendingAddresses[0])), '_blank');
    }
  };

  const updateTemporaryNote = async () => {
    try {
      const trimmedNote = temporaryNote.trim();
      const { error: routeError } = await supabase.from('routes').update({ temporary_note: trimmedNote || null }).eq('id', routeId);
      if (routeError) throw routeError;

      if (trimmedNote) {
        const { data: existingNoteTasks } = await supabase.from('tasks').select('id').eq('route_id', routeId).eq('is_note', true).eq('status', 'pending');
        if (existingNoteTasks && existingNoteTasks.length > 0) {
          await supabase.from('tasks').update({ note_text: trimmedNote, updated_at: new Date().toISOString() }).eq('id', existingNoteTasks[0].id);
        } else {
          await supabase.from('tasks').insert({ company_id: user?.company_id, route_id: routeId, status: 'pending', is_note: true, note_text: trimmedNote });
        }
      } else {
        await supabase.from('tasks').delete().eq('route_id', routeId).eq('is_note', true).eq('status', 'pending');
      }

      setEditingNote(false);
      await syncData();
    } catch (error: unknown) {
      console.error('Error updating temporary note:', error);
    }
  };

  if (!route) {
    return (
      <div className="bg-background min-h-screen">
        <MobileHeader title="Route" showBackButton onBack={onBack} />
        <div className="flex items-center justify-center h-64">
          <div className="text-center space-y-2">
            <Info className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-muted-foreground">Route niet gevonden</p>
            <Button onClick={onBack} variant="outline" size="sm">Terug naar routes</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background pb-safe-area-inset-bottom">
      <MobileHeader
        title={route.name}
        showBackButton={!isEditMode}
        onBack={onBack}
        rightElement={isEditMode ? (
          <Button onClick={() => setIsEditMode(false)} variant="ghost" size="sm" className="text-blue-600 font-semibold">Klaar</Button>
        ) : null}
      />
      
      <RouteHeader
        route={route}
        sortedTasksCount={sortedTasks.length}
        completedTasksCount={completedTasks.length}
        editingNote={editingNote}
        onEditNote={() => setEditingNote(true)}
        onSetTemporaryNote={setTemporaryNote}
        offlinePendingCount={offlinePendingCount}
        offlineSyncing={offlineSyncing}
        isOnline={offlineAwareOnline}
        onSyncNow={offlineSyncAll}
      />

      <RouteActions
        isEditMode={isEditMode}
        showCompleted={showCompleted}
        completedTasksCount={completedTasks.length}
        sortedTasksCount={sortedTasks.length}
        onShowAddToRoute={() => setShowAddToRoute(true)}
        onOpenRouteInMaps={openRouteInMaps}
        onToggleShowCompleted={setShowCompleted}
      />

      {/* Tasks List */}
      <div className="px-4 py-3 space-y-3 pb-20">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={sortedTasks.map(task => task.id)} strategy={verticalListSortingStrategy}>
            {sortedTasks.map((task, index) => {
              if (task.is_note) {
                return (
                  <SortableNoteTask key={task.id} task={task} index={index} onComplete={handleTaskComplete} isEditMode={isEditMode} onLongPress={() => setIsEditMode(true)} isExpanded={expandedTaskId === task.id} onToggleExpand={toggleExpanded} />
                );
              }
              if (task.is_return) {
                const customer = customers.find(c => c.id === task.customer_id);
                return (
                  <SortableReturnTask key={task.id} task={task} customer={customer} index={index} onComplete={handleTaskComplete} openInMaps={openInMaps} isEditMode={isEditMode} onLongPress={() => setIsEditMode(true)} isExpanded={expandedTaskId === task.id} onToggleExpand={toggleExpanded} />
                );
              }
              const entity = getTaskEntity(task);
              if (!entity) return null;
              return (
                <SortableTask key={task.id} task={task} customer={entity} index={index} onComplete={handleTaskComplete} openInMaps={openInMaps} isEditMode={isEditMode} onLongPress={() => setIsEditMode(true)} isExpanded={expandedTaskId === task.id} onToggleExpand={toggleExpanded} estimatedArrival={taskEtas.get(task.id) || null} />
              );
            })}
          </SortableContext>
        </DndContext>

        {/* Completed Tasks */}
        {showCompleted && completedTasks.map((task) => {
          if (task.is_note) {
            return (
              <Card key={task.id} className="border-l-4 border-l-muted-foreground opacity-60 bg-muted">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Package className="w-4 h-4 text-muted-foreground" />
                        <h3 className="font-semibold text-foreground/70 text-sm">Route Notitie</h3>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{task.note_text}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => undoTask(task)} className="ml-2 h-9 touch-target active:scale-95">Ongedaan</Button>
                  </div>
                </CardContent>
              </Card>
            );
          }
          const entity = getTaskEntity(task);
          if (!entity) return null;
          return (
            <Card key={task.id} className="border-l-4 border-l-muted-foreground opacity-60">
              <CardContent className="p-3">
                <div className="space-y-2">
                  <div className="flex-1">
                    <h3 className="font-medium text-foreground/70 line-through text-sm mb-1">{entity.name}</h3>
                    <p className="text-xs text-muted-foreground line-through leading-tight">{entity.address}</p>
                    <p className="text-xs text-muted-foreground/70">#{(entity as any).customer_number || (entity as any).supplier_number}</p>
                    {task.notes && <p className="text-xs text-muted-foreground mt-1 italic">"{task.notes}"</p>}
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-muted text-muted-foreground text-xs px-1.5 py-0.5">Voltooid</Badge>
                      {(task.photo_urls?.length > 0 || task.photo_url) && (
                        <Badge variant="outline" className="text-xs px-1.5 py-0.5">📷 {(task.photo_urls?.length || 1)}</Badge>
                      )}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => undoTask(task)} className="text-gray-600 text-xs px-2 py-1 h-6">Ongedaan maken</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {sortedTasks.length === 0 && completedTasks.length === 0 && (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-gray-500 text-base mb-2">Geen taken in deze route</p>
              <p className="text-gray-400 text-sm mb-4">Voeg klanten toe aan deze route</p>
              <Button onClick={() => setShowAddToRoute(true)} className="bg-green-600 hover:bg-green-700">
                <Plus className="w-4 h-4 mr-2" />
                Eerste item toevoegen
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {completingTask && (
        <TaskCompletionModal
          customerName={getTaskEntity(completingTask)?.name || 'Onbekend'}
          onComplete={handleDetailedComplete}
          onCancel={() => setCompletingTask(null)}
          photoRequired={featureSettings?.photo_required_on_delivery || false}
          signatureRequired={featureSettings?.signature_required_on_delivery || false}
          failureReasonsEnabled={featureSettings?.failure_reasons_enabled ?? true}
          failureReasons={featureSettings?.failure_reasons}
          barcodeScanningEnabled={featureSettings?.barcode_scanning_enabled || false}
          customerBarcode={completingTask.customer_id ? customers.find(c => c.id === completingTask.customer_id)?.barcode || undefined : undefined}
        />
      )}

      {editingNote && (
        <Dialog open={editingNote} onOpenChange={setEditingNote}>
          <DialogContent className="sm:max-w-[425px] max-w-[90vw] mx-auto max-h-[85vh] overflow-y-auto top-[50%] translate-y-[-50%]">
            <DialogHeader>
              <DialogTitle className="text-base">Tijdelijke notitie bewerken</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <Textarea value={temporaryNote} onChange={(e) => setTemporaryNote(e.target.value)} placeholder="Voeg een tijdelijke notitie toe voor extra uitleg..." className="min-h-[120px] max-h-[40vh] resize-none" autoFocus />
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => { setEditingNote(false); setTemporaryNote(route?.temporary_note || ''); }} className="touch-target">Annuleren</Button>
                <Button onClick={updateTemporaryNote} disabled={temporaryNote === route?.temporary_note} className="touch-target">Opslaan</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {showAddToRoute && (
        <div className="fixed inset-0 z-50 bg-background overflow-hidden">
          <AddToRoute routeId={routeId} onClose={() => setShowAddToRoute(false)} onEntityAdded={() => syncData()} />
        </div>
      )}
    </div>
  );
};

export default RouteView;
