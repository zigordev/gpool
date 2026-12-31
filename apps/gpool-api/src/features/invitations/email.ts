import type { EmailTemplate, Language } from '@zigordev/email';
import {
  EmailButton,
  EmailFooter,
  EmailHeading,
  EmailLayout,
  EmailText,
  renderTemplate,
} from '@zigordev/email/build';
import { createElement as h, type ReactElement } from 'react';
import { product } from '../../product.ts';

export const poolEmailKinds = ['join-request', 'let-in', 'declined'] as const;

export type PoolEmailKind = (typeof poolEmailKinds)[number];

export type PoolEmails = Record<PoolEmailKind, Record<Language, EmailTemplate>>;

interface Texts {
  readonly subject: string;
  readonly heading: string;
  readonly text: string;
  readonly button?: string;
  readonly footer: string;
}

export const poolEmailTexts: Record<PoolEmailKind, Record<Language, Texts>> = {
  'join-request': {
    en: {
      subject: 'Someone asks to join your pool',
      heading: '{{name}} asks to join {{pool}}',
      text: 'They opened the invite link of the pool. Select the button to let them in or to decline.',
      button: 'See who asks',
      footer: 'You get this email because you are an admin of {{pool}} on Gpool.',
    },
    es: {
      subject: 'Alguien pide entrar en tu porra',
      heading: '{{name}} pide entrar en {{pool}}',
      text: 'Ha abierto el enlace de invitación de la porra. Selecciona el botón para dejarle entrar o rechazar la petición.',
      button: 'Ver quién lo pide',
      footer: 'Recibes este correo porque administras {{pool}} en Gpool.',
    },
  },
  'let-in': {
    en: {
      subject: 'You are in the pool',
      heading: 'You are in {{pool}}',
      text: '{{name}} let you in. Select the button to open the pool.',
      button: 'Open the pool',
      footer: 'You get this email because you asked to join {{pool}} on Gpool.',
    },
    es: {
      subject: 'Ya estás en la porra',
      heading: 'Ya estás en {{pool}}',
      text: '{{name}} te ha dejado entrar. Selecciona el botón para abrir la porra.',
      button: 'Abrir la porra',
      footer: 'Recibes este correo porque pediste entrar en {{pool}} en Gpool.',
    },
  },
  declined: {
    en: {
      subject: 'Your request to join a pool',
      heading: 'This time it is a no from {{pool}}',
      text: 'Your request to join was declined. If you think that is a mistake, ask the person who sent you the link.',
      footer: 'You get this email because you asked to join {{pool}} on Gpool.',
    },
    es: {
      subject: 'Tu petición para entrar en una porra',
      heading: 'Esta vez no entras en {{pool}}',
      text: 'Tu petición para entrar se ha rechazado. Si crees que es un error, habla con la persona que te envió el enlace.',
      footer: 'Recibes este correo porque pediste entrar en {{pool}} en Gpool.',
    },
  },
};

function PoolEmail({ lang, texts }: { readonly lang: Language; readonly texts: Texts }) {
  return h(
    EmailLayout,
    { lang, product, preview: texts.heading, footer: h(EmailFooter, null, texts.footer) },
    h(EmailHeading, null, texts.heading),
    h(EmailText, null, texts.text),
    texts.button === undefined ? null : h(EmailButton, { href: '{{link}}' }, texts.button)
  );
}

function render(kind: PoolEmailKind, lang: Language): Promise<EmailTemplate> {
  const texts = poolEmailTexts[kind][lang];
  const email: ReactElement = h(PoolEmail, { lang, texts });
  return renderTemplate(email, texts.subject);
}

export async function renderPoolEmails(): Promise<PoolEmails> {
  const rendered = poolEmailKinds.map(
    async (kind) => [kind, { en: await render(kind, 'en'), es: await render(kind, 'es') }] as const
  );
  return Object.fromEntries(await Promise.all(rendered)) as PoolEmails;
}
