# 0002. The template's examples go before Gpool's own pages come

- Status: accepted
- Date: 2026-12-28
- Supersedes: the line of [0001](0001-gpool-starts-from-the-product-template.md) that shows the template's examples until Gpool's own pages replace them

## Context

Gpool started on 2026-12-28 as a copy of toolkit's product template at v1.116.1, as [record 0001](0001-gpool-starts-from-the-product-template.md) says. The copy carries the template's examples: a greeting behind the flag `friendly-greeting`, notes with their pages, their table and their live updates, API keys whose only scopes are those of the notes, and a test push to a phone.

Gpool uses none of them. Its plan, which the owner agreed to on 2026-12-17, takes them out first, so that no later change carries code and tests for something that Gpool does not do.

Not everything beside the examples is an example. Every person of Gpool signs in. And the owner's answer on phones, on 2026-12-17, is that the web app comes first, and the phone app and the stores later.

## Decision

- The greeting with its flag, the notes with their pages and their table, live updates, the API keys and the test push go.
- The migration `0006_drop_notes` deletes the table `notes`. Its pull request waits for the owner's label `destructive-migration`.
- Sign-in stays, with its pages, its tables and its emails.
- The two routes that register and remove a phone stay, with their table, and so does the part of the consumer that forgets a phone Firebase no longer knows. Nothing calls them yet, as record 0001 decides.
- The typed client and its generator stay, and so do the web app's two ways to use the client: `server-api.ts` on the server and `browser-api.ts` in the browser. Gpool's next pages are the first to call them.
- The flags file stays, with no flag in it.
- Only a person reaches the API, with the session that sign-in gives them. API keys come back from the template when a program has to call it.
- `@zigordev/live` comes back from the template with the first write that changes what an open page shows.
- The start page says what Gpool is, and leads to sign-in and sign-up. The four places of a pool, Matches, Picks, Standings and Pool, come together with the pools, because the address of each one names a pool.

## Consequences

- Production needs three secrets: `POSTGRES_PASSWORD`, `GPOOL_API_DATABASE_PASSWORD` and `KAFKA_PASSWORD`. Nothing reads the stored `/gpool/GPOOL_API_KEYS` any more, which holds an empty list. Deleting it is the owner's to do.
- No note of a person is lost. Gpool has never been deployed, so the table exists only on laptops and in tests. The migrations that made it stay in `drizzle/`, and they show how to make it again.
- Until the pools come, a person can make an account and look after it, and do nothing else.
- The tests that used the greeting and the notes prove the same wiring another way. The process tests of both apps ask who is signed in, and the journey reads the account page, signs out, and finds that page closed.
- The rest of record 0001 stands.

## Alternatives considered

- **Keep the examples until Gpool's own pages replace them, as record 0001 had it.** Every change until then would carry the notes, their tests and their texts in two languages, and a person who signs up would find a notebook.
- **Take the routes for phones out too, as the CV did.** The CV has no accounts and plans no app. For Gpool it would mean one migration to delete the table now and one to make it again later.
- **Keep API keys and live updates with nothing to use them.** A setting, a stored secret and a stream that stays open, for no caller.
- **Add the four places now, empty.** With no pool they could show only made-up data.
