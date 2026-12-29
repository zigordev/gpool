# 0009. A job counts the points of a match again after every result

- Status: accepted
- Date: 2026-12-29
- Supersedes: none

## Context

One result changes the points of everyone who picked that match, in every pool that follows its season. A pool takes 200 people, and a World Cup has 104 matches. The keeper types the results, so now and then one is corrected an hour later, or removed.

Members have to trust the numbers. So the points have to follow a result by themselves, once and only once, also when the API stops halfway. The plan of Gpool, which the owner agreed to on 2026-12-17, has a ledger of points that jobs write, with pg-boss. The handbook lists that tool for background work, and the notifications service runs on it already.

## Decision

- The points live in one table, `ledger_lines`: a member, a match, the line of the rules that the pick reached, and what it gave. The standings are its sums, worked out when somebody opens them. Nothing else keeps a total.
- A result that is saved, changed or removed leaves a job in the queue `match-scoring`, in the same transaction. Both are saved, or neither is.
- A job counts the whole match again, in every pool of the season. It locks the pool, reads the result, the rules and the picks as they are by then, and replaces the lines of that match when they differ. It never adds to what is there. So a job may run twice, late, or beside another one, and the points come out the same. A pool that fails does not hold the others back: the job counts the rest, and is tried again.
- pg-boss runs the jobs inside the API, in the product's own database. The migrate job makes its schema and its queues, and the API does not start without them.
- Nobody writes a line of the ledger by hand, and no route does.

## Consequences

- The points show a few seconds after the result, and not with it. The open pages hear of it and fetch themselves again.
- A correction needs no code of its own: it is the same job once more. A change to the rules of a pool can work the same way.
- A mistake in the counting is mended in the code, and then one job for each match puts every pool right. Nothing sends those jobs at once yet: the keeper would save each result again, unchanged.
- The ledger says which line a pick reached, so a page can explain every point.
- Adding up at each visit is fast enough. Measured on a laptop on 2026-12-29, with 41 pools, 4,200 members and all 104 matches counted: the standings of a pool of 200 took 18 milliseconds, and one match was counted in all 41 pools in 0.2 seconds.
- The API has work of its own now. It holds two more connections to the database, looks for a job every two seconds, and takes up to 20 seconds to finish one when it stops.

## Alternatives considered

- **Counting in the request that saves the result.** The points would be there at once, without a queue. The keeper would wait for every pool of the season, and one pool that fails would undo the result for all of them.
- **No ledger, and every pick counted at each visit.** Nothing stored could be out of date. Each visit would count every pick of everybody, and every new game would make it slower.
- **A total for each member, which a result adds to.** It is the fastest to read. A correction would have to know what the wrong result had given, and a job that runs twice would give the points twice.
- **A snapshot of the places after each round,** as the plan had it, for the arrows that will show who went up. The places before a round are the same sums without that round, so the snapshot would only be one more thing that a corrected result can leave behind.
