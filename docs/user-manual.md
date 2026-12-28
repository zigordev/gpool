# What a user can do with Gpool

This page describes every part of Gpool as the people who use it see it, screen by screen and flow by flow. Its users are a visitor and a person with an account. The pools, the picks and the standings are not here yet: each joins this page with the pull request that builds it. Every page exists in English and in Spanish, and follows the person's light or dark setting.

Every pull request that changes what a person can see or do changes this page too, so it always describes the app as it works.

## A visitor

| Flow                   | Where                                                                            | What happens                                                                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open the page          | <https://gpool.zigordev.com>, or <http://gpool.localhost> on the laptop          | The top bar shows the logo and the name, and stays at the top of the screen while the page scrolls. The page says what Gpool is, with "Sign in" and "Sign up" |
| Find the tab           | The browser's tab, a bookmark, or the home screen of a phone that saved the page | The logo marks it                                                                                                                                             |
| Share a page           | A page's address, pasted into a chat or a social site                            | The preview shows the logo as the page's picture                                                                                                              |
| Ask whether it is well | `/health` at the same address                                                    | JSON with `status`, the service's name, the `version` that runs, and the state of what it needs                                                               |

## A person with an account

| Flow                     | Where                                | What happens                                                                                                                                                                                           |
| ------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sign up                  | `/sign-up`                           | An email and a password. An email to confirm the address arrives from `no-reply@zigordev.com`, in the language the browser asks for                                                                    |
| Confirm the address      | The button in that email             | Confirms the address and signs the person in                                                                                                                                                           |
| Sign in                  | `/sign-in`                           | With the password, Google or a passkey. A person who turned on two-factor goes on to `/two-factor`, for the authenticator's code or a backup code                                                      |
| Open the page, signed in | `/`                                  | The same page, with "Your account" in place of "Sign in" and "Sign up"                                                                                                                                 |
| Look after the account   | `/account`                           | Add a passkey, turn on two-factor, sign out, or delete the account, which an email confirms                                                                                                            |
| Choose light or dark     | The account menu in the top bar      | System, Light or Dark, kept in the cookie `gpool.mode`. System follows the device's setting                                                                                                            |
| Change the language      | The language selector in the top bar | English or Spanish, each named in its own language. Each is a link to the same page in that language: English at `/account`, Spanish at `/es/account`. A link someone shares opens in its own language |

Someone who tries to sign up with an address that already has an account gets no error on the page. The owner of the address gets an email instead, at most once in ten minutes.

## The API

The web app is the API's one caller, with the session of the person who is signed in. No program has a key of its own.

| Flow                     | Request            | Answer                                                                                              |
| ------------------------ | ------------------ | --------------------------------------------------------------------------------------------------- |
| Read who is signed in    | `GET /api/v1/me`   | 200 with the person's id, name and email, and whether the email is confirmed. 401 without a session |
| Read the API's own pages | `GET /api/v1/docs` | The OpenAPI pages, with every request and every error, for anyone                                   |

Two more routes register and remove a phone that receives push messages. Nothing calls them until Gpool has a phone app.

Every error is a problem in the platform's format: `type`, `title`, `status`, `detail`, `instance`, and a stable `code` with its `params`.

## Critical paths

Sign-up with its email, sign-in and the health route are the critical paths.

- Every sign-in path runs against a real PostgreSQL and a real Kafka in `apps/gpool-api/src/features/account/sign-in.db.test.ts`, with a stand-in for the notifications service. It also registers and removes a person's phones.
- The API's routes are tested on a real PostgreSQL, and the web app's routes on their own and as the built server.
- The browser tests click through every form in Chromium, as a person would, and then open every page in English and Spanish, in light and in dark, with axe and the content security policy.
- The journey, `apps/gpool-web/journeys/sign-in.test.ts`, signs in, reads the account page and signs out against the containers, and fails a page above the speed budget.
