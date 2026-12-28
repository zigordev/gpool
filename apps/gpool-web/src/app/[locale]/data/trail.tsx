import { Breadcrumbs, type PageLink } from '@zigordev/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../../lib/link.ts';

export interface TrailOptions {
  readonly links?: readonly PageLink[];
  readonly current: string;
}

export async function trail({ links = [], current }: TrailOptions) {
  const nav = await getTranslations('nav');
  const data = await getTranslations('data');
  return (
    <Breadcrumbs
      label={nav('breadcrumbs')}
      links={[{ href: '/data', label: data('title') }, ...links]}
      current={current}
      renderLink={(link) => <Link href={link.href} />}
    />
  );
}
