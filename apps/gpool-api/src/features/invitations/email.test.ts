import { type EmailTemplate, type Language, languages, placeholdersOf } from '@zigordev/email';
import { theme, themeOf } from '@zigordev/email/build';
import { describe, expect, it } from 'vitest';
import { poolEmails } from '../../generated/emails.ts';
import { type PoolEmailKind, poolEmailKinds, poolEmailTexts, renderPoolEmails } from './email.ts';

const copies = poolEmailKinds.flatMap((kind) =>
  languages.map((language): [PoolEmailKind, Language, EmailTemplate] => [
    kind,
    language,
    poolEmails[kind][language],
  ])
);

const places: Record<PoolEmailKind, string[]> = {
  'join-request': ['link', 'name', 'pool', 'site'],
  'let-in': ['link', 'name', 'pool', 'site'],
  declined: ['pool', 'site'],
};

describe('the emails of the pools', () => {
  it('are saved as they are written: run "pnpm --dir apps/gpool-api run emails" after a change', async () => {
    expect(poolEmails).toEqual(await renderPoolEmails());
  });

  it.each(copies)('%s in %s names its places, and nobody in its subject', (kind, _, template) => {
    expect(placeholdersOf(template).toSorted()).toEqual(places[kind]);
    expect(template.subject).not.toMatch(/[{}]/);
  });

  it.each(copies)('%s in %s says the same as a page and as plain text', (kind, language, copy) => {
    const { heading, footer } = poolEmailTexts[kind][language];

    expect(copy.html).toContain(`lang="${language}"`);
    for (const text of [heading, footer]) {
      expect(copy.html).toContain(text);
      expect(copy.text.replaceAll(/\s+/g, ' ')).toContain(text);
    }
  });

  it.each(copies)(
    '%s in %s shows the logo and the name, in the colours of Gpool',
    (_, __, copy) => {
      expect(copy.html).toContain('src="{{site}}/logo/email.png"');
      expect(copy.html).toContain('>Gpool</td>');
      expect(copy.text).toMatch(/^Gpool\n/);
      expect(copy.html).toContain(themeOf('gpool').colors.page);
      expect(copy.html).not.toContain(theme.colors.page);
    }
  );
});
