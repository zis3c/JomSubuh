import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import App from '@/App';
import AppErrorBoundary from '@/components/AppErrorBoundary';
import { logConsoleBanner } from '@/utils/consoleBanner';
import { reportClientError } from '@/services/apiClient';

logConsoleBanner();

window.addEventListener('error', (event) => {
  reportClientError(event.error ?? event.message, 'window.error');
});

window.addEventListener('unhandledrejection', (event) => {
  reportClientError(event.reason, 'unhandledrejection');
});

if ('serviceWorker' in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  const checkForUpdate = () => {
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => undefined);
  };
  window.addEventListener('focus', checkForUpdate);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);
