import { useState, useEffect, useCallback } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { notificationService, NotificationData } from "@/services/WebNotificationService";
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from "@/hooks/use-toast";

export interface NotificationPreferences {
  task_completion: boolean;
  route_changes: boolean;
  system_alerts: boolean;
  performance_reports: boolean;
  daily_summary: boolean;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  priority: string;
  is_read: boolean;
  action_url?: string;
  created_at: string;
  read_at?: string;
}

export const useNotifications = () => {
  const { user } = useSimpleAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    task_completion: true,
    route_changes: true,
    system_alerts: true,
    performance_reports: false,
    daily_summary: true,
  });
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Initialize notification service
  useEffect(() => {
    if (user) {
      initializeNotifications();
    }
  }, [user]);

  // Load notifications and preferences
  useEffect(() => {
    if (user) {
      loadNotifications();
      loadPreferences();
      loadSubscriptionStatus();
    }
  }, [user]);

  // Subscribe to real-time notification updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`notifications-${user.company_id}-${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`
      }, (payload) => {
        const newNotification = payload.new as Notification;
        setNotifications(prev => [newNotification, ...prev]);
        setUnreadCount(prev => prev + 1);
        
        // Show local notification if preferences allow it
        showLocalNotificationIfAllowed(newNotification);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, preferences]);

  const initializeNotifications = async () => {
    try {
      await notificationService.initialize();
      setIsLoading(false);
    } catch (error) {
      console.error('Failed to initialize notifications:', error);
      setIsLoading(false);
    }
  };

  const loadNotifications = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      setNotifications(data || []);
      setUnreadCount(data?.filter(n => !n.is_read).length || 0);
    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  };

  const loadPreferences = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setPreferences({
          task_completion: data.task_completion,
          route_changes: data.route_changes,
          system_alerts: data.system_alerts,
          performance_reports: data.performance_reports,
          daily_summary: data.daily_summary,
        });
      } else {
        // Create default preferences
        await savePreferences(preferences);
      }
    } catch (error) {
      console.error('Failed to load notification preferences:', error);
    }
  };

  const loadSubscriptionStatus = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('push_subscriptions')
        .select('is_active')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      setIsSubscribed(!!data);
    } catch (error) {
      console.error('Failed to load subscription status:', error);
    }
  };

  const savePreferences = async (newPreferences: NotificationPreferences) => {
    if (!user) return;

    try {
      // Verify profile exists before attempting to save
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile) {
        console.error('Profile not found for user:', user.id);
        toast({
          title: "Fout",
          description: "Gebruikersprofiel niet gevonden. Probeer opnieuw in te loggen.",
          variant: "destructive",
        });
        return;
      }

      const { error } = await supabase
        .from('notification_preferences')
        .upsert({
          user_id: user.id,
          ...newPreferences
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      setPreferences(newPreferences);
      toast({
        title: "Voorkeuren Opgeslagen",
        description: "Uw notificatie voorkeuren zijn bijgewerkt.",
      });
    } catch (error) {
      console.error('Failed to save preferences:', error);
      toast({
        title: "Fout",
        description: "Kon voorkeuren niet opslaan.",
        variant: "destructive",
      });
    }
  };

  const subscribeToPushNotifications = async () => {
    if (!user) return;

    try {
      await notificationService.subscribeToPush(user.id);
      setIsSubscribed(true);
      toast({
        title: "Notificaties Ingeschakeld",
        description: "U ontvangt nu push notificaties.",
      });
    } catch (error) {
      console.error('Failed to subscribe to push notifications:', error);
      toast({
        title: "Fout",
        description: "Kon notificaties niet inschakelen.",
        variant: "destructive",
      });
    }
  };

  const unsubscribeFromPushNotifications = async () => {
    if (!user) return;

    try {
      await notificationService.unsubscribeFromPush(user.id);
      setIsSubscribed(false);
      toast({
        title: "Notificaties Uitgeschakeld",
        description: "U ontvangt geen push notificaties meer.",
      });
    } catch (error) {
      console.error('Failed to unsubscribe from push notifications:', error);
      toast({
        title: "Fout",
        description: "Kon notificaties niet uitschakelen.",
        variant: "destructive",
      });
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ 
          is_read: true, 
          read_at: new Date().toISOString() 
        })
        .eq('id', notificationId);

      if (error) throw error;

      setNotifications(prev => 
        prev.map(n => 
          n.id === notificationId 
            ? { ...n, is_read: true, read_at: new Date().toISOString() }
            : n
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('notifications')
        .update({ 
          is_read: true, 
          read_at: new Date().toISOString() 
        })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (error) throw error;

      setNotifications(prev => 
        prev.map(n => ({ ...n, is_read: true, read_at: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const showLocalNotificationIfAllowed = useCallback((notification: Notification) => {
    const shouldShow = () => {
      switch (notification.type) {
        case 'task_completion':
          return preferences.task_completion;
        case 'route_change':
          return preferences.route_changes;
        case 'system_alert':
          return preferences.system_alerts;
        case 'performance_report':
          return preferences.performance_reports;
        case 'daily_summary':
          return preferences.daily_summary;
        default:
          return true;
      }
    };

    if (shouldShow()) {
      notificationService.showLocalNotification({
        title: notification.title,
        message: notification.message,
        type: notification.type as any,
        priority: notification.priority as any,
        action_url: notification.action_url,
      });
    }
  }, [preferences]);

  const sendNotification = async (data: NotificationData, targetUserId?: string, companyId?: string) => {
    if (!user) return;

    try {
      // Get user's company ID from profile instead of user metadata
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();
      
      const finalCompanyId = companyId || profile?.company_id;
      const finalTargetUserId = targetUserId || user.id;

      // Save to database
      await notificationService.saveNotificationToHistory(
        finalTargetUserId,
        finalCompanyId,
        data
      );

      // Send push notification via edge function
      try {
        const { error: pushError } = await supabase.functions.invoke('send-push-notification', {
          body: {
            payload: {
              title: data.title,
              body: data.message,
              icon: '/manifest.json',
              action_url: data.action_url,
              type: data.type,
              priority: data.priority,
              targetUserId: finalTargetUserId,
              companyId: finalCompanyId
            }
          }
        });

        if (pushError) {
          console.error('Failed to send push notification:', pushError);
        }
      } catch (pushError) {
        console.error('Push notification error:', pushError);
      }

      // Show local notification if it's for current user
      if (!targetUserId || targetUserId === user.id) {
        await notificationService.showLocalNotification(data);
      }
    } catch (error) {
      console.error('Failed to send notification:', error);
    }
  };

  return {
    notifications,
    preferences,
    isSubscribed,
    isLoading,
    unreadCount,
    savePreferences,
    subscribeToPushNotifications,
    unsubscribeFromPushNotifications,
    markAsRead,
    markAllAsRead,
    sendNotification,
  };
};