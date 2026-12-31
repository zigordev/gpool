# 0013. A knockout match says where its teams come from

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

In the game Bracket, which is in the plan that the owner agreed to on 2026-12-17, everyone fills in the knockout rounds before the first match. They put the teams of each group in an order, and then pick the winner of each match, round by round. The owner chose that way on 2026-12-31.

Gpool can only offer it when it knows how the knockout matches hang together: which places of the groups meet, and which match the winner of match 37 goes on to. Until now it kept a round, a kick-off and two teams that are empty until they are known.

Every tournament is another one. The European Championship of 2028 lets four of its six third teams go on, and the World Cup of 2026 let eight of twelve. The pages that a keeper copies the matches from say it for each match, as in "Winner Group A – Match 37 – Runner-up Group C". The lists of the Women's World Cup of 2027, copied from the English and from the Spanish Wikipedia on 2026-12-28, both hold all of its 16 knockout matches, with the same numbers and the same places.

## Decision

- A knockout match has a number, and for each side a short sign of where its team comes from: `1A`, `3ADEF`, `W37` for a winner or `L49` for a loser.
- They come from the pasted list of matches or from the form of one match. A list never takes one away that it does not name.
- A sign stays when the team is known. Team and sign are two columns, and one never stands for the other.
- Nothing refuses a match that lacks them. `flawsInTree()` says what is missing in a season, and the page of the season shows it to the keeper.
- No code knows the bracket of a format. It reads the signs that are there, as [record 0003](0003-the-shape-of-a-competition-is-data.md) asks.

## Consequences

- A pool can offer the game Bracket only for a season whose bracket is whole.
- Until its teams are known, a match says "1st in group A – 2nd in group C" on every page, where it said only that they are not known.
- Two matches can have the same number for a while. A list may swap the numbers of two matches, and a rule in the database would refuse the first of the two changes. The page of the season names both matches.
- Which third team meets which winner is decided by a table that the organiser prints in its rules. No list of matches holds it. It comes with the game itself.
- The winner of a match does not move on by itself yet. The keeper pastes the list again, as before.

## Alternatives considered

- **The bracket of each format in code.** The keeper would have nothing to do. But the organiser chooses which places meet, and may choose again for the next edition. Each tournament would need its own code and a release.
- **A link from one match to the next,** as a column that names the later match. A computer follows it more easily. It cannot say `1A`, which has no match before it, so the places of the groups would need a second way of their own.
- **Working it out from the order of the kick-offs.** It needs nothing from the keeper, and is wrong as soon as a tournament does not play its matches in the order of its bracket. In the Women's World Cup of 2027 the first quarter-final takes the winners of the fifth and the sixth match of the round before.
