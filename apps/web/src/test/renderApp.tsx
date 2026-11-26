import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Providers, makeQueryClient } from '@/app/providers';
import { AppRoutes } from '@/app/router';

export function renderApp(path = '/login') {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0 } });
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_relativeSplatPath: true }}>
      <Providers client={client}><AppRoutes /></Providers>
    </MemoryRouter>,
  );
}
