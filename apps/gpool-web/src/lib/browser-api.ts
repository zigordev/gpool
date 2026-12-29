'use client';

import { createGpoolApiClient } from 'gpool-api-client';
import createQueryHooks from 'openapi-react-query';
import { pageLocale } from './navigate.ts';

const client = createGpoolApiClient({ baseUrl: '' });

client.use({
  onRequest({ request }) {
    request.headers.set('accept-language', pageLocale());
    return request;
  },
});

export const browserApi = createQueryHooks(client);
