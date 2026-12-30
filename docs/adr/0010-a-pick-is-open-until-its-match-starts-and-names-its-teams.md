# 0010. A pick is open until its match starts, and names its teams

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

A pool is fair when nobody can change a pick after its match has started, and when nobody can copy the pick of somebody else. The plan of Gpool, which the owner agreed to on 2026-12-17, lets each match lock at its own kick-off, and shows a pick to the others only from then on.

Three things get in the way. The clock of a phone may be wrong, by accident or on purpose. A page may be hours old, and the keeper may have moved the kick-off since, or put another team into a knockout match. And whoever picks on a train presses on while there is no network.

## Decision

- A match takes picks from the moment both of its teams are known until its kick-off. The database decides, by its own clock, in the transaction that saves the pick. A page only shows what the API told it.
- One file holds that rule, `open.ts` of the picks. It gives the moment a name of its own, `locksAt`, so that a pool can lock earlier one day without a change to the pages.
- A pick names the two teams that the person saw. When the match has others by now, the API refuses the pick.
- When the keeper swaps the two teams of a match, its picks are swapped with them. When another team comes in, its picks are deleted, and the keeper reads how many before saving. A new kick-off keeps every pick.
- The API tells people their own picks only. Those of the others come with the pages that will show them, for a match that has locked, and for admins under the same rule.
- The page saves each change by itself, and says "Saved" only once the API has answered. What the API refuses, the page takes back, and it says why.

## Consequences

- A pick counts when it reaches the API in time, not when it was pressed. Someone without a network at the kick-off loses the change, and the page tells them.
- The kick-off that the keeper typed decides, and not the whistle. One that is an hour late leaves the match open for an hour too long, so it has to be right before the match. A keeper who moves it later opens the match again, and the log has a `match.updated` for that.
- Nobody has a pick for teams that they did not choose. Whoever picked a match before its team was replaced has to pick it again, and the badge on Picks counts it as missing.
- Many people pick in the last minutes before a match. On a laptop on 2026-12-30, while a keeper kept changing the teams and the kick-offs, 783 picks were saved in 20 seconds, and 574 were refused because their match had other teams or had started. None ended up on the wrong teams or on a match that had started.

## Alternatives considered

- **One lock for a whole round, at its first kick-off.** It is one deadline to remember. It also locks matches that are two or three days away. The plan keeps it as a choice for the admins of a pool, for later.
- **The clock of the page or of the web app's server.** Neither needs a call. The first is in the hands of the person who picks, and the second is one more clock that can differ.
- **A pick that names only the match.** It is shorter. A pick sent just after the keeper changed a team would count for a match that the person never saw.
- **Keeping the old picks when another team comes in,** in case the first one comes back. A change by mistake could be undone. Until then every page and every count would have to leave those picks out, and one that forgets to would show or count a pick that nobody made.
- **A button that saves the round.** It is one request instead of many. Whoever closes the page before pressing it loses everything, and one match that locked in between would refuse the rest or leave it half saved.
