# 0015. A team earns points in the round it reached

- Status: accepted
- Date: 2027-01-01
- Supersedes: none

## Context

[Record 0014](0014-a-bracket-keeps-what-a-person-tapped-and-works-out-the-rest.md) lets everyone fill in the way to the final, and left the points for later. The plan of 2026-12-17 asks for points in each round, more for a team in its exact place, and more again for the champion and the third place. An admin changes them as [record 0011](0011-a-change-to-a-pools-points-counts-for-every-round.md) says for the scores.

A score belongs to one match. A bracket does not: a team that a person has in the semi-finals can get there through another match, and one result decides who plays in the next round. The keeper enters those teams by hand, sometimes corrects them, and may take a match out to enter it again.

## Decision

- The rules of a pool get a section `bracket` beside `matchScores`, and a pool without it does not play that game. Of the ready-made sets only `classic` has it. A season without a knockout stage cannot have it.
- A team earns points in every knockout round in which it plays and the person had it. In the very match where they had it, it earns `exactMatch`, and in another match of that round `rightRound`. The champion, and the winner of the match for third place, earn points on top.
- Those points are lines of the same ledger as the scores, with the team in a column of its own. A line hangs on the match in which the team really plays, so its points count in that round.
- A bracket earns nothing until all brackets of the pool have locked.
- All brackets of a pool are counted again after each result, after each change of the rules, and after each change of the season's matches or teams. For the last one there is a queue of its own, `season-scoring`.
- While the way to the final has a gap, because a match or a sign is missing, the points of the brackets stay as they were.
- The standings give the points of each game beside the sum. Members with the same points are told apart as before, by their picks of the scores.

## Consequences

- An admin can add the bracket, change its points and take it out at any time. What everyone picked stays, so nothing is lost by it. Nobody can fill in a bracket that has locked, so adding it helps only before the first match.
- A team earns its points once the keeper has entered it, before it plays there. So the points of the next round can come in before its first result.
- With `classic` a perfect bracket gives 179 points in a tournament of 24 teams and 248 in one of 48. Perfect scores give 510 and 1,040. The bracket can turn a close pool, and the scores still decide most of them.
- Counting is simple to check: the same picks and the same teams always give the same lines. For a pool of 200 people it took 45 milliseconds.
- The next game with points for a team, such as the tables of the groups, needs no new table.

## Alternatives considered

- **Points for the order of each group.** UEFA's game for the EURO 2020 gave 3 for each right place. The plan has a game of its own for the tables, and the same guess would then count twice.
- **Points only for the exact match.** One surprise in a group moves a team to the other half of the tree. Whoever had it as champion would earn nothing until the final.
- **The points hang on the match in the person's bracket.** That is where the person expects them. A round would then pay for a match in which the team does not play.
- **Counting only the brackets that a result touches.** It saves a few milliseconds. A corrected result, or a team that moves to another match, would need a second way of counting that takes points back.
- **A sum for each bracket, without lines.** It is one row instead of up to 64. Nobody could see which team gave which points, and the points of one round could not be told apart.
- **The bracket in every ready-made set.** Simple and 4-3-2 are for pools that want one plain game. Their admins can still add it with one tick.
