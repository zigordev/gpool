# Gpool

A football pool for friends, families and offices.

It was made on 2026-12-28 as a copy of [toolkit](https://github.com/zigordev/toolkit)'s product template at v1.116.1, as [record 0001](docs/adr/0001-gpool-starts-from-the-product-template.md) says. The template's examples are gone, as [record 0002](docs/adr/0002-the-templates-examples-go-before-gpools-own-pages-come.md) says. So far it holds a front page for visitors, sign-in, the account page, the keeper's pages, where one person enters the competitions with their teams, squads, matches and results, and the pools, which anyone with an account can make from a ready-made set of rules, others join with an invite link, and their admins look after. The members of a pool pick the score of each match until it starts, or until an earlier moment that an admin has chosen, and see everyone's picks from then on. In a tournament each of them can also fill in a bracket before the first match, from the order of the groups to the champion, and every team that gets as far as they said earns them points. Each result gives its points and moves the standings of every pool that follows it. An admin can change what the picks earn at any time, and whether the pool plays the bracket, and every point follows.

## What it is

A product on the platform is an API and a web app that is one of its clients. This is the smallest product of that shape, wired with the shared packages, `@zigordev/*`.

| Path                              | What it holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/gpool-api`                  | The API: a Fastify service on `@zigordev/api` with sign-in, whose emails it sends to the notifications service over Kafka, the competitions with their seasons, teams, squads, matches and results, the pools with their rules, their members, their invite links, their history, their picks, their brackets and their standings, the jobs that count the points, and the phones that receive push messages. Its flags in `flags.json`, its migrations in `drizzle/`, its `openapi.json` and its `Dockerfile` |
| `apps/gpool-web`                  | The web app: a Next.js app with a front page for visitors, the sign-in pages, the pages of a pool and of its invite link, the keeper's pages, its texts in `messages/en.json` and `messages/es.json`, its inlang project in `project.inlang/`, and the `Dockerfile` of it                                                                                                                                                                                                                                      |
| `packages/gpool-api-client`       | The API's typed client: the types written from `openapi.json`, and `createGpoolApiClient()` on openapi-fetch                                                                                                                                                                                                                                                                                                                                                                                                   |
| `packages/gpool-client-generator` | The one package that writes those types, with openapi-typescript on its own TypeScript 5.9.3                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `packages/gpool-bracket`          | Works out a bracket from what a person tapped: which teams meet in each match, and how many picks are missing. Both apps use it                                                                                                                                                                                                                                                                                                                                                                                |
| `compose.yaml`                    | The whole product as it runs everywhere: both apps, the API's migrate job and the product's PostgreSQL, each with its limits and health check                                                                                                                                                                                                                                                                                                                                                                  |
| `compose.local.yaml`              | What differs on the laptop: the images are built here, and the address is `gpool.localhost`                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `compose.production.yaml`         | What differs in production: the address, and that the deploy runs the migrate job itself                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `compose.test.ts`                 | The test that holds the three compose files and the two Dockerfiles to the container rules                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `package.json`                    | The scripts `local:up`, `local:down`, `local:reset`, `check:contract` and `test:journeys`                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `.env.production.example`         | The names of the secrets that production needs. Only the names: the values live in AWS Parameter Store                                                                                                                                                                                                                                                                                                                                                                                                         |
| `docs/user-manual.md`             | The user manual: every part of the app, screen by screen and flow by flow, as the people who use it see it                                                                                                                                                                                                                                                                                                                                                                                                     |
| `docs/local-first-start.md`       | From a laptop with nothing installed to the product running in containers                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `docs/cloud-first-deploy.md`      | How a merge reaches production, and the list of what is still missing until it does                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `.github/workflows/ci.yml`        | The product's caller: the pipeline on every pull request, then publish and, once the product is live, deploy on every merge to `main`                                                                                                                                                                                                                                                                                                                                                                          |
| `.github/workflows/rerun.yml`     | Runs a pull request's jobs again when none of GitHub's machines picked them up, as toolkit's record 0095 says. toolkit holds the same file                                                                                                                                                                                                                                                                                                                                                                     |

Its product name is `gpool`, and each app's name starts with it, such as `gpool-api` and `gpool-web`. Every app has one name, in its folder, its package, its compose service, its image and its telemetry.

## What it is built with

| Tool                              | What it does here                                                                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js 26                        | Runs both apps. The API's TypeScript files run directly, with no build step                                                                  |
| Fastify 5                         | Serves the API's routes                                                                                                                      |
| Next.js 16                        | Builds the web app, and renders its page on the server at each request                                                                       |
| React 19                          | The web app's pages                                                                                                                          |
| next-intl                         | Picks each request's language, and gives each page its texts in English or Spanish                                                           |
| `@zigordev/ui`                    | Every button, field, checkbox and message on the pages, from the design system, in light and in dark                                         |
| React Hook Form                   | Every form, checked by a Zod schema, with each problem shown under its field in the person's language                                        |
| TanStack Query                    | A page's calls to the API from the browser, through `openapi-react-query` on the typed client                                                |
| Playwright and axe                | Open every page in Chromium and check it for accessibility and for its content security policy, and walk the journeys against the containers |
| `@zigordev/rum`                   | Browser monitoring with Grafana Faro, once `RUM_URL` is set                                                                                  |
| The inlang CLI                    | Checks the texts inside `pnpm check`, through the `texts` rule of `zigordev check`                                                           |
| `@zigordev/config`                | Reads each app's settings from the environment once, and stops the app when one is wrong                                                     |
| `@zigordev/otel`                  | Each app's traces, metrics and log lines, and the answer of its health route                                                                 |
| `@zigordev/api`                   | The API's base: the error format, paging, sign-in checks, the OpenAPI pages, the database and the stop                                       |
| PostgreSQL 18                     | The product's database, in a container of its own on a network of its own                                                                    |
| Drizzle                           | The API's queries, and with drizzle-kit the SQL of each migration                                                                            |
| pg-boss                           | Keeps the jobs that count the points, in the product's own database, and runs each of them                                                   |
| `@zigordev/test`                  | A real PostgreSQL for the API's tests, with one migrated copy per test file, and a real Kafka                                                |
| `@zigordev/events`                | Saves each email request in the API's own database, sends it on to Kafka, and reads what became of it                                        |
| `@zigordev/notifications-events`  | The request and outcome events of the notifications service, and the names of their topics                                                   |
| `@zigordev/email` and React Email | Write each email in English and in Spanish, as HTML and as plain text, before the app starts                                                 |
| `@zigordev/live`                  | Tells the open pages at once that a season, a pool or a person's pools changed, so they fetch them again                                     |
| Docker Compose                    | Runs the product as one project of two containers, on the network of the shared services                                                     |
| The Node.js image                 | The official image on Alpine Linux, at the same Node.js version as `mise.toml`. Both images are built on                                     |
| Vitest 5                          | Tests the routes and the page, each app once as a real process, and the compose files                                                        |

## Quick start

There are two ways to run it. The first is the product as it runs in production, in containers. The second is the two apps as plain processes, which needs no Docker.

### In containers, behind the shared services

It needs Docker. The shared services come with it: the ingress, the telemetry agent and Grafana are the package `@zigordev/stack`, which [platform](https://github.com/zigordev/platform) publishes and this folder takes from npm. From this folder:

```bash
pnpm local:up
```

The script has two halves. `zigordev-stack up` starts the shared services and waits until each one is healthy. When they already run, it changes nothing. `docker compose up` then builds both images, starts both containers, and returns when both are healthy. The first build takes a few minutes, most of them downloads.

| Address                              | Answers                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `http://gpool.localhost`             | The front page, which says what Gpool does. Somebody who is signed in comes to their own pool instead                                       |
| `http://gpool.localhost/api/v1/docs` | The API's own pages, at the same address as the web app: every route, with its requests and its errors                                      |
| `http://gpool.localhost/health`      | The web app's health: `ok` while the API is up, and `degraded` while it is down                                                             |
| `http://grafana.localhost`           | Grafana. The dashboard named App, in the folder zigordev, lists `gpool-api` and `gpool-web`                                                 |
| `http://mail.localhost`              | Mailpit, with the emails that sign-in sent, once the notifications service runs too, as [the emails](#the-emails-through-notifications) say |

`pnpm local:down` stops and removes the two containers, and leaves the shared services running, because other products use them. `pnpm local:reset` does the same, removes the product's volumes, and starts it again.

[The laptop platform](https://github.com/zigordev/toolkit/blob/main/docs/handbook/the-laptop-platform.md) explains the shared services and what an app does to be served. [Telemetry](https://github.com/zigordev/toolkit/blob/main/docs/handbook/telemetry.md) follows one request through Grafana, as a trace, a log line and a metric.

### While you edit one app: hot reload

With the product up in containers, run the one app you are editing on this Mac itself. From this folder:

```bash
pnpm dev web
pnpm dev api
```

| Command        | What runs                                                   | Its address             | A saved change                               |
| -------------- | ----------------------------------------------------------- | ----------------------- | -------------------------------------------- |
| `pnpm dev web` | `next dev`, the web app's dev server                        | `http://localhost:3001` | Shows on the next look at the page, at once  |
| `pnpm dev api` | The API under `node --watch`, which restarts it on a change | `http://127.0.0.1:3000` | The API answers with it about a second later |

No image is built, and the rest of the product keeps running in its containers, behind the shared services. `pnpm dev` alone says how to name the app.

Both apps use [the package of the bracket](#the-bracket), which is compiled, and `pnpm dev` compiles it before it starts the app. After a change to that package, compile it again with `pnpm --dir packages/gpool-bracket run build`.

By default the web app's dev server asks the API in its container, through the ingress at `http://gpool.localhost`. So `pnpm local:up` has to run first. To see a change of the API on the page, run both: `pnpm dev api` in one terminal, and this in a second:

```bash
API_URL=http://127.0.0.1:3000 pnpm dev web
```

Each app reads its dev settings from its own `.env.development`. The file holds no secret, so it is committed. The app checks those settings with the same schema as in its container, and a variable set in the shell wins over the file. A missing setting stops the app with the same message as in its container. The API's watcher then waits for a change of a file before it tries again.

A dev process differs from its container in a few ways, all on purpose:

| What                | In its container                       | With `pnpm dev`                                                             |
| ------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| Where it listens    | Port 3000, reached through the ingress | `127.0.0.1` only, so nothing outside this Mac reaches it                    |
| Its version         | `local`                                | `dev`, so Grafana tells the two copies apart                                |
| Its log lines       | Read by the agent, and kept in Grafana | Printed in the terminal, where the agent does not read them                 |
| The API's telemetry | Sent to the agent at `alloy:4318`      | Sent to the agent at `127.0.0.1:4318`, giving up on a send after one second |
| The web's telemetry | Sent to the agent                      | None: `next dev` runs without `@zigordev/otel/register`, see below          |

The web app's dev server also keeps the browser's console out of its own log, with `logging.browserToTerminal: false` in `next.config.ts`. Next.js 16.4.6 writes each browser message into `.next/dev/logs`, and that write made the dev server rebuild and reload the page, which logged again, so every page reloaded forever.

It writes no instructions for AI agents into the app's folder either. `agentRules: false` keeps out Next.js's rules for agents. `experimental.agentUpgrade: false` keeps out the upgrade reminders that Next.js 16.5.1 writes into `AGENTS.md` at each start of `next dev`, and the request to npm for security notices that comes with them. The session rules of every repo come from `@zigordev/dev`, Renovate proposes each new version of Next.js, and the file's markers are comments, which the `comments` rule refuses.

The web app's dev server sends no traces and no metrics. `next dev` compiles a page the first time it is asked for, so its timings say nothing about the app. And the register entry turns every line printed to the console into a JSON line, which would hide the compiler's messages from the person reading the terminal. To see the web app's telemetry, run it in its container.

The API's dev process sends to the agent's port on this Mac, `127.0.0.1:4318`. The shared services publish it from `@zigordev/stack` 1.1.0 on. When the agent cannot be reached there, the dev API writes one error line a minute about it, and carries on. That happens while the shared services are stopped, or when they were last started by a product that holds an older `@zigordev/stack`. The short send timeout keeps a restart at about a second either way.

## The settings

| Variable                                             | Read by          | What it holds                                                                                             | When it is not set                                                                |
| ---------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `OTEL_SERVICE_NAME`                                  | Both             | The app's one name                                                                                        | The app does not start                                                            |
| `OTEL_SERVICE_VERSION`                               | Both             | The version that runs, shown in its logs, traces and metrics                                              | It is left out                                                                    |
| `LOG_LEVEL`                                          | Both             | `debug`, `info`, `warn` or `error`                                                                        | `info`                                                                            |
| `PORT`                                               | Both             | The port the app listens on                                                                               | 3000                                                                              |
| `HOST`                                               | The API          | The address it listens on                                                                                 | `0.0.0.0`, every one                                                              |
| `DATABASE_URL`                                       | The API, the job | The address of the app's database, as its own role                                                        | The app does not start                                                            |
| `FLAGS_FILE`                                         | The API          | The path of its flags file                                                                                | Its own `flags.json`, beside its `package.json`                                   |
| `AUTH_SECRET`, `AUTH_URL`                            | The API          | Sign-in's secret of at least 32 characters, and the origin browsers use                                   | Sign-in is off: no `/api/auth/*`, and a route that asks for a session answers 401 |
| `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET` | The API          | A Google OAuth client, to offer Google                                                                    | Sign-in offers email and passkeys only                                            |
| `KAFKA_BROKERS`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`  | The API          | The broker as `host:port`, and the API's Kafka user and password. All three, or none                      | Kafka is off, and sign-in cannot be turned on                                     |
| `KEEPER_EMAILS`                                      | The API          | The email address of the keeper of [the match data](#the-match-data), or several with commas between them | Nobody is the keeper                                                              |
| `DATABASE_ADMIN_URL`                                 | The job          | The superuser's address, to make the app's role and database                                              | The job only migrates                                                             |
| `API_URL`                                            | The web          | Where the web app's server reaches the API                                                                | The app does not start                                                            |
| `APP_URL`                                            | The web          | The address people open the web app at, such as `http://gpool.localhost`                                  | The app does not start                                                            |
| `RUM_URL`                                            | The web          | The path on the product's own address where browser monitoring sends, such as `/rum`                      | Browser monitoring is off                                                         |
| `OTEL_EXPORTER_OTLP_ENDPOINT`                        | OpenTelemetry    | Where the telemetry goes. The compose file names the agent                                                | `http://localhost:4318`                                                           |
| `OTEL_RESOURCE_ATTRIBUTES`                           | OpenTelemetry    | The environment the app runs in, as `local` or `production`                                               | It is left out                                                                    |

The compose files set every one of them that a container needs. An app reads nothing but environment variables.

## The API

The API knows who is signed in, holds [the match data](#the-match-data) and [the pools](#the-pools) with [their picks](#the-picks) and [their brackets](#the-bracket), and keeps the phones that receive push messages. Better Auth serves sign-in itself under `/api/auth/*`, as [sign-in](#sign-in) says.

| Method and path                                      | Operation            | Answers                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/me`                                     | `getMe`              | 200 with the person who is signed in, whether they are the keeper, and for the keeper how many matches of all seasons wait for their result                                                                                                                                                       |
| `GET /api/v1/seasons`                                | `listSeasons`        | 200 with a page of seasons, the newest first                                                                                                                                                                                                                                                      |
| `POST /api/v1/seasons`                               | `createSeason`       | 201 with the season and its `Location`, or 409 when its name or its competition's is taken                                                                                                                                                                                                        |
| `GET /api/v1/seasons/{seasonId}`                     | `getSeason`          | 200 with the season, its stages, groups, rounds and teams, how many players and matches are there, the matches that wait for a result, and what its bracket still lacks, or 404                                                                                                                   |
| `PATCH /api/v1/seasons/{seasonId}`                   | `updateSeason`       | 200 with the season under its new names, 404, or 409 when a name is taken                                                                                                                                                                                                                         |
| `DELETE /api/v1/seasons/{seasonId}`                  | `deleteSeason`       | 204, 404, or 409 while a pool follows it. A competition goes with its last season                                                                                                                                                                                                                 |
| `POST /api/v1/seasons/{seasonId}/read-teams`         | `readTeams`          | 200 with the teams in a text, and the lines it could not use. It saves nothing                                                                                                                                                                                                                    |
| `POST /api/v1/seasons/{seasonId}/teams`              | `addTeams`           | 201 with the teams, all of them or none, or 409 when one is there already                                                                                                                                                                                                                         |
| `GET /api/v1/teams/{teamId}`                         | `getTeam`            | 200 with the team, its season and its squad, or 404                                                                                                                                                                                                                                               |
| `PATCH /api/v1/teams/{teamId}`                       | `updateTeam`         | 200 with the team under its new names or in its new group, 404, or 409                                                                                                                                                                                                                            |
| `DELETE /api/v1/teams/{teamId}`                      | `removeTeam`         | 204, 404, or 409 while it has matches. Its players go with it                                                                                                                                                                                                                                     |
| `POST /api/v1/teams/{teamId}/read-players`           | `readPlayers`        | 200 with the players in a text, and the lines it could not use. It saves nothing                                                                                                                                                                                                                  |
| `POST /api/v1/teams/{teamId}/players`                | `addPlayers`         | 201 with the players, all of them or none, 404, or 409 when a name or a number is taken                                                                                                                                                                                                           |
| `PATCH /api/v1/players/{playerId}`                   | `updatePlayer`       | 200 with the player as changed, 404, or 409 when the name or the number is taken                                                                                                                                                                                                                  |
| `DELETE /api/v1/players/{playerId}`                  | `removePlayer`       | 204, 404, or 409 while a result names them as the best player                                                                                                                                                                                                                                     |
| `POST /api/v1/seasons/{seasonId}/read-matches`       | `readMatches`        | 200 with the matches in a text, each in its round, and the lines it could not use. It saves nothing                                                                                                                                                                                               |
| `POST /api/v1/seasons/{seasonId}/save-matches`       | `saveMatches`        | 200 with the matches it added and changed, all of them or none, 404, or 409 when one breaks a rule of its round                                                                                                                                                                                   |
| `GET /api/v1/rounds/{roundId}`                       | `getRound`           | 200 with the round and its matches by kick-off, or 404                                                                                                                                                                                                                                            |
| `GET /api/v1/matches/{matchId}`                      | `getMatch`           | 200 with the match, its round and its result, or 404                                                                                                                                                                                                                                              |
| `PATCH /api/v1/matches/{matchId}`                    | `updateMatch`        | 200 with the match at its new time, with its new teams or at its new place in the bracket, 404, or 409                                                                                                                                                                                            |
| `DELETE /api/v1/matches/{matchId}`                   | `removeMatch`        | 204, 404, or 409 while it has a result                                                                                                                                                                                                                                                            |
| `PUT /api/v1/matches/{matchId}/result`               | `saveResult`         | 200 with the result, new or changed, 404, or 409 before the kick-off or while a team is open                                                                                                                                                                                                      |
| `DELETE /api/v1/matches/{matchId}/result`            | `removeResult`       | 204, or 404                                                                                                                                                                                                                                                                                       |
| `GET /api/v1/open-seasons`                           | `listOpenSeasons`    | 200 with a page of the seasons that a new pool can follow, those with a match still to play, and [the games](#the-rules) that each one has room for                                                                                                                                               |
| `GET /api/v1/rule-sets`                              | `listRuleSets`       | 200 with the ready-made rule sets, and what each one gives                                                                                                                                                                                                                                        |
| `GET /api/v1/pools`                                  | `listPools`          | 200 with a page of the person's own pools, the last one they joined first                                                                                                                                                                                                                         |
| `POST /api/v1/pools`                                 | `createPool`         | 201 with the pool, made with a copy of a ready-made rule set, and its `Location`, or 409 for a person who is in 50 pools                                                                                                                                                                          |
| `GET /api/v1/pools/{poolId}`                         | `getPool`            | 200 with the pool, its season, the games that it plays, its pinned note, when its picks lock, how many people it takes, how many members and admins it has and what the person is in it, or 404                                                                                                   |
| `PATCH /api/v1/pools/{poolId}`                       | `updatePool`         | 200 with the pool as changed: its name, its limit, its pinned note, when its picks lock, or whether its invite link asks an admin first. 400 for a date that has passed, or 409 for a limit below the people who are there                                                                        |
| `GET /api/v1/pools/{poolId}/rules`                   | `getPoolRules`       | 200 with what each pick earns in the pool, or 404                                                                                                                                                                                                                                                 |
| `PUT /api/v1/pools/{poolId}/rules`                   | `savePoolRules`      | 200 with what each pick earns from now on, in every round, the ones that are over too. 400 for a game that gives no points or less for a better pick, and for a bracket in a season without a knockout stage                                                                                      |
| `GET /api/v1/pools/{poolId}/rounds`                  | `listPoolRounds`     | 200 with every round of its season, how many of its matches are known and how many take a pick now, how many of those picks the person still has to make, whether it is one of those that lock next, and which round is the current one and which the nearest, or 404                             |
| `GET /api/v1/pools/{poolId}/rounds/{roundId}`        | `getPoolRound`       | 200 with the round and its matches: when each one locks, its result, what the person picked and earned for it, and what their bracket earned in that round. With the query `memberId`, what that member picked and earned instead, for the matches that have locked. Or 404                       |
| `GET /api/v1/pools/{poolId}/matches/{matchId}`       | `getPoolMatch`       | 200 with the match, its round, and what the person picked and earned for it. Once it has locked, also with the picks and the points of everyone in the pool. Or 404                                                                                                                               |
| `PUT /api/v1/pools/{poolId}/score-picks/{matchId}`   | `saveScorePick`      | 200 with the pick, new or changed, 404, or 409 once the match has locked or when it has other teams                                                                                                                                                                                               |
| `GET /api/v1/pools/{poolId}/bracket-picks`           | `getBracketPicks`    | 200 with [the bracket](#the-bracket) of the person: when it locks, whether it takes a pick now, and the groups and the knockout matches with what they picked in each. Without groups and matches while the keeper still has to enter some of them. Or 404, also for a pool that does not play it |
| `PUT /api/v1/pools/{poolId}/group-picks/{groupId}`   | `saveGroupPick`      | 200 with the order of one group, new or changed, 404, or 409 once the bracket has locked or when the group has other teams                                                                                                                                                                        |
| `PUT /api/v1/pools/{poolId}/winner-picks/{matchId}`  | `saveWinnerPick`     | 200 with the winner of one knockout match, new or changed, 404, or 409 once the bracket has locked or when the season does not have that team any more                                                                                                                                            |
| `GET /api/v1/pools/{poolId}/standings`               | `getPoolStandings`   | 200 with the points and the place of every member, in all and in each game, over the whole season, with how many places the latest round moved each one, and in the latest round, or 404                                                                                                          |
| `GET /api/v1/pools/{poolId}/members`                 | `listPoolMembers`    | 200 with a page of its members, whoever came first at the top, or 404                                                                                                                                                                                                                             |
| `GET /api/v1/pools/{poolId}/changes`                 | `listPoolChanges`    | 200 with a page of its history, the newest change first, or only the changes of one `kind`. Or 404                                                                                                                                                                                                |
| `POST /api/v1/pools/{poolId}/invitations`            | `replaceInvitation`  | 201 with the code of a new invite link. The old one stops working                                                                                                                                                                                                                                 |
| `GET /api/v1/pools/{poolId}/requests`                | `listPoolRequests`   | 200 with a page of the people who ask to join, whoever has waited longest at the top                                                                                                                                                                                                              |
| `POST /api/v1/pools/{poolId}/members`                | `letInPoolMember`    | 201 with the new member, who gets an email, or 404 once the request is not open any more                                                                                                                                                                                                          |
| `GET /api/v1/pools/{poolId}/members/{memberId}`      | `getPoolMember`      | 200 with one of its members, or 404                                                                                                                                                                                                                                                               |
| `PATCH /api/v1/pools/{poolId}/members/{memberId}`    | `updatePoolMember`   | 200 with the member, an admin or an ordinary member from now on. 409 past ten admins, and for the only one                                                                                                                                                                                        |
| `DELETE /api/v1/pools/{poolId}/members/{memberId}`   | `removePoolMember`   | 204, or 404. An admin removes anybody, and everybody themselves, which is how a person leaves                                                                                                                                                                                                     |
| `DELETE /api/v1/pools/{poolId}/requests/{requestId}` | `declinePoolRequest` | 204, and the person gets an email, or 404                                                                                                                                                                                                                                                         |
| `GET /api/v1/invitations?code=…`                     | `listInvitations`    | 200 with what the invite link of that code shows, to anyone, or an empty list                                                                                                                                                                                                                     |
| `POST /api/v1/invitations/acceptances`               | `acceptInvitation`   | 200 once the person is in the pool or has asked to join it, the second time too. 404 for a code of no pool, or 409 when the pool is full or the person is in 50                                                                                                                                   |
| `POST /api/v1/devices`                               | `registerDevice`     | 201 with the device and its `Location`, or 200 for a known token                                                                                                                                                                                                                                  |
| `DELETE /api/v1/devices/{deviceId}`                  | `removeDevice`       | 204, or 404 for a device that is not theirs                                                                                                                                                                                                                                                       |

Each of them but `listInvitations` asks for the session of a person, in the cookie that sign-in sets, and answers 401 without one. The routes of the seasons, the teams, the players, the rounds and the matches answer 403 to anyone but the keeper. The routes of one pool answer 404 to anyone who is not in it, and those that change it or tell who asks to join answer 403 to a member who is no admin. The one thing that every member may change is that they are in it. No program has a key to the API, as [record 0002](docs/adr/0002-the-templates-examples-go-before-gpools-own-pages-come.md) says. Every error is a problem in the platform's format, and the docs page at `/api/v1/docs` shows them all.

### How many calls it takes

| Who is counted | Calls                                                                          | Where                                                            |
| -------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Each address   | 3,000 a minute, of any route                                                   | `@zigordev/api`, the same for every product                      |
| Each address   | 300 a minute of `listInvitations`, so that nobody finds a pool by trying codes | `lookups` in `apps/gpool-api/src/features/invitations/routes.ts` |
| Each person    | 30 in ten minutes of `acceptInvitation`                                        | `acceptances`, beside it                                         |

One more is a 429, with `Retry-After`. Opening a page of a pool makes up to eight calls, or twice as many on a browser's first visit, and everyone in an office, or behind one home router, has the same address. toolkit's [record 0111](https://github.com/zigordev/toolkit/blob/main/docs/adr/0111-one-address-may-make-3000-calls-a-minute.md) says why the number is 3,000.

The web app's server asks the API on behalf of every visitor. So `serverApi()` passes on the address the visitor came from, with `visitorHeaders()` of `@zigordev/auth`, and each of them counts on their own. The call that asks who is signed in comes from the same package and does so too.

### The database

The product's PostgreSQL runs as `gpool-postgres`, on the network `gpool`, which only the API and its job join. On the laptop it also answers at `127.0.0.1:5434`, so that `pnpm dev api` reaches it. The API connects as its own role, `gpool_api`, to its own database, `gpool_api`.

Before the API starts, the one-shot job `gpool-api-migrate` runs on the API's own image: it makes the role and the database when they are missing, applies the migrations in `apps/gpool-api/drizzle/`, and makes the schema `pgboss` with the queues of [the points](#the-points-and-the-standings). On the laptop the API waits for it. In production the deploy runs it once, before the new version starts, and stops when it fails. The handbook page [Data](https://github.com/zigordev/toolkit/blob/main/docs/handbook/data.md) explains why.

A change to the tables is a migration, and a change to a route regenerates the OpenAPI file:

```bash
pnpm --dir apps/gpool-api run db:generate --name add_picks
pnpm --dir apps/gpool-api run openapi
```

The first writes the SQL of a schema change into `drizzle/`, which is read and committed as it is. The second writes `openapi.json`, and a test fails while the file and the code differ. [The emails of the pools](#the-emails-of-the-pools) are a third generated file, with a command of their own.

### The client

`packages/gpool-api-client` is the typed client of the API. Its types are written from `openapi.json`, so a changed endpoint breaks the code that calls it when it compiles, not in production:

```ts
import { createGpoolApiClient } from 'gpool-api-client';

const api = createGpoolApiClient({ baseUrl: 'http://gpool-api:3000', headers: { cookie } });
const { data, error } = await api.GET('/api/v1/me');
```

The web app has the client twice. `serverApi()` in `apps/gpool-web/src/lib/server-api.ts` is for a page while the server renders it, and calls the API with the person's cookie and the address they came from. `browserApi` in `browser-api.ts` beside it is for a form in the browser, and calls the page's own address through TanStack Query. It names the page's language in `Accept-Language`, because the API remembers it for the emails it sends that person later. The pools and the keeper's pages use both: they read on the server, and their forms save from the browser.

In containers the ingress sends `/api` to the API, so the browser's requests reach it at the page's own address. The dev server and the page check have no ingress, so `src/app/api/v1/[...path]/route.ts` of the web app hands those requests on to `API_URL`, as `src/app/api/auth/[...all]/route.ts` does for sign-in.

After a change to `openapi.json`, write the types again with `pnpm --dir packages/gpool-api-client run generate`. A test fails while they differ from the file. The generator runs on TypeScript 5.9.3, because openapi-typescript does not run on TypeScript 7. [Record 0036](https://github.com/zigordev/toolkit/blob/main/docs/adr/0036-the-client-generator-runs-on-its-own-typescript-5.md) says why, and when that ends.

## The match data

A pool follows one season of a competition, such as the European Championship of 2028. Someone has to enter which teams play in it, who is in each squad, when each match starts and how it ends. That is the keeper: the owner, or someone the owner names, who types or pastes the data on pages that nobody else sees.

### Who the keeper is

`KEEPER_EMAILS` names the keeper by email address, as [record 0004](docs/adr/0004-a-setting-names-the-keeper-of-the-match-data.md) says. A person is the keeper when their address is on that list and confirmed. On this Mac the list holds `keeper@example.com`, so sign up with that address to see the pages.

The API checks it before it looks at the request, in `src/plugins/keeper.ts`: 401 without a session, 403 for anyone else. In the web app, `requireKeeper()` in `src/lib/keeper.ts` asks a visitor to sign in, and answers any other person with the 404 page. The account menu of the keeper has one entry more, Competition data. Their picture in the top bar carries the number of matches that wait for their result, over all seasons: `getMe` counts them, and the shell reads it again whenever a page refreshes, as after a saved result.

### How a competition is kept

| Table          | What one row is                                                                                                                                                             |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `competitions` | A competition, with its name in English and in Spanish                                                                                                                      |
| `seasons`      | One edition of it, such as `2028`, and how many teams play in it                                                                                                            |
| `stages`       | A part of a season, in order: a `table`, such as the group stage, or a `knockout`                                                                                           |
| `groups`       | A group of a `table` stage, with its letter and how many teams it holds                                                                                                     |
| `rounds`       | A round of a stage, in order: its kind, such as `matchday` or `semi_finals`, and how many matches it has                                                                    |
| `teams`        | A team of one season, with its name in both languages and the group it starts in                                                                                            |
| `players`      | A player of one team, with a name, a position and, once it is known, a shirt number                                                                                         |
| `matches`      | A match of a round, with its kick-off and its two teams, each of them empty until it is known. A knockout match also has its number, and where each of its teams comes from |
| `results`      | The result of one match: the goals after 90 minutes, after extra time and in the shoot-out, and the best player                                                             |

When the keeper adds a season, `tournamentPlan()` in `apps/gpool-api/src/features/seasons/formats.ts` turns two answers into its stages, groups and rounds: how many teams play, 16, 24, 32 or 48, and whether there is a match for third place. From then on nothing asks for the format, only for the rows that are there. [Record 0003](docs/adr/0003-the-shape-of-a-competition-is-data.md) says why, and a test keeps a league of 20 teams and 38 matchdays in the same tables.

A squad belongs to a team of one season, so the players of the next one are other rows, and what this season's pools say about a player stays true.

A match does not name its group, because its two teams do. A kick-off is one moment, and a page [shows it in the reader's own time zone](#the-time-zone).

### How the knockout matches hang together

Long before it starts, a tournament says where the teams of its knockout matches come from: the winner of group A meets the second of group C, and the winner of that match meets the winner of another. So every knockout match has a number, and each of its two sides has a short sign:

| Sign    | Where the team comes from                    |
| ------- | -------------------------------------------- |
| `1A`    | The first of group A                         |
| `3ADEF` | The third of one of the groups A, D, E and F |
| `W37`   | The winner of match 37                       |
| `L49`   | The loser of match 49                        |

[Record 0013](docs/adr/0013-a-knockout-match-says-where-its-teams-come-from.md) says why. `origins.ts` in `apps/gpool-api/src/features/matches/` holds the signs, and `origins.ts` in `apps/gpool-web/src/lib/` turns them into words. A sign stays when the team is known, so the bracket of a tournament that is over still hangs together.

- **How they get in.** [The pasted list of matches](#the-matches) brings them, or the keeper types them on the page of one match. Nothing refuses a knockout match that lacks them, because they may come later.
- **What is still missing.** `flawsInTree()` in `apps/gpool-api/src/features/seasons/tree.ts` finds a round without all of its matches, a match without its number or one of its signs, a number or a sign that is there twice, a sign that names no place of this season, and a place or a winner that no later match takes. `getSeason` answers with them as `bracket`, and the page of the season names each one, with a link to where the keeper mends it. The final and the match for third place need no number, because no sign names them.

### How a pasted list is read

The keeper types or pastes a list, and Gpool says what it understood before it saves anything. The answer of the API holds what it could use, and each line that it could not, with the reason as a code. The page shows both, and offers to save only when no line is left over. It then sends what it showed and not the text, so what the keeper saw is what is saved. `apps/gpool-api/src/features/pasted-list.ts` and `apps/gpool-web/src/app/[locale]/(app)/data/paste-list.client.tsx` hold the parts that every such list shares.

#### The teams

`readTeams()` in `apps/gpool-api/src/features/teams/reading.ts` reads what the keeper typed or pasted: one team per line, or several with commas between them. The letter of a group, as in `B`, `Group B` or `Grupo B:`, says where the teams after it belong, on the same line and below. A dash, a bullet or a number at the start of a line is left out.

A name may be in English or in Spanish, with or without its accents. `namesOf()` beside it knows the countries, from Node.js's own list, from the names that football uses, such as Scotland, and from other names that people write, such as Holland, and gives each one in both languages. A name it does not know, such as a club's, stays the same in both, and the page marks it.

Below a group that does not exist, the answer names only the line of the group, and leaves its teams out.

#### The squads

`readPlayers()` in `apps/gpool-api/src/features/players/reading.ts` reads a squad in the forms that people have at hand:

- one player per line, with the number and the position before or after the name, as in `23 GK Unai Simón` or `Unai Simón, GK`;
- a position with its players behind it or below it, as in `Goalkeepers: Unai Simón, David Raya`, which is how newspapers write a squad;
- a table copied from a web page. On 2026-12-28 all 48 squads of the World Cup of 2026 came through, from the English and from the Spanish Wikipedia, copied in Chromium and in the engine of Safari.

`positions.ts` beside it knows the four positions in English and in Spanish, as words and as short forms such as `GK`, `POR` or `MF`. The reader leaves out what Gpool does not keep: the head of a table, the club, the age, the mark of a captain, the coach, and flags or other pictures. A number may be missing, because many teams give it late. A player without a position, a heading that is no position, and a name or a number that is there already are lines to change.

#### The matches

One list may hold the matches of a whole season, because web pages sort them by group or by date and not by round. `readMatches()` in `apps/gpool-api/src/features/matches/reading.ts` reads a typed list, such as `14 June 21:00 Spain - Croatia`, and a part copied from a web page, where one match takes several lines. On 2026-12-28 all 51 matches of the European Championship of 2024 and all 104 of the World Cup of 2026 came through from Wikipedia, each in one paste, copied in Chromium and in the engine of Safari.

- **The day and the time**, in `moments.ts`. A date may have words or numbers, in English or in Spanish, and the day comes before the month in `14/6/2028`. A date on a line of its own counts for the matches below it. A year that is missing comes from the season's name. A time may name its zone, as in `12:00 UTC-4`, and a line such as `All times are BRT (UTC-3)` names it for the times below. Every other time is in the zone that the keeper chose on the page.
- **The teams**, in `rows.ts` and `fixtures.ts`. A team has one of the names that Gpool knows for it. What is left over on a line, such as the score, the scorers, the referee or the stadium, is left out, and so is the country of a place, as in `Berlin, Germany`. The one exception is a line with a time that no match took, and with one known team only: the names beside that team count as teams that the season does not have, so a misspelt name never leaves a match out in silence. A side that is not known yet, such as `Winner Group A` or `A2`, is kept as [the place that its team comes from](#how-the-knockout-matches-hang-together). One that names no such place, such as `Winner semi-final 1`, is left open.
- **The number of a knockout match**, in `origins.ts` and `fixtures.ts`. It is named, as in `Match 37`, `Partido 37` or `M37`, or it starts the line, as in `38: 2A v 2B`. Many lists count their own lines in that way too. So a number at the start of a line counts only when it fits the round of its match or when another match names it, and none of them counts when more than two do not. A number on a line of its own belongs to the match above or below it, and is left out when both would fit. No number is better than a wrong one, because the page of the season says which are missing.
- **The round**, in `calendar.ts`. A heading such as `Matchday 2` or `Octavos de final` names it. Without one, two teams of a group that have not met yet play in the first matchday with a place for both. A match after the last one of the groups is in the round that its number belongs to, and one without a number fills the knockout rounds by its kick-off.
- **The matches that are there already.** The list may be pasted again, with new times or with the teams that are known by now. A match is the same one when its two teams are. A knockout match is also known by its number, then by its two signs, and last by its kick-off, as long as nothing else contradicts it. The answer holds what is new and what changes, and counts what stays as it is. A list never takes away a team, a number or a sign that it does not name. A match with a result keeps its teams and its kick-off, and takes only its number and its signs from a list.

A list takes up to 50,000 characters, and the page says so when it cuts one. The whole World Cup of 2026 takes up to 47,000.

### The rules of a match

`rules.ts` beside the reader holds the rules of a round, for a pasted list and for a change by hand alike:

- A round takes as many matches as it has, and a team plays once in it.
- In a round of a table, both teams are known and in the same group, and they meet once. In a league they meet as often as its matchdays ask for.
- In a knockout round, a team may be open. Only there, a match has a number and signs.

Two keepers can save at the same time. So every write of a match or a result, and every removal of a season, a team or a player, first locks the season, in `src/features/seasons/lock.ts`. Then it checks the rules against what is there.

A result needs both teams and a kick-off that has passed. It keeps the goals after 90 minutes and, for a match that needs a winner, the goals after extra time and the shoot-out. Every pool [counts the score after extra time](#the-rules), and the one after 90 minutes is there for a choice that can come later. `src/features/results/rules.ts` holds those rules, and `apps/gpool-web/src/lib/results.ts` the same ones for the form.

- While a match has a result, its teams, its kick-off and its round do not change, and it cannot be removed. The keeper removes the result first. Its number and its signs may change at any time, because they say nothing about how the match went.
- A team with matches cannot be removed or change its group, and the best player of a match cannot be removed.
- A result counts as missing from two hours after the kick-off, `hoursUntilResult` in `src/features/matches/repository.ts`. The list of competitions, the page of a season and the page of a round say so.

### The time zone

The server draws the pages, and only the browser knows where its reader is. `own-time-zone.client.tsx` in `apps/gpool-web/src/app/[locale]/(app)/` compares the zone that the page used with the browser's own. When they differ, it calls the server action in `time-zone.ts` beside it, which keeps the zone in the cookie `gpool.time-zone` for a year and draws the page again. `src/i18n/request.ts` reads the cookie for every page, and takes UTC without it or when it holds no zone. So only a first visit, or one from another zone, shows UTC or the old zone for a moment. A list of matches that is sent in that moment is read in the right zone all the same, because `add-matches.client.tsx` asks the browser itself, with `ownTimeZone()`. The page "When picks lock" does the same with a date that was sent before its scripts arrived.

The keeper's pages and the pages of a pool do this, through the `layout.tsx` in `src/app/[locale]/(app)/data/` and in `src/app/[locale]/(app)/p/[pool]/`. Any other page that shows a time draws `<OwnTimeZone />` too.

### The log of the match data

| Log event        | Level | Fields              | Written when                                                         |
| ---------------- | ----- | ------------------- | -------------------------------------------------------------------- |
| `season.created` | info  | `seasonId`          | The keeper added a season                                            |
| `season.renamed` | info  | `seasonId`          | The keeper changed the name of a season or of its competition        |
| `season.deleted` | info  | `seasonId`          | The keeper deleted a season, with everything in it                   |
| `teams.added`    | info  | `seasonId`, `count` | The keeper added teams to a season                                   |
| `team.updated`   | info  | `teamId`            | The keeper changed the names of a team, or moved it to another group |
| `team.removed`   | info  | `teamId`            | The keeper removed a team from its season, with its players          |
| `players.added`  | info  | `teamId`, `count`   | The keeper added players to a team                                   |
| `player.updated` | info  | `playerId`          | The keeper changed the name, the position or the number of a player  |
| `player.removed` | info  | `playerId`          | The keeper removed a player from a team                              |
| `matches.saved`  | info  | `seasonId`, `count` | The keeper saved a list of matches, new ones and changed ones        |
| `match.updated`  | info  | `matchId`           | The keeper changed the kick-off or the teams of a match              |
| `match.removed`  | info  | `matchId`           | The keeper removed a match from its round                            |
| `result.saved`   | info  | `matchId`           | The keeper entered or changed the result of a match                  |
| `result.removed` | info  | `matchId`           | The keeper removed the result of a match                             |

## The pools

A pool is a group of people who predict the matches of one season together. Anyone with an account can make one, and is its first admin. The others join with [its invite link](#the-invite-link). Its four places are [the matches](#the-matches-of-a-pool), [the picks](#the-picks), [the standings](#the-points-and-the-standings) and the pool itself.

| Table            | What a row is                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pools`          | One pool: its name, the season it follows, `short_id`, the eight characters in the address of its pages, `invite_code`, the eight characters of its invite link, `joining`, which is `at_once` or `after_approval`, `rules`, [what its picks earn](#the-rules), `picks_lock` and `picks_lock_at`, [when they lock](#when-the-picks-lock), and [its settings](#the-settings-of-a-pool): `member_limit`, and `note` with `note_by` and `note_at` |
| `pool_members`   | One person in one pool, as `admin` or as `member`                                                                                                                                                                                                                                                                                                                                                                                              |
| `pool_requests`  | One person who asks to join one pool. The row goes when an admin decides                                                                                                                                                                                                                                                                                                                                                                       |
| `pool_changes`   | One line of its history: what happened, when, who did it, and to whom. It keeps no person's name, so an account that goes leaves none. A change of the rules, of when the picks lock, of the pool's name or of its limit keeps what stood there before and after it, in `rules`, `picks_lock`, `name` or `member_limit`                                                                                                                        |
| `score_picks`    | The score that one member picked for one match, with [the rules of the picks](#the-picks)                                                                                                                                                                                                                                                                                                                                                      |
| `group_picks`    | The order in which one member expects the teams of one group, with its open places, and whether its third is among the best ones. It belongs to [their bracket](#the-bracket), and so does the next one                                                                                                                                                                                                                                        |
| `winner_picks`   | The team that one member expects to win one knockout match                                                                                                                                                                                                                                                                                                                                                                                     |
| `round_locks`    | The choice of when picks lock that one round of a pool keeps, because it had started, or a pick in it showed, when an admin chose another one. A round without a row follows its pool                                                                                                                                                                                                                                                          |
| `ledger_lines`   | What one pick earned: the member, the match, the line of the rules that it reached, and the points. A line of the bracket also has the team that reached the round. The standings are the sums of these lines                                                                                                                                                                                                                                  |
| `email_settings` | The language in which one person gets the emails of their pools: that of the page on which they last made, joined or asked to join one                                                                                                                                                                                                                                                                                                         |

A new pool can follow a season that still has a match to play: `GET /api/v1/open-seasons` lists them. While a pool follows a season, the keeper cannot delete it. A pool takes 200 people at most, or fewer when [an admin says so](#the-settings-of-a-pool), and one person can be in 50 pools, so that nobody fills the server. `mostPeople` and `mostPools` in `apps/gpool-api/src/features/pools/schemas.ts` hold the two numbers. Whoever asks to join counts in both, so an admin can always let them in.

Whatever changes a pool, or who is in it, locks rows before it counts or decides, always in this order, so that no two of these changes wait for each other:

1. **The person's row**, with `lockPerson()`, when it is that person who makes, joins or leaves a pool. Once their account is gone, they get a 401.
2. **The pool's row**, with `lockPool()`, or several pools in the order of their ids. Both functions are in `src/features/pools/lock.ts`. Everything that an admin does to a pool starts here, with `lockAsAdmin()` in `membership.ts` beside it, which then asks again whether they still are an admin, because they may have lost the role while they waited.

So nobody gets past a limit by doing many things at the same moment, two people never take the last place, and an admin who was removed a moment ago changes nothing any more. The database adds a rule of its own: it refuses to delete a person who is still in a pool, so no pool stays behind without anybody in it.

The history holds what happened as a kind and the ids of the people, and the web app makes a sentence of it in the reader's language. For new rules, a new name, a new limit and another choice of when picks lock, it also holds what stood there before and after, and the sentence names what differs. Of a note it only says that an admin pinned it or took it away. A version of the API leaves out a line of a kind that it does not know, because during a deploy the next version already writes while this one still answers.

### The rules

What the picks of a pool earn is one document, in the column `rules` of its row, as [record 0008](docs/adr/0008-each-pool-keeps-its-own-rules-as-one-document.md) says. It has a section for each game that the pool plays: `matchScores` in every pool, and `bracket` where the pool plays [the bracket](#the-bracket). A new pool gets a copy of the ready-made set that its first admin chose:

| Set              | Exact score | Right goal difference | Right winner or draw | The bracket |
| ---------------- | ----------- | --------------------- | -------------------- | ----------- |
| `classic`        | 10          | Nothing               | 5                    | Yes         |
| `simple`         | 3           | Nothing               | 1                    | No          |
| `four_three_two` | 4           | 3                     | 2                    | No          |

- **A pick earns only the best line that it reaches.** The exact score gives its own points, and not those of the other two lines as well.
- **A draw never earns the line for the goal difference.** The difference is 0 in every draw, so whoever picks 1–1 would always have it right. That pick earns the last line when the match ends 2–2.
- **The score after extra time counts, and a shoot-out does not.** A match that is decided on penalties is a draw here.

In the bracket a team earns points in every round that it reaches as the person said. `classic` gives these:

| Round          | A team in the right match | A team in the right round, in another match |
| -------------- | ------------------------- | ------------------------------------------- |
| Round of 32    | 2                         | 1                                           |
| Round of 16    | 4                         | 2                                           |
| Quarter-finals | 6                         | 3                                           |
| Semi-finals    | 8                         | 4                                           |
| Final          | 10                        | The final has one match                     |

The right champion earns 15 more, and the right winner of the match for third place 5. The document always holds the numbers of every round, and the pages show those of the rounds that the season has.

- **Which pools play it.** Those whose rules have the section, which `games` names in the API's answers about a pool. In all others the routes of the bracket answer 404 with `bracket.not_played`, and no page names it.
- **Only a season with a knockout stage has a bracket.** `hasKnockout()` in `src/features/seasons/knockout.ts` of the API asks for that stage, and never for a format. A new pool of any other season gets its copy without the section, and the form that makes a pool says so before.
- **Switching it off** takes its points away and keeps everyone's bracket. Switching it on again brings both back. A bracket that has locked stays as it is, so after the first match only those that were filled in before earn points.

The sets are in `ready-made.ts` below `apps/gpool-api/src/features/rules/`, next to `rulesSchema`, the one description of the document. In the web app, `rule-lines.ts` in `src/app/[locale]/(app)/` puts each line into words. The page Rules shows those that give points, with what each one asks for, and `rules-in-short.tsx` makes one sentence of them, for the form that makes a pool, the page Pool, the page "Games and scoring" and the invite link.

An admin changes the games and their numbers on the page "Games and scoring", `p/[pool]/manage/scoring/` in the web app, at any time:

- **A change counts for every round**, the ones that are over too, as [record 0011](docs/adr/0011-a-change-to-a-pools-points-counts-for-every-round.md) says. `savePoolRules` replaces the document, and [a job counts the whole pool again](#the-points-and-the-standings).
- **What the API refuses.** A game that gives no points at all, with the code `nothing_given`, a line that gives less than an easier one, with `less_than_easier`, and a bracket in a season without a knockout stage, with `not_in_season`. `flaws.ts` holds all three. The form does not repeat them: it sends the numbers, and puts the answer into words.
- **Who changed them last.** The page Rules reads it from the history, with `listPoolChanges` and its filter `kind`.
- **Two admins at once.** A form that nobody has touched follows the change of the other one. One that somebody has touched keeps its numbers, and the last one to save decides.

### The picks

A member picks the score of each match on the page Picks, as [record 0010](docs/adr/0010-a-pick-is-open-until-its-match-starts-and-names-its-teams.md) says. `src/features/picks/` in the API holds it, and `p/[pool]/picks/` in the web app.

- **When a match takes a pick.** From the moment both of its teams are known until it locks: at its kick-off, or earlier when [its pool says so](#when-the-picks-lock). `open.ts` holds that one rule for every query, and the clock of the database decides. A pick that comes later gets the 409 `pick.locked`.
- **Which round shows.** The one with the match that locks next, `current` in the API's answer. The arrows beside its name lead on to the round before it and the one after it that take a pick, as in `/picks?round=3`, where the number counts the rounds of the season. The badge on Picks counts the picks that are missing in every round that is `due` in the answer. That is the round with the match that locks next. In a pool that locks on one date it is every round that takes a pick, and a notice beside the matches names the other ones.
- **A pick names its teams.** The page sends the ids of the two teams that it showed. When the keeper has put in another one since, the answer is the 409 `match.teams_changed`, and nothing is saved.
- **The teams of a match change.** When the two change places, `fitPicksToTeams()` in `teams.ts` swaps the picks for that match too. When another team comes in, it deletes them, and the keeper's page says how many before that. Both happen in the transaction of the change. A pasted list of matches only fills in a team that was not known, so it deletes no pick.
- **Two things at the same moment.** A pick holds the person's row in `pool_members` and the row of the match until it is saved. So a change of the match, or the removal of the person, waits for the pick, or the pick waits for it and then meets what it left. A pick does not lock the pool, so everyone in it can pick in the last minute before a match, also while an admin changes when the picks lock.
- **The page saves by itself.** `autosave.ts` in `apps/gpool-web/src/lib/` sends each change at once, with one request at a time for each match. What changes meanwhile goes out after it, and only the newest score. Without an answer it tries again after five seconds, and as soon as the device is back online or the person comes back to the page. When the API refuses a pick, the page shows the one from before, and says why.
- **The page locks by itself.** It reads itself again when the next match locks, within two seconds of that moment, so that not every phone of a pool asks at once. A match that was open on the page stays there as "Locked", with the pick that counts, until every match of the round has locked. Then the page goes on to the next round.

### The bracket

In a pool that [plays the bracket](#the-rules), each member also fills in the way to the final, before the first match, on the page Bracket below Picks: the teams of each group in the order they expect, the best thirds, and then the winner of each match, as [record 0014](docs/adr/0014-a-bracket-keeps-what-a-person-tapped-and-works-out-the-rest.md) says. `src/features/bracket/` in the API holds it, and `p/[pool]/picks/bracket/` in the web app.

- **When it can be filled in.** Once every team of the groups is known, and every knockout match says where its two teams come from. `flawsInTree()` decides that here as it does for the keeper, who sees on the page of the season [what is still missing](#how-the-knockout-matches-hang-together). Until then `tree` is `null` in the API's answer, the page says that the bracket is not ready, and the page Picks does not name it.
- **What is kept.** The order of each group and the winner of each match, and nothing else. Who meets whom is worked out each time by `drawBracket()` in `packages/gpool-bracket`, from the picks and from the places of the matches, such as `1A` and `W37`. `countPicks()` beside it says how many picks a bracket needs and how many are missing. The API reads the places of the matches with the same package, and [counts the points](#how-a-bracket-is-counted) with it, so that no page ever shows something else than what counts.
- **Which third meets whom.** The organiser prints a table for it. `official-placings.ts` in the package holds the one of the European Championship with 24 teams and the one of the World Cup with 48, found by the places that the matches ask for, such as `3ADEF`, and never by the name of a competition. For places that no table knows, `wild-cards.ts` puts the thirds where they fit, always in the same way.
- **A winner that does not get there.** When a change in a group takes a team out of a later match, the winner that named it does not count, and the page shows that match without one. The row stays, so the winner is back when the team is.
- **When it locks.** Everything at one moment: when the first match of the season locks, at its kick-off or earlier when [the pool says so](#when-the-picks-lock). `bracketLocksAt()` in `open.ts`, below `src/features/picks/`, holds that rule. A change that comes later gets the 409 `bracket.locked`.
- **When the keeper changes something.** A pick for a group names one team or none for each of its places. When the group has other teams by then, the answer is the 409 `bracket.teams_changed`, and nothing is saved. In a bracket that was filled in before, the place of a team that left its group is open again. The teams that really reach a knockout match change no bracket. Only a match that the keeper removes takes its winners with it, and the question before that counts them too.
- **The page answers a tap at once.** It draws the bracket again from the picks that it holds, also without a network, and sends each group and each winner by itself, with the same `autosave.ts` as a score. A line at the top says "Saved" for the whole page, and a group or a match that is not saved yet carries a mark.
- **One step at a time on a phone.** The groups come first and then each round, as in `/picks/bracket?round=3`, where the number counts these steps. All of them are on the page already, so going on asks the server for nothing. Where there is room for the tree, the groups and every round stand on the page together. `rounds.client.tsx` draws both forms, and the width of the page decides which one shows.

Nobody sees the whole bracket of somebody else yet. That comes next.

### When the picks lock

Each pool has a choice of its own, as [record 0012](docs/adr/0012-an-admin-chooses-when-the-picks-lock.md) says. An admin makes it on the page "When picks lock", `p/[pool]/manage/locks/` in the web app:

| `picksLock.at` | A match locks                                            |
| -------------- | -------------------------------------------------------- |
| `kick_off`     | At its own kick-off. Every new pool starts with this one |
| `round_start`  | At the first kick-off of its round                       |
| `date`         | At one date and time, the same for every round           |

- **Never later than the kick-off.** `locksAt()` in `open.ts`, below `apps/gpool-api/src/features/picks/`, holds the whole rule, and every query asks it. So a match shows everyone's picks from the same moment on at which nobody can change theirs.
- **A change counts from the next round on.** Before the new choice is saved, `keepLocks()` in `kept-locks.ts` writes the old one into `round_locks` for each round that has started, starts within a minute, or has a pick for a match that has locked. The round of the first match also keeps it once the brackets have locked with that match and somebody has begun one. Those rounds keep it, whatever an admin chooses later. So no pick that shows can change again, and no match locks early in a round that people are playing.
- **After the date.** No match takes a pick any more, also when its teams become known later. Only a round that keeps the choice from before goes on as it began. When an admin then chooses something else, the rounds in which nobody has a pick follow the new choice.
- **What the API refuses.** A date that has passed, with the code `date_passed`.
- **What the pages say.** The line under the name of a round comes from the matches in it that have not locked yet, those that wait for a team too, with `lockPlanOf()` in `pool-matches.ts`, and not from the pool's choice. So it is right in a round that keeps the old one. The page Rules says what the pool has chosen, and the history what it was before.

### The matches of a pool

`p/[pool]/matches/` in the web app shows one round, day by day, with the person's own pick and points for each match. `matches/[matchId]/` below it shows one match with everyone's picks.

- **Which round shows.** The one with the match whose kick-off is closest to now, before or after it, `nearest` in the API's answer. So the day after a round still shows its results, and the next round takes its place halfway to its first match. The arrows beside its name lead on to the round before it and the one after it that have a match, as in `/matches?round=3`. `round-pager.tsx` in `p/[pool]/` draws the name between its arrows, for this page, for Picks and for the page of one person, and `round-choice.ts` in `apps/gpool-web/src/lib/` chooses the round. An arrow with no round behind it is grey and leads nowhere, so the name stays in its place from round to round.
- **A team that is not known yet.** The match then says where its teams come from, as in "Winner of match 25 – Winner of match 27", and a knockout match shows its number. `titleOfMatch()` in `apps/gpool-web/src/lib/match-titles.ts` makes that title, here and on the pages of the keeper.
- **Who sees a pick.** Until a match has locked, `getPoolMatch` answers `null` in place of everyone's picks, for an admin too, so no page can show them by mistake. From then on it has a line for each member, the most points first. `getPoolRound` keeps the same rule for the round of another member, which [the page of one person](#the-page-of-one-person) shows. No other route tells what somebody else picked, and none tells when they did.
- **What everyone picked.** The page says which share of the picks has each team winning, or a draw, and names up to three scores that more than one person picked. `spreadOf()` in `pool-matches.ts` counts them. `stateOf()` beside it says where a match stands: `waiting` for a team, `open`, `locked` or `finished`.
- **What the bracket earned.** On top of the matches of a knockout round, one row says how many teams of the person's bracket reached it, and which one won the final, with the points for them. `bracket-row.tsx` in `p/[pool]/` draws it, here and on the page of one person. The points of the round hold those of the bracket too, which `gainsIn()` adds up.
- **Both pages move on by themselves.** They read themselves again when the next of their matches locks or starts, with `lock-watch.client.tsx`, which Picks has too. After a result the score shows first, and the points a moment later, because [a job counts them](#the-points-and-the-standings).
- **The cards ask for nothing ahead.** Next.js asks the server ahead for every link in view, and again after each change. For a page that is drawn at each visit the answer holds nothing: on 2026-12-30 a press took as long with it as without. A matchday of a World Cup has 24 matches, so `match-card.tsx` switches it off.
- **Every way into a pool leads here:** the front page for somebody who is signed in, the switcher, "Your pools", the invite link and the email `let-in`. `poolHome()` in `pools.ts` is that path. Only whoever makes a pool comes to the page Pool first, where they invite the others.

### The points and the standings

A result gives its points by itself, as [record 0009](docs/adr/0009-a-job-counts-the-points-of-a-match-again-after-every-result.md) says.

```mermaid
flowchart LR
  keeper["The keeper saves, changes or removes a result"] --> match["A job in the queue match-scoring"]
  match --> lines["In every pool of the season: the ledger lines of that match, and those of the brackets"]
  teams["The keeper changes the matches or the teams"] --> season["A job in the queue season-scoring"]
  season --> brackets["In every pool of the season: the ledger lines of the brackets"]
  admin["An admin changes the rules of a pool"] --> pool["A job in the queue pool-scoring"]
  pool --> all["All ledger lines of that pool"]
  lines --> pages["The open pages of those pools"]
  brackets --> pages
  all --> pages
```

1. **The result and its job are saved together.** The transaction that writes a result also sends the job, with `scoreLater()` in `queue.ts` below `apps/gpool-api/src/features/scoring/`. So no result is there without its job, even when the API stops at that moment.
2. **The job counts the match again in every pool of the season,** with `scoreMatch()` in `service.ts` beside it. For each pool it locks the pool's row and then reads the result, the rules and the picks. `earnedBy()` in `match-scores.ts` finds the best line that a pick reaches. The job replaces the ledger lines of that match only when they differ, so running it twice changes nothing. A pool that fails does not hold the others back: the job goes on with the next one, and is tried again.
3. **New rules work the same way.** The transaction that changes the rules of a pool sends its job with `scorePoolLater()`, and `scorePool()` counts every match of that pool that has a result, in one transaction. So a page never shows old and new points in one table. Every kind of job locks the pool and then reads what is there, so it does not matter which one comes first.
4. **The open pages follow.** Each of those pools tells its channel `standings.updated`, after a result also when nobody in it earned a point, because the latest round may be another one now.

The standings are the sums of the ledger lines. `src/features/standings/` adds them up at each visit, for each game and for both together: over the whole season, and over the latest round, which is the last one that has a result. One read-only transaction at `repeatable read` holds all of it, so the sums are of the same moment, also while a result is being counted. Members with the same points stand in the order of their exact scores, and then of how many of their picks earned any points. After that they share the place, and the next place is left out, as in 1, 2, 2, 4. `ranking.ts` holds that order. It also works out `movement`, how many places each member has moved since the rounds before the latest one: their place by the points of those rounds, less the place they have now. So nothing keeps the places of earlier rounds, and a corrected result corrects the movement too. While nobody has points from a round before the latest one, `movement` is `null`, and the page shows none. In the web app, `p/[pool]/standings/` shows the places as a list on a phone, and from a width of 768 pixels as a table that also counts how many picks earned the points of each line of the rules. A pool that plays the bracket has one view more, "By game", at `/standings?view=game`: the points of each game beside the sum.

pg-boss runs the jobs inside the API. `src/work.ts` starts it once the app is ready, and stops it with the app: a job that runs has 20 seconds to end. The API looks for a new job every two seconds. A job that fails is tried ten more times, after waits that grow from 5 seconds to 5 minutes. After the last one it stays in the table `pgboss.job` as `failed` for 7 days. Saving the result or the rules once more, also unchanged, sends a new job. When the API dies in the middle of a job, pg-boss finds that job within about two minutes and tries it again, without a line in the log.

A new queue is one more name in `src/queues.ts`. The migrate job makes every queue on that list, and the API does not start while one is missing. Its worker starts in `src/work.ts`, beside `startScoring()`.

| Log event                | Level | Fields                                   | Written when                                                                                                                                                                     |
| ------------------------ | ----- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `match.scored`           | info  | `matchId`, `pools`, `changed`            | A job counted a match. `pools` says how many follow its season, and `changed` in how many of them the points changed, those of the brackets included                             |
| `match.scoring_failed`   | warn  | `matchId`, `poolId`, `attempt`, `error`  | The points of one pool were not counted, and pg-boss tries the job again. Without `poolId`, the job failed before it came to a pool                                              |
| `match.scoring_failed`   | error | `matchId`, `poolId`, `attempt`, `error`  | The same after the last try. The points of that match are not up to date in that pool                                                                                            |
| `pool.scored`            | info  | `poolId`, `changed`                      | A job counted a whole pool, after an admin saved its rules. `changed` says whether any points did                                                                                |
| `pool.scoring_failed`    | warn  | `poolId`, `attempt`, `error`             | The points of the pool were not counted, and pg-boss tries the job again                                                                                                         |
| `pool.scoring_failed`    | error | `poolId`, `attempt`, `error`             | The same after the last try. The points of that pool still follow its old rules                                                                                                  |
| `season.scored`          | info  | `seasonId`, `pools`, `changed`           | A job counted the brackets of a season, after the keeper changed its matches or its teams. `pools` says how many follow it, and `changed` in how many of them the points changed |
| `season.scoring_failed`  | warn  | `seasonId`, `poolId`, `attempt`, `error` | The brackets of one pool were not counted, and pg-boss tries the job again. Without `poolId`, the job failed before it came to a pool                                            |
| `season.scoring_failed`  | error | `seasonId`, `poolId`, `attempt`, `error` | The same after the last try. The points of the brackets are not up to date in that pool                                                                                          |
| `queue.failed`           | error | `error`                                  | pg-boss reported an error, such as a database that does not answer                                                                                                               |
| `queue.warning`          | warn  | `message`                                | pg-boss reported a slow query or a queue that grows                                                                                                                              |
| `migration.queues_ready` | info  |                                          | The migrate job made pg-boss's schema and the queues                                                                                                                             |

pg-boss sends the metrics of its queues too, among them `pgboss.queue.jobs`, the number of jobs by state. Platform's alert [Jobs are waiting](https://github.com/zigordev/platform/blob/main/docs/runbooks/jobs-are-waiting.md) reads that one for every app.

A whole tournament checks all of this. `tournament.db.test.ts`, next to the queue, plays one with 48 teams and 104 matches in nine rounds. Dice make up its scores, the picks and the brackets, and they always start from the same number, so every run plays the same tournament. The teams and the results go in as the keeper would send them, and the queues count them. Before each knockout round and after every round, the test compares the standings of 25 people, their points in each game, and how many places the round moved each of them, in one pool for each ready-made set, with a second count that it writes in SQL. One of them has the whole bracket right, which earns 248 points with `classic`. Then it counts every match once more, counts them all in another order, gives each pool other points and then the first ones again, and removes every result. After a change to how points are counted, another number in `diceFrom()` plays another tournament.

#### How a bracket is counted

[Record 0015](docs/adr/0015-a-team-earns-points-in-the-round-it-reached.md) says why it works like this. `countBrackets()` in `service.ts` counts all brackets of a pool, in the same transaction as the scores:

- **What earns points.** `drawBracket()` says which teams each person has in each knockout match, and `bracketLines()` in `bracket-lines.ts` compares them with the teams that are there. A team earns `exact_match` in the match where the person had it, and `right_round` when it plays in another match of that round. The winner of the final earns `champion` on top, and the winner of the match for third place `third_place`. A line belongs to the match in which the team really plays, so its points count in that round.
- **Only once the brackets have locked.** Until then they earn nothing, also when the keeper enters the teams of a match early. So no point gives away what somebody has picked.
- **All of them, each time.** One result can bring a team into the next round, so the job does not try to find out which brackets it touches. Counting the brackets of a pool with 200 people took 45 milliseconds on 2027-01-01, in a tournament with 48 teams.
- **When the teams change.** The keeper enters who plays in the next round, moves a team, or removes a match. Each of these writes sends a job to the queue `season-scoring`, in its own transaction. While [something is missing](#how-the-knockout-matches-hang-together), such as a match that the keeper took out to enter it again, the points stay as they were.

### The page of one person

`p/[pool]/standings/[memberId]/` in the web app shows one member of the pool: their place, their points, how many of their picks reached each line of the rules, and their picks round by round. In a pool with more than one game it also says what each game gave, and on top of the matches of a round stands what their bracket earned in it.

- **What it asks for.** Their round comes from `getPoolRound` with their id in `memberId`. For anybody but the person who asks, a pick and its points are `null` until the match has locked, for an admin too, and the time of a pick is always `null`. One query decides on the lock, the pick and the points together, so an answer never mixes the moments before and after a match locks.
- **Which round shows.** The nearest one, as on Matches, with the same arrows to the others. `standingPage()` in `round-choice.ts` makes the address, as in `/standings/<id>?round=1`.
- **What leads there.** Every name in the standings, where "This round" leads to that round, and every name in everyone's picks of a match. On the page Members it is every line, except for an admin: theirs lead to the person's role, and that page and this one lead to each other.
- **It moves on by itself,** as the matches do: a pick shows when its match locks, and its points when the job has counted them.

### The settings of a pool

An admin changes the pool's name, its member limit and its pinned note on the page Settings, `p/[pool]/manage/settings/` in the web app. The form sends one `updatePool` with only what differs from the pool, and each change gets a line of its own in the history.

- **The limit** goes from 2 to 200, and is 200 in a new pool. It never goes below the people who are there, those who ask to join included: the API answers 409 with `pool.limit_too_low`. Once nobody else fits, the invite link says so, and an admin reads it on the page Members.
- **The note** has 500 characters at most. The page Pool shows it to every member, with its lines as they were written, below the name of the admin who pinned it and the time. An address in it stays plain text. When the account of that admin goes, the note stays, without a name.
- **Two admins at once.** A field that nobody has touched follows the change of the other one. One that somebody has touched keeps what was typed, and the last one to save decides.
- **What is not here.** How people join is on the page Members, beside the invite link, and [when the picks lock](#when-the-picks-lock) on a page of its own. The season that a pool follows never changes.

### The invite link

Every pool has one, such as `/join?code=K7QP-4DXM`, as [record 0006](docs/adr/0006-a-pool-has-one-invite-link-that-shows-the-pool.md) says. Every member sees it on the page Members, and may pass it on.

- **What it shows.** The pool's name, its competition, how many people are in it, up to three of its admins and what its picks earn, to anyone who has the link, with or without an account. A chat shows the pool's name in its preview. Search engines are told to leave the page out.
- **How it looks.** Like the pages around sign-in, a card under the logo, because signing up is what most people do next. Below the card, somebody who is signed in reads as whom, and the logo leads them to [their pool](#who-reaches-a-pool).
- **What it does.** With `at_once`, which every new pool has, "Join" makes the person a member. With `after_approval` it puts them on the list of the admins, who let them in or decline on the page Members. An admin switches between the two there. Whoever asked while an admin still decided stays on the list after the switch, and can join with the link by then.
- **When it got into the wrong hands.** An admin makes a new link, and the old one answers 404 from then on. Whoever is in the pool, or has asked, stays.
- **The code alone.** `/pools/join` takes it typed by hand, in capitals or not, with spaces or a dash, or the whole link, and `/join` without a code leads there. A code has no vowels and nothing that looks like another character.
- **Where the code travels.** In the query of an address or in the body of a request, never in a path: the traces and the browser monitoring keep paths and drop queries, so no code reaches them.
- **Without an account.** The page leads to `/sign-up` and `/sign-in` with itself in `next`. A full pool still leads to `/sign-in`, because whoever is signed out may be in it. The person comes back to the page from there, from the two-factor page, and from the button in the email that confirms their address, also when that email goes out again because they signed in too early. `localPath` in `src/lib/paths.ts` reads each `next` the way a browser does and keeps only a page of this site, so no link leads to a stranger's site after signing in. It also drops an address that the sign-in service would refuse, such as one with a backslash in it.

`src/features/invitations/` in the API holds all of it. In the web app it is `(sign-in)/join/`, `(app)/pools/join/` and `(app)/p/[pool]/members/` below `src/app/[locale]/`.

### Who reaches a pool

Only its members, as [record 0005](docs/adr/0005-only-its-members-reach-a-pool.md) says. The hook `onlyMembers` in `apps/gpool-api/src/features/pools/membership.ts` runs before every route below `/api/v1/pools/{poolId}`, and answers anyone else with the 404 of a pool that is not there. `onlyAdmins` beside it guards what only an admin may do, and answers another member with a 403. In the web app, `requirePool()` in `src/lib/pools-api.ts` asks a visitor to sign in, and answers any other person with the 404 page of the pools, `p/[pool]/not-found.tsx`. It says that they may not be in this pool any more, or that the address may be wrong, and leads to "Your pools".

Every page of a pool starts with `/p/` and its short id, such as `/p/k7qp4dxm/matches`. So a link opens the right pool, and never tells its name. The pool that a person opened last stays in the cookie `gpool.last-pool` for a year. The front page leads somebody who is signed in to its matches, or to those of the pool they joined last, or to "Your pools" while they have none.

### When somebody leaves

A person leaves a pool on the account page, and an admin removes somebody on that member's page, below Members. `src/features/members/` in the API holds both, and `src/features/pools/leaving.ts` what follows when somebody goes by themselves. `leaveEveryPool()` in the same file runs before an account is deleted: the person leaves every pool, and what they asked to join forgets them.

- **The only admin leaves.** Whoever has been in the pool longest becomes one, as [record 0007](docs/adr/0007-a-pool-always-has-an-admin-and-passes-on-by-itself.md) says. The question before leaving names them, and the history says it afterwards.
- **The last member leaves.** The pool goes, with its history, and whoever still asks to join it gets the email `declined`.
- **An admin removes somebody.** Every page of the pool is a 404 to them at once. One that is open takes them to "Your pools", with a notice, and so does one on a phone that was asleep, as soon as it wakes up. They get no email. While people join `at_once`, the invite link still lets them in, so the question before removing says to make a new one.
- **An admin steps down.** They can while there is another one. A pool has ten admins at most, `mostAdmins` in `src/features/members/schemas.ts`, because each of them gets an email for everyone who asks to join.

The history names whoever left for as long as they have an account. After that they are "Someone who has left Gpool".

### The log of the pools

| Log event                  | Level | Fields                          | Written when                                                                                                                                                           |
| -------------------------- | ----- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pool.created`             | info  | `poolId`, `seasonId`, `ruleSet` | A person made a pool                                                                                                                                                   |
| `pool.updated`             | info  | `poolId`, `changes`             | An admin changed the pool's name, its limit, its note, when its picks lock or how people join. `changes` says which, as in `name_changed`, and never what stands there |
| `pool.rules_changed`       | info  | `poolId`                        | An admin changed what the picks earn                                                                                                                                   |
| `pool.invitation_replaced` | info  | `poolId`                        | An admin made a new invite link                                                                                                                                        |
| `pool.member_joined`       | info  | `poolId`                        | A person joined at once                                                                                                                                                |
| `pool.join_requested`      | info  | `poolId`                        | A person asked to join                                                                                                                                                 |
| `pool.member_let_in`       | info  | `poolId`, `memberId`            | An admin let somebody in                                                                                                                                               |
| `pool.request_declined`    | info  | `poolId`, `poolRequestId`       | An admin declined somebody                                                                                                                                             |
| `pool.member_updated`      | info  | `poolId`, `memberId`, `role`    | An admin made somebody an admin, or an ordinary member again                                                                                                           |
| `pool.member_removed`      | info  | `poolId`, `memberId`            | An admin removed somebody                                                                                                                                              |
| `pool.member_left`         | info  | `poolId`                        | A person left a pool, or deleted their account while they were in it                                                                                                   |
| `pool.admin_passed_on`     | info  | `poolId`                        | The only admin of a pool left it, and somebody else became one                                                                                                         |
| `pool.deleted`             | info  | `poolId`                        | The last member of a pool left it                                                                                                                                      |
| `pick.saved`               | info  | `poolId`, `matchId`             | A person made or changed their pick for a match                                                                                                                        |
| `group_pick.saved`         | info  | `poolId`, `groupId`             | A person changed the order of a group in their bracket, or whether its third goes through                                                                              |
| `winner_pick.saved`        | info  | `poolId`, `matchId`             | A person chose the winner of a match in their bracket                                                                                                                  |

No line carries an invite code, a name, a note, or what somebody picked.

## Live updates

An open page shows what changes elsewhere without a reload: in another tab, on another device or through the API. [`@zigordev/live`](https://github.com/zigordev/toolkit/blob/main/packages/live/README.md) carries it, as [record 0044](https://github.com/zigordev/toolkit/blob/main/docs/adr/0044-live-updates-reach-pages-as-server-sent-events.md) says. The API adds `GET /api/v1/live` when sign-in is on, in `apps/gpool-api/src/plugins/live.ts`, and a page hears the channels of the person who opened it:

| Channel       | Who hears it                                                                              | What it says                                                                                                                                                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `person:<id>` | That person                                                                               | `pool.created`, `pool.joined`, `pool.left`, `pool.declined` or `picks.updated`, with the pool's id. An admin also hears `request.created` and `request.gone`, on this channel and not on the pool's, so that no other member learns who asks |
| `pool:<id>`   | The members of that pool                                                                  | `pool.updated`, `member.joined`, `member.updated`, `member.left` or `standings.updated`, with the pool's id                                                                                                                                  |
| `seasons`     | The keeper                                                                                | `season.created`, `season.updated` or `season.deleted`, with the season's id. A change to a team, a player, a match or a result is a `season.updated`                                                                                        |
| `season:<id>` | The members of the pools that follow that season. The keeper hears `seasons` in its place | The same as `seasons`, for this one season, so that a page of theirs shows a new kick-off or a team that is known now                                                                                                                        |

- Each write that changes one of these runs in a transaction that also sends the notice, with `tellPerson()`, `tellPool()` or `tellAdmins()` in `src/features/pools/live.ts`, or `announceSeason()` in `src/features/seasons/live.ts`.
- `<LivePage />`, in `apps/gpool-web/src/app/[locale]/(app)/live-page.client.tsx`, keeps the stream open and asks the server for the page again on any change. The API settles what a stream hears when it opens, so "Your pools" and the account page open a new one whenever the list of pools changes. Both draw it, and so do the page of an invite link for somebody who is signed in, the keeper's lists and the keeper's pages of a season, a team, a round and a match. The pages of a pool draw `<LivePool />` in its place, from `p/[pool]/live-pool.client.tsx`. On every change, and whenever the stream comes back after a gap, it first asks the API whether the person is still in the pool, and takes somebody who is not to "Your pools". A pick of the person's own waits until 1.5 seconds have passed without another one, because the page that saved it shows it already. On the page of a match, what the keeper has entered stays until the match has another result, and on the pages Settings, "Games and scoring" and "When picks lock", what an admin has changed stays until they save it. The other pages with a form do not listen, so nothing moves while a person types.
- A page's stream opens a moment after the server read the page's data, and seconds after it on a slow phone. So the shell of the `(app)` pages, in its `layout.tsx`, takes the time before it reads anything, and hands it on through `<DrawnAt>`, in `drawn-at.client.tsx`. The page of an invite link stands outside that shell, so its own `layout.tsx` does the same. `<LivePage />` and `<LivePool />` name that time when they open their stream, and the API asks for another read at once when something on it changed since, as toolkit's [record 0105](https://github.com/zigordev/toolkit/blob/main/docs/adr/0105-a-live-page-says-when-it-was-drawn.md) says. A page that the browser's Back button brings back catches up the same way.
- In the template each page takes that time itself. Here it would come too late: the shell reads the person's pools first, and the page uses the same answer. The shell also shows them itself, with the missing picks and the requests, and it stays as it is while somebody moves from page to page. So its time is the oldest on the screen, and a change after it reaches the whole page.
- The page check proves it on the built app: the stand-in API adds a pool, takes the person out of one, and changes a season and a match, and each open page shows it. It also gives a pool another name before a page's stream opens, while the page is being drawn, while a form is open, and before somebody goes back, and the page catches up each time.

## The phones for push

A product keeps its people's phones, so that it can send them push messages through the notifications service, as [record 0070](https://github.com/zigordev/toolkit/blob/main/docs/adr/0070-push-uses-expo-notifications-and-a-firebase-project-per-product.md) says. Gpool has no phone app yet, so nothing calls the two routes `POST /api/v1/devices` and `DELETE /api/v1/devices/{deviceId}`, and it sends no push. They stay so that a phone app can come later without a change to the API, as [record 0001](docs/adr/0001-gpool-starts-from-the-product-template.md) says.

A phone's push token belongs to the person who registered it last, and no answer and no log line ever carries it. Deleting a person deletes their phones. A token has the shape that the notifications service accepts, 1 to 4,096 visible ASCII characters, so a token the service would refuse is refused at registration.

The notifications service says what became of a push on the same topic as [the emails](#the-emails-through-notifications). When Firebase says that a phone's token is no longer registered, or is no token, as `unregistered` or `invalid_token`, the API's consumer deletes that phone in the same transaction. Every other failure stays a warning in the log.

| Log event           | Level | Fields                                                     | Written when                                                                                                                      |
| ------------------- | ----- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `device.registered` | info  | `deviceId`, `created`                                      | A phone is registered. `created` is false for a token that was known                                                              |
| `device.removed`    | info  | `deviceId`                                                 | A person removed one of their phones                                                                                              |
| `push.sent`         | info  | `requestId`, `deviceId`, `attempts`                        | The notifications service says Firebase took it                                                                                   |
| `push.failed`       | info  | `requestId`, `deviceId`, `attempts`, `reason`, `forgotten` | Firebase says the phone is gone, once the phone's deletion is saved. `forgotten` says whether the API still had it and deleted it |
| `push.failed`       | warn  | `requestId`, `deviceId`, `attempts`, `reason`              | The notifications service says it will never send it, for any other reason                                                        |

## Sign-in

People sign in through [`@zigordev/auth`](https://github.com/zigordev/toolkit/blob/main/packages/auth/README.md), with email and a password, passkeys, optional two-factor and Google, as [record 0050](https://github.com/zigordev/toolkit/blob/main/docs/adr/0050-sign-in-carries-over-novembers-design.md) says. Better Auth runs in the API, which serves `/api/auth/*`, keeps users and sessions in the API's own database, and answers `GET /api/v1/me` with the person who is signed in. Every other route of [the API](#the-api) asks for the same session.

- **On this Mac, in containers:** sign-in is on at `http://gpool.localhost`, as `compose.local.yaml` sets.
- **With the dev servers:** run `pnpm dev api`, and `API_URL=http://127.0.0.1:3000 pnpm dev web` as [hot reload](#while-you-edit-one-app-hot-reload) shows, then open `http://localhost:3001`. The web app forwards `/api/auth/*` to the API on its own origin, and the API has sign-in on for that origin, from `apps/gpool-api/.env.development`. The API also reads an untracked `.env.local` beside it, which is where the Google client's two values go. Git ignores every `.env*.local` file.
- **In production:** sign-in is off until the API has `AUTH_SECRET` and `AUTH_URL`. A product sets them once its emails can reach the notifications service, as [the emails](#the-emails-through-notifications) say.

Sign-in sends four emails: verify an address, choose a new password, someone tried to sign up with your address, and confirm a deletion. The API builds each with [`@zigordev/email`](https://github.com/zigordev/toolkit/blob/main/packages/email/README.md), in the language the browser asks for, and the notifications service delivers it, as the next section says. Each wears the product's colours and shows its logo beside its name. The API's `src/product.ts` gives the name, and `AUTH_URL` the address that serves the logo.

The web app has the pages: `/sign-in` with Google, a passkey or a password, `/sign-up` with Google or a password, `/two-factor` for the authenticator's code or a backup code, `/forgot-password` and `/reset-password` for a forgotten password, and `/account` to add a passkey, turn on two-factor, leave a pool, sign out or delete the account. They use `@zigordev/auth/client`. All but the last share one look with the page of [an invite link](#the-invite-link), a card under the product's logo, as [the pages and their security](#the-pages-and-their-security) says.

"Forgot your password?" on the sign-in page leads to `/forgot-password`, which asks for the email address. The answer is the same whether or not the address has an account, so the page tells nobody who has one. The email's link works once, for one hour, and opens `/reset-password`, which takes the new password. A link that no longer works opens the same page, which then offers a new one. A new password ends every session, so the person signs in again on each device. Somebody who only ever came in with Google gets a password this way too.

The page a person came for travels with them. A page that needs a person, such as `/account`, sends one who is not signed in to `/sign-in?next=%2Faccount`, and the other pages of the card carry that `next` along, also through the link for a new password. So the page opens after the password, Google, a passkey or the second step, and after the button in the email that confirms the address. That email comes once more to somebody who signs in before confirming, and its button leads to the same page. After a password, Better Auth's client opens the page by itself, because the web app sends it as `callbackURL`.

`localPath` in `src/lib/paths.ts` reads each `next` the way a browser does and keeps only a page of this site, so no link leads to another site after a sign-in. An address that names another site or two pages opens the front page instead, which sends a signed-in person on to [their pool](#who-reaches-a-pool). So does one that Better Auth would refuse: with a backslash anywhere, or with an encoded slash or backslash in its path. Without a `next` that same page opens.

### Google on this Mac

The owner's client `template on this Mac`, in the Google Cloud project `zigordev`, serves the dev servers of every product: it sends people back to `http://localhost:3001/api/auth/callback/google`, because Google accepts plain http only for `localhost`. So Google works with the dev servers, not at `gpool.localhost`:

1. Put `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` in `apps/gpool-api/.env.local`.
2. With the product up, run `pnpm dev api`, and `API_URL=http://127.0.0.1:3000 pnpm dev web`.
3. Open `http://localhost:3001/sign-in` and choose "Continue with Google".

## The emails through notifications

The API never sends mail itself. It hands each email to the notifications service as a request event over Kafka, and reads what became of it, as [record 0042](https://github.com/zigordev/toolkit/blob/main/docs/adr/0042-notifications-takes-requests-and-gives-outcomes-over-kafka.md) says. Kafka is reached only through [`@zigordev/events`](https://github.com/zigordev/toolkit/blob/main/packages/events/README.md), and the events themselves come from [`@zigordev/notifications-events`](https://github.com/zigordev/notifications/blob/main/packages/notifications-events/README.md), which the notifications repo publishes.

```mermaid
flowchart LR
  signUp["A sign-up"] --> outbox["events_outbox in the API's database"]
  outbox --> relay["The relay, every second"]
  relay --> requests["notifications.requests.gpool-api"]
  requests --> service["The notifications service: Mailpit or SES"]
  service --> outcomes["notifications.outcomes.gpool-api"]
  outcomes --> consumer["The API's consumer logs email.sent or email.failed"]
```

1. Sign-in calls the API's sender, which saves the email as an `email.requested` event in the table `events_outbox`, in the API's own database. The request holds the address, the subject and both bodies, and the labels `template` and `locale`.
2. The relay of `@zigordev/events` sends the saved events to the topic `notifications.requests.gpool-api` within a second. While Kafka is down they wait in the table, and sign-up keeps working.
3. The notifications service delivers the email, from `no-reply@zigordev.com`, the first sender of `gpool-api` in its `producers.json`. On this Mac the email lands in Mailpit.
4. The service answers on `notifications.outcomes.gpool-api`, and the API's consumer, in the group `gpool-api.notification-outcomes`, logs the answer. The same consumer reads the outcomes of pushes, as [the phones for push](#the-phones-for-push) says.

The request's id comes from the key that sign-in gives each email: it is the SHA-256 of the app's name and the key, written as a UUID of version 8. The notifications service accepts an id once, so a retry never sends twice, and the notice that someone tried to sign up with an address goes out at most once in each ten-minute window, as `@zigordev/auth` promises.

| Log event         | Level | Fields                                        | Written when                                           |
| ----------------- | ----- | --------------------------------------------- | ------------------------------------------------------ |
| `email.requested` | info  | `requestId`, `template`                       | The request is saved in the outbox                     |
| `email.sent`      | info  | `requestId`, `attempts`                       | The notifications service says the mail server took it |
| `email.failed`    | warn  | `requestId`, `attempts`, `reason`, `smtpCode` | The notifications service says it will never send it   |

No line carries an address, a subject or a link. `@zigordev/events` adds the numbers of the outbox, the consumer's lag and the dead letters, and `/health` names two parts. `kafka` turns the answer to `degraded`, not `error`, while Kafka is down. `topics` turns it to `error` while Kafka says that a topic the API reads does not exist, a mistake in the setup that a deploy must not ship.

Kafka is optional. The three `KAFKA_` settings come all together or not at all, and sign-in needs them. Without them the API starts no relay and no consumer.

### The emails of the pools

| Template       | Who gets it            | When                                                                              |
| -------------- | ---------------------- | --------------------------------------------------------------------------------- |
| `join-request` | Each admin of the pool | Somebody asks to join                                                             |
| `let-in`       | The person who asked   | An admin let them in. Its button opens the matches of the pool                    |
| `declined`     | The person who asked   | An admin declined, or the last member left the pool. The email does not say which |

- **Their texts** are React Email components in `apps/gpool-api/src/features/invitations/email.ts`, in English and in Spanish. `pnpm --dir apps/gpool-api run emails` writes them as HTML and plain text into `src/generated/emails.ts`, with a gap for each name and link. So the running API never loads React Email, and its image does not hold it. A test fails while the file and the components differ.
- **Their look** is that of the emails of sign-in: Gpool's colours, and the logo beside the name above the message.
- **Their language** is the one in `email_settings`, because an email to an admin leaves while another person has the page open.
- **A name in them is somebody else's text.** It is escaped, ends after 60 characters, and is written so that no mail app turns it into a link. No subject holds a name, because the notifications service keeps the subjects after it has deleted the bodies.
- **They go out once.** The request's id comes from the pool, the person, the admin and the day, so somebody who asks again and again causes one email a day for each admin. An answer goes out once for each request.
- **They are saved with what they tell of,** in the same transaction. So there is no email about a request that was not saved.

### What the broker and the service need first

| What                                                                                                                              | Where                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The two topics of `gpool-api` with their dead-letter topics, and the rule that lets the notifications service set a request aside | `platform`, in `KAFKA_SETUP`, so on every broker, production's included: the service reads the request topic of every app in its `producers.json`, and one missing topic stops it reading any of them |
| The Kafka user `gpool-api`, and the rules that let it write its requests and read its outcomes                                    | `platform`, in `KAFKA_SETUP`. On the laptop the password is `local-only-gpool-api`                                                                                                                    |
| The entry of `gpool-api` in `apps/notifications-api/producers.json`                                                               | `notifications`. It comes after the topics, which `platform` makes first                                                                                                                              |

In production the password lives once, at `/gpool/KAFKA_PASSWORD` in Parameter Store: the API reads it as `KAFKA_PASSWORD`, a name in its `.env.production.example` without the app's name in front, and the shared services read the same parameter to make the Kafka user, as `platform`'s record 0028 says.

### Try it on this Mac

Start the shared services and the product, from this folder:

```bash
pnpm local:up
```

The shared services start the notifications service too, from its published image, after Kafka's topics and users are made. Nothing else has to run.

Sign up at `http://gpool.localhost/sign-up`, or at `http://localhost:3001/sign-up` with the dev servers of [hot reload](#while-you-edit-one-app-hot-reload). The email arrives in Mailpit at `http://mail.localhost` within a few seconds, from `no-reply@zigordev.com`, with the product's logo and colours, and its button confirms the address, signs the person in and opens the page they came for. The API's `email.requested` and `email.sent`, and the service's `email.accepted` and `email.sent`, carry the same trace.

`pnpm dev api` reaches the broker at `localhost:9094`, the port that the shared services publish for apps outside a container, with the settings in `apps/gpool-api/.env.development`.

### How the tests check it

`src/features/account/sign-in.db.test.ts` runs every sign-in path against a real PostgreSQL and a real Kafka, which the API tests' global setup starts. It also registers and removes a person's phones, and checks that the phones go with their account. The file makes topics of its own with `createTopics` from `@zigordev/events/testing`, and runs a stand-in for the notifications service on them: it reads each request, keeps it, and answers `email.sent`, or `email.failed` for an address at `refused.example.com`. The tests follow the links in the requests' plain text, and check the logs of both answers, the one notice in ten minutes, the second link to somebody who signs in before confirming, and that no log line carries an address or a link.

## The texts in English and Spanish

Every text of the web app exists in English and in Spanish, in `apps/gpool-web/messages/en.json` and `messages/es.json`, under the same names. [Web apps](https://github.com/zigordev/toolkit/blob/main/docs/handbook/web-apps.md) explains the whole of it: how a page reads its texts, how a request picks its language, and the check.

- **The language:** the address says it, as [record 0089](https://github.com/zigordev/toolkit/blob/main/docs/adr/0089-every-web-app-puts-its-language-in-the-address.md) decides. English has no prefix, `/account`, and Spanish starts with `/es`, `/es/account`. The language selector in the top bar of every page links to the same page in each language. Nothing follows the browser's language, and no cookie keeps it.
- **The texts in a page:** `getTranslations('signIn')` in a server component, `useTranslations('signIn')` in a component that runs in the browser. The names are typed from `en.json`, so `pnpm check` fails on a page that asks for a name with no text.
- **The sign-in pages' problems:** the functions in `src/lib/sign-in.ts` answer with a code, such as `wrong-credentials`, and the page puts it into words in the person's language. Better Auth's own messages are in English, so they never reach the page.
- **The check:** `pnpm exec zigordev check texts` runs `inlang check` on `apps/gpool-web/project.inlang`, and fails on a text missing or empty in one language, short of a variable, or used by no code.

The emails of sign-in pick their language from the browser's `Accept-Language`, not from the address: the API, which builds them, does not see the page's address. [The emails of the pools](#the-emails-of-the-pools) follow the page's language, which `browserApi` sends along.

## The logo

The product shows a logo made from one shape, `logo/mark.svg`, as [Logos](https://github.com/zigordev/toolkit/blob/main/docs/handbook/logos.md) says.

Run the command from this folder after a change to the shape or to the product's colours in `@zigordev/tokens`, and commit what it writes:

```bash
pnpm exec zigordev logo
```

It makes every file of the logo again, for each app, and records them in `logo/made.json`.

- **The web app.** Next.js finds the tab icons, the home-screen icon and the shared-link picture in `src/app`, and names them in the head of every page. The top bar and the foot of the front page show the tab icon before the product's name, and the pages on a card show it above their title. A shared link's picture needs a full address, so the web app reads its own address from `APP_URL`, and does not start without it. The proxy leaves every logo file out, so none of them carries a content security policy. The image copies `public/`, which holds `logo/email.png`.
- **The emails.** Each asks the web app for `/logo/email.png` when somebody opens it, and shows it above the message, beside the product's name. A mail app that blocks pictures shows the name alone.

## The front page

Somebody who is not signed in sees the front page at `/`: a sentence that says what Gpool does, two buttons, a picture of a pool, three points and a small foot. Somebody who is signed in goes on to [their pool](#who-reaches-a-pool). The page needs nothing from the API for a visitor, so it shows while the API is down too.

What it says stands in one folder, `apps/gpool-web/src/app/[locale]/(site)`, and in one group of texts, `front`, in each language:

| What                                                         | Where                                                                                                                                                                                                                             |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The label, the title and the description                     | `front.label`, `front.title` and `front.description`. Search engines and shared links show the description too                                                                                                                    |
| The two buttons                                              | `page.tsx`. "Make a pool" leads to `/sign-up`, and after it to the page where a pool is made. "Sign in" leads to `/sign-in`                                                                                                       |
| The three points, each an icon, a few words and one sentence | `page.tsx`, with the texts from `front.pickTitle` to `front.rulesText`                                                                                                                                                            |
| The picture of a pool                                        | `picture.tsx` draws a round and the standings with the design system's parts, small, with made-up people and a made-up result. So it wears Gpool's colours, follows light and dark, speaks each language, and needs no image file |
| Who made it                                                  | `layout.tsx`, with the text `app.madeBy`                                                                                                                                                                                          |

toolkit's [record 0106](https://github.com/zigordev/toolkit/blob/main/docs/adr/0106-a-product-meets-a-visitor-with-a-front-page-and-one-sign-in-card.md) says why the page looks like this, and how the owner chose it.

## The pages and their security

Every page wears the design system, `@zigordev/ui`, and follows the person's light or dark setting. The language layout, `src/app/[locale]/layout.tsx`, sets the language, the colours and the monitoring. Under it, each kind of page has a shell of its own, in a folder whose name in round brackets shows in no address:

| Folder      | Its pages                                                                                                             | Its shell                                                                                                                                                                                                                                  |
| ----------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `(site)`    | The front page                                                                                                        | A quiet top bar with the logo, the language selector and "Sign in", and the foot                                                                                                                                                           |
| `(sign-in)` | `/sign-in`, `/sign-up`, `/two-factor`, `/forgot-password`, `/reset-password`, and `/join`, the page of an invite link | A bar with the language selector alone, and one card in the middle, under the logo, which leads to the front page                                                                                                                          |
| `(app)`     | Every other page: the pools, the account, the keeper's pages and the 404 page                                         | The top bar with the logo, the language selector and the account menu, which holds light or dark, the account page and sign out, and for the keeper the competition data too. For a visitor, "Sign in" stands in place of the account menu |

Each shell starts with a skip link and holds one `<main>`. For someone in a pool, the top bar of `(app)` also holds the switcher, which moves them between their pools, says how many picks are missing in each, and leads to joining or making another one. The pages of a pool have its four places, Matches, Picks, Standings and Pool: in a bar at the bottom of a phone, in a rail beside the content on a tablet, and in a sidebar on a computer, which closes to the rail and remembers it. Picks has a badge with the number of picks that are missing. An admin has Settings, Members, Scoring and Lock time there too, and on Members a badge with the number of people who ask to join. The top bar has no search, as [record 0079](https://github.com/zigordev/toolkit/blob/main/docs/adr/0079-the-template-has-no-command-palette.md) says. The language selector opens the app's languages, each named in its own language, signed in or not. The forms use React Hook Form with the Zod schemas of `apps/gpool-web/src/lib/forms.ts`, so a field that fails says why under it, in the person's language. [Web apps](https://github.com/zigordev/toolkit/blob/main/docs/handbook/web-apps.md) explains each part.

Every page has a title of its own in the browser's tab: its heading, then where it stands, and then the product, such as "Members · The office — Gpool". So a person tells two tabs apart, and a screen reader says which page has opened. The text `app.pageTitle` holds the pattern, and a page fills it in one of three ways:

- **With a text of its own,** such as "Your pools": `generateMetadata` returns `pageMetadata`, from `apps/gpool-web/src/app/[locale]/page-metadata.ts`, with the words of the heading.
- **A page of a pool** draws `<PoolTitle>`, from `pool-title.tsx` in the folder `p/[pool]`, which puts the pool's name last. A page that shows one round names it too when the address does, as `?round=3`. So a step through the rounds changes the title, and "Matches" without a round keeps one that stays right on a bookmark.
- **A page of the keeper** draws its trail with `trail()`, from `trail.tsx` in the folder `data`, and the title says the same names from the page up, such as "Edit · Spain · European Championship 2028 — Gpool".

The last two read their names from the API, so the page itself draws the title, and the layout of each folder exports `metadata` with the title `null`. Next.js works out the metadata of every link that it loads ahead: with a name from the API in there, "Your pools" would read each pool before anybody opens one. toolkit's page [The page's title](https://github.com/zigordev/toolkit/blob/main/docs/handbook/web-apps.md#the-pages-title) says more.

A form keeps a press that comes before the scripts of its page, as toolkit's [record 0107](https://github.com/zigordev/toolkit/blob/main/docs/adr/0107-a-form-keeps-a-press-that-comes-before-its-scripts.md) says. Until the scripts arrive, the browser would send the form by itself and write every field into the page's address, a password too. So each form hands its `action` to `useEarlyPress`, in `apps/gpool-web/src/lib/early-press.client.ts`: React holds the press, and the form sends itself one time when the scripts run, with what its fields held at the last press. That counts as typed, so a change by another admin does not replace it. The button of an invite link has no field to bring along. It stands in a form of its own and hands the `action` to `useKeptPress`, in the same file, which keeps the press alone.

A choice among several, made that early, needs one step more: React Hook Form sets such a group back to the value that the page came with. `registerChoice`, in `early-choice.client.ts` beside it, takes over what the person has chosen. Every such group in a form that keeps an early press uses it: on the pages "When picks lock", "Make a pool" and "Add a competition".

Four forms have `method="post"` in its place. An early press on "Games and scoring", on the result of a match, or on its teams and kick-off saves nothing and draws the page again: the numbers do not change without the scripts, and a first visit shows the kick-off in UTC for a moment. What an admin ticks early on "Games and scoring" stays, with `keepEarlyChoice()` in its form. The last step of turning on two-factor shows only once the scripts run. `apps/gpool-web/src/app/forms.test.ts` fails on a form that does neither.

`apps/gpool-web/src/proxy.ts` gives every page a content security policy with a fresh nonce: only scripts and styles that carry it run, from the page's own address, and nothing may show the page in a frame. So every page is rendered per request. The app has its own 404 page and its own page for a failure, in both languages, because those of Next.js set inline styles. "Try again" on it asks the server for the page once more.

`pnpm test:browser`, from the root, runs the web app's browser tests and then its page check, in Chromium. The browser tests render each form and the account's buttons, click and type as a person would, and cover every module named `*.client.tsx`, which `pnpm check` leaves out of its coverage, against the same floor of 90%. The page check starts the web app from its build with a stand-in for the API, and opens every page as the person it is for: in English and Spanish, in light and in dark. Each page has to carry a title of its own, and no two the same one. It also signs in, from good and odd `next` addresses, and checks which page opens. A visitor's pages have to fit a phone 320 pixels wide in both languages, a page that failed has to load on a new try, and each form is pressed before its scripts have arrived. It fails on any finding of axe, on anything the policy blocks and on any error in the browser. The checks that only open a page and read it run four at a time, and `maxConcurrency` in `vitest.pages.config.ts` holds that number, which is that of the processors of GitHub's machine. All others press, type or change what the stand-in answers, so they run one after the other. The pipeline's Browser job runs both on every pull request. Run `pnpm build` first.

`pnpm test:journeys` runs the journeys in `apps/gpool-web/journeys/`, in Chromium, against the product's own containers behind the ingress at `http://gpool.localhost`, so start them first with `pnpm local:up`. Each makes its accounts on `journeys.example` addresses through the API, confirms them in the database, and deletes them at the end. Sign-in takes three tries in ten seconds from one address, so a journey that is refused waits as long as the answer says, and tries again. A press on a page whose scripts are still on their way does nothing, and a sign-in loads the next page anew, so `sendSignIn` ends only once that page has loaded.

| Journey             | What it walks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sign-in.test.ts`   | Signs in, opens the account page from the account menu, reads who is signed in, signs out, and checks that the account page asks to sign in again. It proves the wiring that every product keeps: the ingress, the session cookie, the web app's calls to the API, and the database                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `pool.test.ts`      | Signs in, makes a pool for the competition "Journey League" with the rules 4-3-2, sees it show in a second window without a reload, opens its four places, its rules and its history, and comes back to its matches from the front page. Then a second person opens its address, signs in and gets the 404 page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `joining.test.ts`   | Makes a pool for the competition "Journey Premier League" and opens its invite link as somebody without an account, who signs up, signs in, comes back to the link and joins: the page Members of the first person shows them without a reload. Then an admin decides who joins: a third person asks, is let in, and their open page takes them to the matches of the pool. A new link makes the old one a 404                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `members.test.ts`   | Makes a pool for the competition "Journey Second League", which two more people join. The first gives it another name, a limit of three people and a pinned note, which the other two read on the page that they have open, without a reload. Then the first makes the second an admin, who removes the third: the page that the third has open takes them to "Your pools". Then the first leaves on the account page, and the second, and the invite link of the pool is a 404                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `standings.test.ts` | Makes a pool for the competition "Journey Third League", which a keeper joins. Both pick the score of its one match, and a second window on the page of that match hides the keeper's pick. Then the match starts: another press on the page Picks that is still open is refused, the first pick stays as it was, and the page of the match shows both. The keeper enters the result of that match, corrects it and removes it. The standings that the first person has open show the points each time, without a reload, and so does the page of the match. In between, that person changes what a pick earns: numbers that give a better pick less are refused, and with 4-3-2 every open page shows the new points. Then that person chooses that the picks lock at the first kick-off of each round, which the page Rules says, and the picks that show stay shown. The keeper also has the page of the first person open: it hides the pick until the match starts, and then shows what it earned |
| `bracket.test.ts`   | Makes a pool for the competition "Journey Nations Cup" and fills in the bracket: the first three teams of both groups, then the winners up to the champion. A second window on the page Picks counts them without a reload. Then the first match starts: another press on the bracket that is still open is refused, the page locks and shows the champion from before, and so does the page Picks. Then the knockout matches get their teams and their results, and that person, an admin, gives the champion more points on the page "Games and scoring". The standings by game, open in the second window, show the points of the bracket without a reload. Without the bracket they are gone, and so is that view                                                                                                                                                                                                                                                                                  |
| `keeper.test.ts`    | Signs in as the keeper, adds the competition "Journey Cup", pastes six teams, moves one to another group, pastes its squad, gives a player another number, pastes two matches, enters a result on penalties, and deletes the season. It touches no other competition. `compose.local.yaml` names its address in `KEEPER_EMAILS`, and that of the keeper in `standings.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

They do not test each page, which the page check does. On the way they measure LCP, INP and CLS on the pages they load, print them, and fail above the thresholds that web.dev calls good: 2.5 seconds, 200 milliseconds and 0.1. [Record 0076](https://github.com/zigordev/toolkit/blob/main/docs/adr/0076-the-template-tests-its-web-app-with-one-journey-and-a-speed-check.md) says why the template has one of them and a product adds its own. The pipeline's Journeys job runs them on every pull request. Chromium has to be installed once: `pnpm exec playwright install chromium`.

Browser monitoring starts on every page once `RUM_URL` names a path on the product's own address. The compose files set it to `/rum`, which platform's shared services route to Alloy's Faro receiver on every address, the laptop's from `@zigordev/stack` 1.11.0 on. [`@zigordev/rum`](https://github.com/zigordev/toolkit/blob/main/packages/rum/README.md) runs Grafana Faro and keeps every query, user and console line in the browser. The app tracks no interaction yet. The first one joins the list in `apps/gpool-web/src/lib/interactions.ts`, in the pull request that records it.

A test of the web app never writes out a text: it reads it from the messages with `textsIn` from `apps/gpool-web/test/texts.ts`, so a translator who changes a text in Fink breaks no test.

## The feature flags

The API keeps its flags in `apps/gpool-api/flags.json`, and reads them in the app through [`@zigordev/flags`](https://github.com/zigordev/toolkit/blob/main/packages/flags/README.md). Its image carries the file, so a flag changes through a pull request and takes effect with the deploy. No flag server runs.

There is no flag yet. The first one comes with the first part of Gpool that ships switched off.

Every flag carries a removal date in `metadata.removeBy`. The `flags` rule of `zigordev check` fails `pnpm check` on a flag without that date, and on one past it.

A test sets a flag by pointing `FLAGS_FILE` at a file of its own.

## How each app starts

Both start the same way: Node.js loads `@zigordev/otel/register` with `--import`, before any code of the app. Telemetry is then in place when the web server is created, so each request gets a span and a duration, in the web app too. The last line of each `Dockerfile` is that same command.

An app that misses a setting stops at once: it writes which settings are wrong to its error output, and ends with code 1 before it takes a request. The API gets this from Node.js, which ends a process on an error that nobody caught. Next.js catches what its start hook throws and carries on, so the web app ends the process itself. Its start hook is `src/instrumentation.ts`, and the part of it that only Node.js can run is `src/lib/start.ts`.

The API's start lives in `src/start.ts` too. `start()` reads the settings, builds the app, listens and writes `service.started`. The server it returns has a `stop()`, which writes `service.stopping`, closes the app, sends the last telemetry and gives the exit code. `stopOnSignals()` calls it on a SIGTERM or a SIGINT. `src/main.ts` is the two lines that join them.

That keeps every line that does something inside the tests' reach. A test that starts `src/main.ts` as a process of its own proves the real start and stop, but coverage cannot see inside that process. The coverage of the apps alone, without these processes, meets the floor of 90%.

## How it runs in containers

`compose.yaml` describes each service once, the way it runs everywhere. The other two files hold only what differs.

| What                 | In `compose.yaml`                                                                                                                                    | Why                                                                                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The image            | `ghcr.io/zigordev/<app>:${VERSION:-local}`                                                                                                           | One image per app, tagged with the version that runs                                                                                                                 |
| The version          | `VERSION` also becomes `OTEL_SERVICE_VERSION`                                                                                                        | The telemetry names the same version as the image. A laptop build is `local`                                                                                         |
| The user             | `user: "1000:1000"`, the user `node` of the image                                                                                                    | Nothing runs as root                                                                                                                                                 |
| The file system      | `read_only: true`. Each app gets `/tmp` in memory, of 1 MiB, for the drain below, and the web app one more folder of 64 MiB for the cache of Next.js | A process that is broken into can change no file                                                                                                                     |
| The privileges       | `cap_drop: [ALL]` and `no-new-privileges`                                                                                                            | The process holds no special right and can gain none                                                                                                                 |
| The first process    | `init: true`                                                                                                                                         | Signals reach the app, and no dead child process stays behind                                                                                                        |
| The stop             | `stop_grace_period: 30s`                                                                                                                             | The app gets 30 seconds to finish its requests after a SIGTERM                                                                                                       |
| The limits           | 256 MiB and one CPU for the API, 384 MiB and one CPU for the web app                                                                                 | One app can never take the host down                                                                                                                                 |
| The health check     | It fails while `/tmp/drain` exists, and otherwise `wget` asks `http://127.0.0.1:3000/health`, every 2 seconds until it first passes, then every 10   | Compose and the deploy know when the app can take requests, and the ingress stops sending it requests while it drains                                                |
| The drain            | The label `docker-rollout.pre-stop-hook: "touch /tmp/drain && sleep 35"`                                                                             | On a deploy, docker-rollout writes `/tmp/drain` in the old container. Its health check fails within 30 seconds, the ingress takes it out, and only then does it stop |
| The restart          | `restart: unless-stopped`, for both apps and the database. The migrate job keeps `restart: "no"`                                                     | The host restarts itself at night for its updates, and everything comes back                                                                                         |
| Images of others     | The database's image is pinned by its digest: `postgres:18.7-alpine3.24@sha256:…`. The API's tests read it from `compose.yaml`                       | The host runs exactly the image that was checked, and the tests run the same one. Renovate proposes a new digest                                                     |
| The route            | Two labels: `traefik.enable`, and the port the app listens on                                                                                        | The ingress finds the app by its labels. No port is published                                                                                                        |
| The network          | `zigordev`, which the shared services create                                                                                                         | The ingress and the telemetry agent are reached by name on it                                                                                                        |
| The telemetry target | `OTEL_EXPORTER_OTLP_ENDPOINT: http://alloy:4318`                                                                                                     | Every app sends to the agent, and never to Grafana itself                                                                                                            |

`compose.local.yaml` adds how each image is built, the environment name `local`, and the address: the web app answers at `gpool.localhost`, and the API at the same address under `/api`. `compose.production.yaml` adds the environment name `production` and the address `gpool.zigordev.com`. The web app's own address, `APP_URL`, is in `compose.yaml` as `https://gpool.zigordev.com`, because the web app does not start without it and the contract starts the product from `compose.yaml` alone. `compose.local.yaml` replaces it with `http://gpool.localhost`. The API's own health route is not reachable from outside: `/health` at the product's address is the web app's.

The limits come from a measurement. On 2026-11-23, after 800 requests through the ingress, the API held 65 MiB and the web app 110 MiB. With the 256 MiB of PostgreSQL they add up to 896 MiB, the product's share of the host's memory. Platform's `infra/products.json` holds that number as the product's `memory`, so a new limit changes it there too, as [platform's record 0044](https://github.com/zigordev/platform/blob/main/docs/adr/0044-the-memory-limits-of-everything-on-the-host-fit-its-memory.md) says.

The start time of the health check comes from a slow start. On 2026-12-07, on a host that had just booted, a product's API took 64 seconds to answer, past the 50 seconds or so it had then. So each app gets 120 seconds, as [record 0071](https://github.com/zigordev/toolkit/blob/main/docs/adr/0071-apps-get-120-seconds-to-start-before-their-health-check-counts.md) says. A failed check does not count until the app has passed one or the 120 seconds are over. An app that starts well is healthy at once, and one that never answers is unhealthy after about 140 seconds.

### How the images are built

Both images are built from the root of the repo, because the apps use its lockfile, its settings and its packages. `compose.local.yaml` names that root as the build context. Each `Dockerfile` has its own ignore file beside it, `Dockerfile.dockerignore`, which keeps `.git`, the docs, the tests and every `node_modules` out of the build.

Each `Dockerfile` has two stages on the same Node.js image.

1. **The build stage** installs pnpm at the version that `package.json` pins, installs from the lockfile, compiles the shared packages, and then runs `pnpm deploy --prod`. That command writes one self-contained folder: the app with its production dependencies only.
2. **The final stage** takes the current Alpine packages, removes npm, copies that folder in, and switches to the user `node`.

The API's `pnpm deploy` has one more option, `--no-optional`. It leaves out the optional packages: those that a library can use and works without. The reason is Better Auth, which sign-in is built on. It can work with Next.js and React, and names both as packages that it uses when they are there. Both apps share one lockfile, and the web app brings Next.js into it, so pnpm ties that Next.js to the API's Better Auth too. Without the option, `pnpm deploy` copies it into the API's image, where nothing loads it. Measured on 2026-12-31, the option took the API's image from 195 MB to 89 MB as stored and sent.

What else the option leaves out, the API does not miss today. The Kafka client counts its checksums in WebAssembly instead of native code, and does not get its own reader for Protobuf, which our events do not use. But a library that brings its native part as an optional package, such as sharp, which resizes pictures, works on the laptop and not in the image. [toolkit#443](https://github.com/zigordev/toolkit/pull/443) says what to do then. The web app's `pnpm deploy` does not have the option, because Next.js brings its compiler as an optional package.

The web app's build stage has one more step. Next.js keeps a few modules outside its bundle, such as the logger, and links to them from `.next/node_modules` by a path relative to where it was built. So the web app is built inside a deployed copy of itself, where those paths are the ones the image has.

Inside that copy the build script runs through Node.js itself, with `node --run build`, and not through pnpm. pnpm installs a folder once more before it runs a script there, and the copy does not carry this repo's settings. In a product, where our own packages come from npm, that second install failed for a day after each of our releases: the copy did not know that `@zigordev/*` is exempt from pnpm's one-day wait. `pnpm deploy` has already installed the copy, under the settings of the repo, so nothing is skipped.

| Image       | Size as stored and sent | Built for |
| ----------- | ----------------------- | --------- |
| `gpool-api` | 89 MB                   | arm64     |
| `gpool-web` | 219 MB                  | arm64     |

## How it reaches production

`.github/workflows/ci.yml` runs the pipeline and its gate `check` on a pull request: once for each push and once for each edit of its title, its description or its labels, in two queues, so that neither run stops the other. On a merge to `main` it also runs Publish, which builds both images for arm64, pushes them as `ghcr.io/zigordev/<app>:<commit>` and attests them. Once the product is live, Deploy follows, which verifies them, asks the host to run the commit, and checks `https://gpool.zigordev.com/health` from outside. [Delivery](https://github.com/zigordev/toolkit/blob/main/docs/handbook/delivery.md) explains each step, and what a product needs before its first deploy.

The three workflows are `toolkit`'s, pinned to one commit of it, and Renovate moves all three together.

## The contract test

Every app on the platform keeps twelve promises, and [the platform page](https://github.com/zigordev/toolkit/blob/main/docs/handbook/the-platform.md) lists them. The first six are checked on the images themselves, and promise 7 on the compose files and on each app that the ingress routes:

```bash
pnpm check:contract
```

It builds both images, starts them once more under the name `gpool-contract`, on a network of their own, and holds each app to the promises with `zigordev contract`. It first reads `compose.yaml` and `compose.production.yaml` together, as the host does, and checks the rules of the deploy and the backup that [Delivery](https://github.com/zigordev/toolkit/blob/main/docs/handbook/delivery.md) lists. A product that already runs at `gpool.localhost` is not touched. It takes about half a minute once the images are built, and it needs Docker running, but not the shared services. Its output looks like this:

```text
the compose files
  kept    7  compose.yaml names the product gpool, which is its project's name on the host
  kept    7  our images and their OTEL_SERVICE_VERSION follow VERSION: ghcr.io/zigordev/gpool-api and ghcr.io/zigordev/gpool-web
  kept    7  every other image is pinned by its digest: postgres
  kept    7  every long-running service restarts unless stopped, and a job never does
  kept    7  gpool-api and gpool-web drain before they stop: no fixed name or port, /tmp in memory, and the pre-stop hook of docker-rollout
  kept    7  .env.production.example names 4 secrets, with no value, and the compose files use no other
  kept    7  compose.production.yaml routes gpool-api and gpool-web to gpool.zigordev.com
  kept    7  gpool-postgres carries the label com.zigordev.backup: postgres, so the backup on the host finds it
gpool-api
  kept    1  an arm64 image that runs as the user 1000:1000
  kept    2  without its settings it stops at once, with code 1
  kept    3  it listens on the port in PORT, and answers GET /health with 200 and its version local
  kept    4  7 lines, all JSON, with nothing a visitor sent
  kept    5  traces and metrics reached the agent under the name gpool-api
  kept    6  it stopped 1.4 s after a SIGTERM with code 0, and answered the request it had begun
  kept    7  its health check fails while /tmp/drain exists, and passes again once it is gone
gpool-web
  kept    1  an arm64 image that runs as the user 1000:1000
  kept    2  without its settings it stops at once, with code 1
  kept    3  it listens on the port in PORT, and answers GET /health with 200 and its version local
  kept    4  6 lines, all JSON, with nothing a visitor sent
  kept    5  traces and metrics reached the agent under the name gpool-web
  kept    6  it stopped 1.4 s after a SIGTERM with code 143, and answered the request it had begun
  kept    7  its health check fails while /tmp/drain exists, and passes again once it is gone
gpool-api-migrate, a job
  kept    1  it ended with code 0 before gpool-api started
  kept    2  5 lines, all JSON
zigordev contract: 2 apps keep promises 1 to 7, the compose files keep promise 7, and 1 job keeps promises 1 and 2
```

The pipeline runs the same script on every pull request, in a job named Contract, on an arm64 machine. [The developer setup](https://github.com/zigordev/toolkit/blob/main/packages/dev/README.md) says what the command does to see each promise.

## What is left for later

- **What a failed email changes:** the API logs `email.failed`, and nothing more. Telling the person, such as on `/account`, is left to the product.
- **An alert for a job that failed for good:** pg-boss counts such jobs, and no alert reads that count yet. It would serve every app, so it belongs in platform.

## Known limits

- The web app's duration metric has no route, and the first span of a request is named by its method only. Next.js names the route on a span of its own, one level down.
- The web app loses its last seconds of telemetry at each stop, and exits with code 143, because Next.js ends the process itself on a SIGTERM.
- More than half of the web image is Next.js. Its compiler alone is 87 MB unpacked, and a running app does not use it.
- The API's image holds Next.js too, although the API never runs it: `@zigordev/auth` names it for its part in the web app.
