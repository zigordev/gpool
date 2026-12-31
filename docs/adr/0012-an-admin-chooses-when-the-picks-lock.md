# 0012. An admin chooses when the picks lock

- Status: accepted
- Date: 2026-12-31
- Supersedes: [record 0010](0010-a-pick-is-open-until-its-match-starts-and-names-its-teams.md), in part: a match can lock before its kick-off

## Context

Until now each match has taken picks until its own kick-off. Not every pool plays that way. In some offices a whole round has one deadline, so that nobody picks the matches of Sunday with the results of Friday in mind. Some families fill in everything before the tournament starts, as they did on paper. The owner was asked on 2026-12-15, with these three ways, and chose the kick-off for every new pool and the other two as choices for its admins.

An admin can change their mind in the middle of a tournament. Some picks show to everyone by then, and a match that took picks again would let anybody copy them. Other matches are still open, and somebody may plan to pick them tomorrow.

## Decision

- A pool has one of three choices. Each match locks at its own kick-off. Or all matches of a round lock at the first kick-off of that round. Or everything locks at one date and time, which has to lie ahead when an admin saves it. No match ever locks later than its kick-off.
- The picks for a match show to the others from the moment it locks, whatever the choice is.
- A change counts from the next round on. A round keeps the choice from before when one of its matches has started or starts within a minute, or when one has locked and somebody has a pick for it. The table `round_locks` holds what such a round keeps.
- A round in which nobody could pick, because its teams were not known by the date, follows the new choice. So it opens again.
- The history says who changed it, when, from what and to what. Every member can read it.
- The choice has a page of its own, and is not on the page Scoring, where the mockups had it. A change of the points counts for every round, the ones that are over too, and this one only for the rounds to come. With one button for both, no sentence could say what saving does.

## Consequences

- An admin saves without a warning, because nothing locks at once in a round that people are playing, and no pick that shows can change again.
- Shortly before a round starts, a change still counts for it. An admin who chooses the first kick-off at 19:58 closes a round that starts at 20:00, with its matches of the weekend. The pages that are open say so at once, and the history says who did it, but nobody gets a message.
- With one date, the matches of the knockout rounds take no picks, because their teams are not known by then. The page says so beside the choice. The bracket, which comes next, is the game that lets people pick those rounds before the tournament.
- With one date, every round that takes a pick is due at once, also while some matches start before that date. So the badge on Picks counts what is missing in all of them, and the pages name each round.
- The keeper's kick-offs decide more than before. When the first match of a round moves or goes, the whole round locks earlier or later in a pool that locks with it. One that has locked already opens again, as a single match did before, so a wrong kick-off can still be put right. The log has a `match.updated` or a `match.removed` for that.
- Every query about a pick asks the pool too, once for each match. On a laptop on 2026-12-31, in a league with 380 matches and 390,000 picks, the answer for "Your pools" took 4 ms for a person in three pools at kick-off, 7 ms with one date and 10 ms with the first kick-off of a round. It was 3 ms before. For a person in 50 pools it took 62, 82 and 133 ms, and 8 ms before. Should that ever be too slow, the moment can be worked out once for each round.

## Alternatives considered

- **A change counts at once, for every match that is still open.** It is one sentence shorter. Whoever wanted to pick on Sunday would find the match locked on Friday, without having heard of it.
- **A change counts only for a round that starts a day later, or more.** Everybody would have a day to pick what locks earlier now. Many pools are made on the evening of the first match, and their admins could not choose for its round.
- **The choice is fixed once the first match has started.** Nobody could change the game halfway. A pool that finds its choice unfair after the first round would have to live with it until the final.
- **What has locked opens again under the new choice.** An admin could undo a date that came too early. The picks of everyone show by then, so the next ones could be copies.
- **The moment is kept in a row for every match of every pool.** The queries would be shorter. Each kick-off that moves would have to change the rows of all pools, and one that is forgotten would lock a match too late.
