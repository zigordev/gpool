import createClient, { type Client } from 'openapi-fetch';
import type { paths } from './generated/schema.ts';

export type { operations, paths } from './generated/schema.ts';

export interface ClientOptions {
  readonly baseUrl: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly fetch?: typeof globalThis.fetch;
}

export type GpoolApiClient = Client<paths>;

export function createGpoolApiClient(options: ClientOptions): GpoolApiClient {
  return createClient<paths>({
    baseUrl: options.baseUrl,
    ...(options.headers === undefined ? {} : { headers: options.headers }),
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  });
}
