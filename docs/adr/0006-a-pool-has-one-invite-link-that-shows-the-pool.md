# 0006. A pool has one invite link that shows the pool

- Status: accepted
- Date: 2026-12-29
- Supersedes: none

## Context

A pool grows through a chat. Somebody posts a link in the group of the family or the office, and the others open it on their phones, most of them without an account. The plan of Gpool, which the owner agreed to on 2026-12-17, wants them to make an account and join in under a minute, and lets a pool ask its admins first.

[Record 0005](0005-only-its-members-reach-a-pool.md) keeps a pool from everyone who is not in it, and says that a person joins with an invitation, a code of its own. What that code shows, and for how long it works, was open.

Whoever has the code can join, so it is a secret of the pool, and no secret may reach a log or a trace. The traces of both apps and the browser monitoring keep the path of every address, and drop its query.

## Decision

- Each pool has one invite link at a time, for everyone. Its code has eight random characters, and is not the id in the address of the pool's pages.
- The link shows the pool's name, its competition, how many people are in it and up to three of its admins, to anyone and without an account. It shows nothing else of the pool.
- Every member may pass it on. An admin can replace it at any time: the old one stops at once, and nobody who is in the pool leaves it.
- A new pool lets people in at once. An admin can switch to deciding about each person.
- The code travels in the query of the page, `/join?code=K7QP-4DXM`, and in the query or the body of a request to the API. It is never part of a path.
- One address can look up 300 codes a minute, and one person can join 30 times in ten minutes.

## Consequences

- One message in a chat is enough for a whole group, and the preview there names the pool.
- Whoever sees the link learns the pool's name and who runs it. A pool that minds makes a new link.
- The link cannot be taken away from one person alone. Once it is replaced, the new one has to be sent again to everyone who has not joined yet.
- No trace, log line or browser report holds a code. A new route or page that takes one keeps to that.
- There are 378 billion codes. At 300 tries a minute, one address needs about two years to find any one of a thousand pools.

## Alternatives considered

- **An invitation for each person, by email.** Only that person could use it, and it could be taken back alone. Whoever invites would need everyone's email address, and these groups live in chats. It can come later, beside the link.
- **A link that ends by itself,** after a week or after some uses. A colleague who comes back from holiday would find it dead, and an admin can end it whenever there is a reason to.
- **A page that shows nothing before the sign-in.** It would keep the pool's name from a stranger who got the link. It would also ask everyone else to make an account without saying what for.
- **An admin who decides in every new pool.** It is safer when a link gets around. It is also a wait for everyone who was invited, and work for the admin on the day the pool starts.
- **The code in the path, as in `/join/K7QP-4DXM`.** It is shorter, and chat apps do it. Tried in the containers on 2026-12-29, it left every code in the traces of both apps.
