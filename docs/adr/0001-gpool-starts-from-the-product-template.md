# 0001. Gpool starts from the product template

- Status: accepted
- Date: 2026-12-28
- Supersedes: none

## Context

Gpool is a new product of the zigordev platform. A football pool for friends, families and offices. Every product starts as a copy of toolkit's product template at one release, so that all of them have the same shape from their first day, as toolkit's handbook page [New products](https://github.com/zigordev/toolkit/blob/main/docs/handbook/new-products.md) says.

## Decision

- Gpool is the public repo `zigordev/gpool`, made on 2026-12-28 by `zigordev new-product` from the template at v1.116.1, toolkit's commit cc94659.
- It takes the API and the web app, and leaves out the phone app. The API keeps its routes for phones, which nothing calls, so that a phone app can come later without a change to the API.
- Its PostgreSQL listens on `127.0.0.1:5434` on the laptop, a port that no other product uses.
- Its pipeline has no Deploy job until Gpool may be seen, as [How Gpool reaches production](../cloud-first-deploy.md) says.

## Consequences

- It starts with what every product gets: the design system, both languages, sign-in, telemetry, the pipeline, the contract and the user manual.
- Until its own pages replace them, it shows the template's examples under its own name: the notes, the greeting and the test push.
- New versions of the packages arrive through Renovate. A new part of the template itself does not arrive by itself: it comes in a pull request that copies it in.

## Alternatives considered

- **Start from an empty repo.** Every choice and every safeguard of the platform would be made again by hand, and each product would answer them in its own way.
- **Take the phone app too.** Its screen tests, its Expo updates and its builds would run on every pull request, for an app that nobody plans yet.
