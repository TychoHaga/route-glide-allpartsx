import React, { createContext, useContext, ReactNode } from 'react';
import { useNotifications } from '@/hooks/useNotifications';

interface NotificationContextType {
  notifications: any[];
  preferences: any;
  isSubscribed: boolean;
  isLoading: boolean;
  unreadCount: number;
  savePreferences: (preferences: any) => void;
  subscribeToPushNotifications: () => void;
  unsubscribeFromPushNotifications: () => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  sendNotification: (data: any, targetUserId?: string, companyId?: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotificationContext = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotificationContext must be used within a NotificationProvider');
  }
  return context;
};

interface NotificationProviderProps {
  children: ReactNode;
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({ children }) => {
  const notificationState = useNotifications();

  return (
    <NotificationContext.Provider value={notificationState}>
      {children}
    </NotificationContext.Provider>
  );
};