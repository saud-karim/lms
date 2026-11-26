import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Providers } from '@/app/providers';
import { AppRoutes } from '@/app/router';
import '@/styles/prototype.css';
import '@/styles/app.css';

async function enableMocks() {
  if (import.meta.env.VITE_API_MOCK !== 'true') return;
  const { startMocks } = await import('@/mocks/browser');
  await startMocks();
}

void enableMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter future={{ v7_relativeSplatPath: true }}>
        <Providers>
          <AppRoutes />
        </Providers>
      </BrowserRouter>
    </StrictMode>,
  );
});
