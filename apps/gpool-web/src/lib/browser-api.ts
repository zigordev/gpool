'use client';

import { createGpoolApiClient } from 'gpool-api-client';
import createQueryHooks from 'openapi-react-query';

export const browserApi = createQueryHooks(createGpoolApiClient({ baseUrl: '' }));
