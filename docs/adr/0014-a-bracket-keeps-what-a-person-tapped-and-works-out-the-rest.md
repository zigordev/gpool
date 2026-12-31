# 0014. A bracket keeps what a person tapped, and works out the rest

- Status: accepted
- Date: 2026-12-31
- Supersedes: none

## Context

In the game Bracket everyone fills in the way to the final before the first match. They tap the teams of each group in the order they expect, choose the best thirds, and then tap the winner of each match, one round after the other. The owner chose that way on 2026-12-31. [Record 0013](0013-a-knockout-match-says-where-its-teams-come-from.md) gave the matches the places they need for it.

A European Championship with 24 teams takes 37 picks: 18 places in the groups, 4 thirds and 15 winners. A World Cup with 48 teams takes 76. One tap in a group can change the teams of every later match, and the page has to show that at once, also without a network. Later the points are counted for what the person saw, and for nothing else.

Which third team meets which winner of a group is not for the person to say. The organiser prints a table for it: 15 rows for four thirds out of six groups, and 495 for eight out of twelve.

## Decision

- Two tables keep what a person tapped: `group_picks` has the order of one group, with its open places, and whether its third is among the best ones. `winner_picks` has the team that wins one match. Which teams meet in a later match is never kept.
- One package of this repo, `gpool-bracket`, works that out from the picks and the places of the matches. The page and the API both use it.
- The tables of the organisers are data in that package. It finds the right one by the places that the matches ask for, such as `3ADEF`, and never by the name of a format. For places that no table knows, it puts the thirds where they fit, always in the same way.
- A winner that does not reach its match in the person's bracket does not count, and the page shows it as missing. It is kept, and counts again when a change brings the team back.
- Each tap saves one group or one winner by itself, as [record 0010](0010-a-pick-is-open-until-its-match-starts-and-names-its-teams.md) says for a score.
- The whole bracket locks at one moment: when the first match of the season locks, at its kick-off or on the earlier date of the pool. The clock of the database decides.
- A pool has the page once its season says where every knockout team comes from, and all teams of the groups are known. Until then the page says that it is not ready.

## Consequences

- The page and the count cannot disagree about who plays whom, because the same code draws both.
- Two devices do not undo each other's work. A tab that was open since yesterday saves only the group or the match that is tapped in it.
- The order of a group is kept once. A later game about the tables of the groups can start from it.
- The package is compiled before either app can start. The images, `pnpm check` and `pnpm dev` do that by themselves. A test that is run alone needs a `pnpm build` before it.
- A tournament with other places for its thirds needs its table in the package before its pools start. Without it every bracket still works, but a third may stand in another match than the organiser puts it.
- When the keeper removes a team, or moves it to another group, its place opens in every bracket, and so does every match that it does not reach any more.
- The bracket earns no points yet, and nobody sees the bracket of somebody else. Both come next, with a switch in the rules of each pool.

## Alternatives considered

- **The whole bracket as one document.** It is one row and one request. A page left open on a second device would write its old copy over 37 newer picks.
- **A row for each team in each round.** The points would be a simple comparison. A tap in a group would have to rewrite the rows of up to five rounds, and one that is forgotten would count for a team that the person sent home.
- **The same rules written twice,** in the API and in the web app. Neither would need a package, or a step before the start. Both would have to agree on 510 rows, and people would lose points where they do not.
- **The person places the thirds.** Gpool would need no table. It would be one more step, and most people do not know which places are allowed.
- **The scores of all group matches first,** as the Gpool before this one asked. The tables would follow from them. That is 36 or 72 scores before the tournament starts, and those picks stay open until each match.
- **One deadline for each round of the bracket.** Whoever guessed wrong could go on with the real teams. That is another game, and the plan of 2026-12-17 asks for the whole way before the first match.
