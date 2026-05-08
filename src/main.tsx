import { createRoot } from 'react-dom/client'
import { ThemeProvider } from 'next-themes'
import { QueryClientProvider } from '@tanstack/react-query'
import * as Sentry from '@sentry/react'
import App from './App.tsx'
import { queryClient } from './hooks/queries/queryClient'
import { clearStoredSession } from '@/integrations/supabase/client'
import { safeLocalStorage, safeSessionStorage } from '@/utils/browserStorage'
import { initWebVitals } from './utils/performance'
import { initSentry } from './config/sentry'
import './index.css'
import { logger } from '@/utils/logger';

const RUNTIME_RECOVERY_KEY = 'allparts-runtime-recovery-v1'

const hasCompletedRuntimeRecovery = () => {
  return (
    safeLocalStorage.getItem(RUNTIME_RECOVERY_KEY) === 'done' ||
    safeSessionStorage.getItem(RUNTIME_RECOVERY_KEY) === 'done'
  )
}

const markRuntimeRecoveryComplete = () => {
  safeLocalStorage.setItem(RUNTIME_RECOVERY_KEY, 'done')
  safeSessionStorage.setItem(RUNTIME_RECOVERY_KEY, 'done')
}

const recoverStaleRuntime = async () => {
  if (typeof window === 'undefined') return false

  try {
    if (hasCompletedRuntimeRecovery()) {
      return false
    }

    clearStoredSession()

    const registrations = 'serviceWorker' in navigator
      ? await navigator.serviceWorker.getRegistrations()
      : []

    const cacheKeys = typeof caches !== 'undefined'
      ? await caches.keys()
      : []

    await Promise.all(registrations.map((registration) => registration.unregister()))
    await Promise.all(cacheKeys.map((cacheKey) => caches.delete(cacheKey)))

    markRuntimeRecoveryComplete()

    return registrations.length > 0 || cacheKeys.length > 0
  } catch (error) {
    logger.warn('[RuntimeRecovery] Failed to reset stale caches', error)
    markRuntimeRecoveryComplete()
    return false
  }
}

// Initialize Sentry error monitoring
initSentry();

// Service worker registration handled in index.html to ensure proper PWA functionality

// Initialize Web Vitals monitoring in production
if (import.meta.env.PROD) {
  initWebVitals();
}

const root = document.getElementById("root")

if (!root) {
  throw new Error("Root element not found")
}

const renderApp = () => {
  try {
    createRoot(root).render(
      <Sentry.ErrorBoundary fallback={({ error, resetError }) => (
        <div style={{ padding: '20px', textAlign: 'center', fontFamily: 'Arial, sans-serif' }}>
          <h1>Er is iets misgegaan</h1>
          <p>De applicatie heeft een onverwachte fout ondervonden.</p>
          {import.meta.env.DEV && error instanceof Error && (
            <pre style={{ textAlign: 'left', fontSize: '12px', overflow: 'auto' }}>{error.message}</pre>
          )}
          <button onClick={resetError} style={{ padding: '10px 20px', marginTop: '10px', cursor: 'pointer' }}>
            Probeer opnieuw
          </button>
        </div>
      )}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <App />
          </ThemeProvider>
        </QueryClientProvider>
      </Sentry.ErrorBoundary>
    )
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error("Failed to render app:", error)
    }

    root.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;">
        <div style="position:relative;width:64px;height:64px;">
          <div style="width:64px;height:64px;border-radius:50%;border:2px solid transparent;border-top-color:#1e40af;animation:spin .8s linear infinite;"></div>
          <img src="/assets/allparts-a-logo-v2.png" alt="" style="position:absolute;inset:0;margin:auto;height:36px;width:auto;">
        </div>
        <style>@keyframes spin{to{transform:rotate(360deg)}}</style>
      </div>
    `
  }
}

void recoverStaleRuntime().then((shouldReload) => {
  // Never reload on the reset-password page — the reload would abort
  // the in-flight verifyOtp request and consume the one-time token
  // without the client receiving the session.
  const isResetPage = window.location.pathname === '/reset-password'
  if (shouldReload && !isResetPage) {
    window.location.reload()
    return
  }

  renderApp()
})
