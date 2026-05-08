import { supabase } from "@/integrations/supabase/client";
import { logger } from '@/utils/logger';

export interface NotificationData {
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  action_url?: string;
  related_entity_type?: string;
  related_entity_id?: string;
}

export class WebNotificationService {
  private static instance: WebNotificationService;
  private registration: ServiceWorkerRegistration | null = null;
  private vapidPublicKey: string | null = null;

  private constructor() {}

  static getInstance(): WebNotificationService {
    if (!WebNotificationService.instance) {
      WebNotificationService.instance = new WebNotificationService();
    }
    return WebNotificationService.instance;
  }

  async initialize(): Promise<boolean> {
    if (!('serviceWorker' in navigator) || !('Notification' in window)) {
      logger.warn('This browser does not support notifications');
      return false;
    }

    try {
      // Use the already registered service worker from index.html
      this.registration = await navigator.serviceWorker.ready;
      logger.log('Service Worker ready for notifications');
      
      // Pre-fetch VAPID public key
      await this.fetchVapidPublicKey();
      
      return true;
    } catch (error) {
      console.error('Service Worker not available:', error);
      return false;
    }
  }

  private async fetchVapidPublicKey(): Promise<string> {
    if (this.vapidPublicKey) {
      return this.vapidPublicKey;
    }

    try {
      const { data, error } = await supabase.functions.invoke('get-vapid-public-key');
      
      if (error) {
        throw new Error(`Failed to fetch VAPID key: ${error.message}`);
      }
      
      if (!data?.publicKey) {
        throw new Error('No VAPID public key returned');
      }
      
      this.vapidPublicKey = data.publicKey;
      logger.log('VAPID public key fetched successfully');
      return this.vapidPublicKey;
    } catch (error) {
      console.error('Failed to fetch VAPID public key:', error);
      throw error;
    }
  }

  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      throw new Error('This browser does not support notifications');
    }

    let permission = Notification.permission;

    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    return permission;
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray as Uint8Array<ArrayBuffer>;
  }

  async subscribeToPush(userId: string): Promise<void> {
    if (!this.registration) {
      throw new Error('Service Worker not registered');
    }

    const reg = this.registration as any;

    const permission = await this.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Notification permission not granted');
    }

    try {
      // Get VAPID public key from server
      const vapidPublicKey = await this.fetchVapidPublicKey();
      
      // Get existing subscription or create new one
      let subscription = await (this.registration as any).pushManager.getSubscription();
      
      if (!subscription) {
        logger.log('Creating new push subscription...');
        subscription = await (this.registration as any).pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.urlBase64ToUint8Array(vapidPublicKey)
        });
        logger.log('Push subscription created successfully');
      } else {
        logger.log('Using existing push subscription');
      }

      // Extract keys from subscription
      const p256dhKey = subscription.getKey('p256dh');
      const authKey = subscription.getKey('auth');
      
      if (!p256dhKey || !authKey) {
        throw new Error('Failed to get subscription keys');
      }

      // Save subscription to database
      const subscriptionData = {
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh_key: this.arrayBufferToBase64(p256dhKey),
        auth_key: this.arrayBufferToBase64(authKey),
        user_agent: navigator.userAgent,
        is_active: true
      };

      const { error } = await supabase
        .from('push_subscriptions')
        .upsert(subscriptionData, {
          onConflict: 'user_id,endpoint'
        });

      if (error) {
        console.error('Failed to save subscription to database:', error);
        throw error;
      }

      logger.log('Push subscription saved successfully');
    } catch (error) {
      console.error('Failed to subscribe to push notifications:', error);
      throw error;
    }
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }

  async unsubscribeFromPush(userId: string): Promise<void> {
    if (!this.registration) {
      return;
    }

    try {
      const subscription = await (this.registration as any).pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
        logger.log('Browser push subscription removed');
      }

      // Remove from database
      const { error } = await supabase
        .from('push_subscriptions')
        .update({ is_active: false })
        .eq('user_id', userId);

      if (error) {
        console.error('Failed to update subscription in database:', error);
        throw error;
      }

      logger.log('Unsubscribed from push notifications');
    } catch (error) {
      console.error('Failed to unsubscribe from push notifications:', error);
      throw error;
    }
  }

  async showLocalNotification(data: NotificationData): Promise<void> {
    const permission = await this.requestPermission();
    if (permission !== 'granted') {
      logger.warn('Notification permission not granted');
      return;
    }

    const options: NotificationOptions = {
      body: data.message,
      icon: '/assets/allparts-a-logo-v2.png',
      badge: '/assets/allparts-a-logo-v2.png',
      tag: `${data.type}-${Date.now()}`, // Unique tag to allow multiple notifications
      data: {
        type: data.type,
        priority: data.priority,
        action_url: data.action_url,
        related_entity_type: data.related_entity_type,
        related_entity_id: data.related_entity_id,
        timestamp: Date.now()
      },
      requireInteraction: data.priority === 'urgent',
      silent: data.priority === 'low'
    };

    try {
      if (this.registration) {
        await this.registration.showNotification(data.title, options);
      } else {
        new Notification(data.title, options);
      }
    } catch (error) {
      console.error('Failed to show notification:', error);
    }
  }

  async saveNotificationToHistory(
    userId: string, 
    companyId: string, 
    data: NotificationData
  ): Promise<void> {
    if (!companyId) {
      logger.warn('No company ID provided for notification history');
      return;
    }

    const { error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        company_id: companyId,
        title: data.title,
        message: data.message,
        type: data.type || 'info',
        priority: data.priority || 'normal',
        action_url: data.action_url,
        related_entity_type: data.related_entity_type,
        related_entity_id: data.related_entity_id
      });

    if (error) {
      console.error('Failed to save notification to history:', error);
    }
  }

  // Check if push notifications are supported and available
  async checkPushSupport(): Promise<{
    supported: boolean;
    permission: NotificationPermission | null;
    subscribed: boolean;
  }> {
    const supported = 'serviceWorker' in navigator && 
                      'Notification' in window && 
                      'PushManager' in window;
    
    if (!supported) {
      return { supported: false, permission: null, subscribed: false };
    }

    const permission = Notification.permission;
    let subscribed = false;

    if (this.registration) {
      const subscription = await (this.registration as any).pushManager.getSubscription();
      subscribed = subscription !== null;
    }

    return { supported, permission, subscribed };
  }
}

// Export singleton instance
export const notificationService = WebNotificationService.getInstance();
