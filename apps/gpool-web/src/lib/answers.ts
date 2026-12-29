import { notFound } from 'next/navigation';

export interface Answer<Data> {
  readonly data?: Data | undefined;
  readonly response: Response;
}

export function isMissing({ response }: Answer<unknown>): boolean {
  return response.status === 404 || response.status === 400;
}

export function found<Data>(answer: Answer<Data>, what: string): Data {
  if (isMissing(answer)) {
    notFound();
  }
  if (answer.data === undefined) {
    throw new Error(`the API answered ${answer.response.status} for ${what}`);
  }
  return answer.data;
}
