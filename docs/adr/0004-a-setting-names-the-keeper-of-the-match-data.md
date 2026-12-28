# 0004. A setting names the keeper of the match data

- Status: accepted
- Date: 2026-12-28
- Supersedes: none

## Context

One person enters the teams, the matches and the results that every pool counts with. Gpool's plan calls them the keeper: the owner, or someone the owner names. Anyone can sign up, so the API has to tell the keeper from everyone else, and a mistake here would let a stranger change the results of every pool.

An email address is personal data, so it never goes into the public repo.

## Decision

- The setting `KEEPER_EMAILS` holds the keeper's email address, or several with commas between them. In production it comes from `/gpool/KEEPER_EMAILS` in Parameter Store, which only the owner writes.
- A person is the keeper when their address is on that list and they have confirmed it. Capital letters make no difference.
- The API checks this on every request for the match data, before it looks at the request itself. It answers 401 without a session and 403 to anyone else, and the live updates of these pages follow the same rule.
- `GET /api/v1/me` says whether a person is the keeper. The web app shows the keeper one entry more in the account menu. On the keeper's pages it asks a visitor to sign in, and answers any other person with its 404 page.
- While the setting is empty, nobody is the keeper.

## Consequences

- Naming another keeper takes a new value from the owner and a deploy, and so does taking one off.
- An address on the list gives nothing to anyone until its owner signs up and confirms it.
- The deploy stops while the name is missing from Parameter Store, as it does for every name in `.env.production.example`.
- Each page of a person who is signed in asks the API one thing more: whether they are the keeper.

## Alternatives considered

- **The list, and a page where a keeper names others.** No command and no deploy for a second keeper. It is one table, one page and one more way in to protect, for a job that one person does today. The owner chose the list alone on 2026-12-28. The page can still come later, with the list as the way to name the first keeper.
- **The first person who signs up is the keeper.** Whoever finds the address first would own the results.
- **A mark in the database, set by hand.** Nothing in production is changed by hand, and nobody would see who set it.
