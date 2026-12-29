# 0005. Only its members reach a pool, at an address that does not name it

- Status: accepted
- Date: 2026-12-29
- Supersedes: none

## Context

A pool belongs to a family, a group of friends or an office. Its name, its members and their picks are nobody else's business. At the same time people share addresses all day: in a chat, in a notification, on a screen that a colleague sees.

A person can be in several pools, so a page has to know which one it shows. The plan of Gpool, which the owner agreed to on 2026-12-17, puts the pool in the address, as `/p/<pool>/matches`, and gives each pool a short id for it.

## Decision

- Each pool gets an id of eight characters when it is made, such as `k7qp4dxm`. It is random and never changes, and it has no vowels, so that it spells no word.
- Every page of a pool starts with `/p/` and that id. The address says which pool a page shows, and nothing else does: no session and no setting keeps a current pool.
- The API reaches a pool by its `uuid`, under `/api/v1/pools/{poolId}`. Every route below that first asks whether the person is a member. Anyone else gets the 404 of a pool that is not there, so an answer never tells whether a pool exists.
- The id in the address opens nothing. A person joins with an invitation, which is a code of its own.
- The cookie `gpool.last-pool` keeps the id of the pool a person opened last, so that the start page can lead there. It is a convenience: without it, or with the id of a pool they left, the pool they joined last opens.

## Consequences

- An address can be sent to anyone. A member lands on the right page of the right pool, after signing in if they have to, and nobody else learns a thing.
- Two windows can show two pools at once.
- A new route for a pool goes inside the plugin that carries the check, and a new page starts with `requirePool`. A test asks every route of a pool as a stranger.
- A person who follows a link to a pool they are not in sees that the page does not exist, not that they need an invitation. Whoever invites them sends the invitation, not the page's address.

## Alternatives considered

- **The pool's name in the address, as in `/p/the-office`.** It reads well, and it tells the name to everyone who sees the link. It also breaks when the name changes, and two pools with one name need a number.
- **The pool's `uuid` in the address.** It needs no second id. It is 36 characters long, which breaks over lines in a message.
- **A 403 for a person who is not a member.** It would say that the pool exists.
- **A current pool kept in the session.** The addresses would be shorter. A link would then open whichever pool the reader used last, and two windows could not show two pools.
