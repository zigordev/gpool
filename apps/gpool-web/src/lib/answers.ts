import { notFound } from 'next/navigation';

export interface Answer<Data> {
  readonly data?: Data | undefined;
  readonly response: Response;
}

export function found<Data>({ data, response }: Answer<Data>, what: string): Data {
  if (response.status === 404 || response.status === 400) {
    notFound();
  }
  if (data === undefined) {
    throw new Error(`the API answered ${response.status} for ${what}`);
  }
  return data;
}
