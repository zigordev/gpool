# 0011. A change to a pool's points counts for every round

- Status: accepted
- Date: 2026-12-30
- Supersedes: none

## Context

The plan of Gpool lets an admin change what the picks of their pool earn at any time. By then some rounds may be over, and the members have points for them. Something has to say which numbers count for those rounds. The owner was asked on 2026-12-15, with the three answers that are named here, and chose this one.

[Record 0008](0008-each-pool-keeps-its-own-rules-as-one-document.md) keeps the rules of a pool as one document, and left open what a change may be. [Record 0009](0009-a-job-counts-the-points-of-a-match-again-after-every-result.md) expected that a job could count new rules the way it counts a new result.

## Decision

- A pool has one set of rules at any moment, and every point in it comes from that set. So a change counts for every round, the ones that are over too.
- An admin saves the whole document at once. One transaction writes the rules, a line in the history, and a job in the queue `pool-scoring`. The job counts the whole pool again, in one transaction too, so no page shows old and new points in one table.
- The history keeps the rules from before and after, who changed them, and when. Every member can read it.
- The API refuses rules that give no points at all. It also refuses a line that gives less than an easier one, because a pick earns only the best line that it reaches, and a better pick would then earn less. A line may give 0, which leaves it out, or as much as an easier one.
- Members with the same points stand in the order of their exact scores, and then of how many of their picks earned any points. With every ready-made set, that is the order from before. It used to count the right winners, which nobody can count in a pool that gives nothing for them.

## Consequences

- Places can move for matches that are long over. The page says so before an admin saves, and the history afterwards. An email that tells each member how their own points moved is in the plan, and comes with the other emails.
- An admin can change the points to their own advantage. Nothing stops them, but everyone in the pool can read who did it.
- A change by mistake is mended by changing the numbers back: the points come out as they were.
- The points follow the rules by a few seconds. Until then a page shows the new rules and the old points.
- Counting everything again is fast enough. On a laptop on 2026-12-30, a pool of 200 people with a result for all 104 matches was counted in 0.7 seconds, and its 20,800 lines were written anew.
- No page has to say which rules counted when a match was played.

## Alternatives considered

- **The points are fixed once the first match has started.** Nobody could change the game halfway. A mistake that shows after the first round would stay until the final, and an admin could not add a bonus question on the way, which the plan wants.
- **A change counts from the next round on.** What was played keeps its points, which many people would call fair. A pool would have several sets of rules at once, every page would have to say which one counted, and a mistake would stay in the rounds that it touched.
- **Counting in the request that saves the rules.** The points would be there at once. The admin would wait for all of it, and longer with each of the four games that follow. The job is there already, for the results.
- **Taking any numbers.** It is one rule less to explain. With 2 for the exact score and 5 for the right winner, whoever hits the exact score would get the least.
