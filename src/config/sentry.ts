import * as Sentry from '@sentry/react';
import { isProduction } from './env';

/**
 * Sentry Configuration
 * Initializes error monitoring, performance tracking, and user context
 */
export const initSentry = () => {
  if (!isProduction) {
    console.log('[Sentry] Skipping initialization in development mode');
    return;
  }

  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    
    // Environment and release tracking
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_APP_VERSION || 'development',
    
    // Performance monitoring
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    
    // Performance traces sample rate (10% in production)
    tracesSampleRate: 0.1,
    
    // Session replay sample rate
    replaysSessionSampleRate: 0.1, // 10% of sessions
    replaysOnErrorSampleRate: 1.0, // 100% of sessions with errors
    
    // Error filtering
    beforeSend(event, hint) {
      // Filter out development errors
      if (event.environment === 'development') {
        return null;
      }
      
      // Filter out known non-critical errors
      const error = hint.originalException as Error;
      if (error?.message?.includes('ResizeObserver loop')) {
        return null;
      }
      
      return event;
    },
    
    // Breadcrumb filtering
    beforeBreadcrumb(breadcrumb) {
      // Don't log sensitive data in console breadcrumbs
      if (breadcrumb.category === 'console') {
        const message = breadcrumb.message || '';
        if (message.includes('password') || message.includes('token')) {
          return null;
        }
      }
      return breadcrumb;
    },
  });
};

/**
 * Set user context for Sentry
 */
export const setSentryUser = (user: { id: string; email: string; role?: string; company_id?: string } | null) => {
  if (user) {
    Sentry.setUser({
      id: user.id,
      email: user.email,
      role: user.role,
      company_id: user.company_id,
    });
  } else {
    Sentry.setUser(null);
  }
};

/**
 * Add custom breadcrumb for critical flows
 */
export const addBreadcrumb = (category: string, message: string, data?: Record<string, any>, level: Sentry.SeverityLevel = 'info') => {
  Sentry.addBreadcrumb({
    category,
    message,
    data,
    level,
    timestamp: Date.now() / 1000,
  });
};

/**
 * Capture exception manually
 */
export const captureException = (error: Error, context?: Record<string, any>) => {
  if (context) {
    Sentry.setContext('custom', context);
  }
  Sentry.captureException(error);
};

/**
 * Capture message manually
 */
export const captureMessage = (message: string, level: Sentry.SeverityLevel = 'info', context?: Record<string, any>) => {
  if (context) {
    Sentry.setContext('custom', context);
  }
  Sentry.captureMessage(message, level);
};
