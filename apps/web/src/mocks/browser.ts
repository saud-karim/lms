import { getResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import { API_BASE } from '@/app/api/client';
import { handlers } from './handlers';

/**
 * Start the mock API. Prefers the Service Worker; where service workers are unavailable
 * (embedded webviews, some private modes) it falls back to an in-page fetch interceptor
 * that runs the same handlers.
 */
export async function startMocks() {
  try {
    await setupWorker(...handlers).start({ onUnhandledRequest: 'bypass', quiet: true });
  } catch {
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const req = new Request(input, init);
      if (req.url.startsWith(API_BASE)) {
        const res = await getResponse(handlers, req);
        if (res) return res;
      }
      return realFetch(input, init);
    };
    console.info('[mocks] Service Worker unavailable, using in-page fetch interceptor');
  }
}
