# 0008. Each pool keeps its own rules, as one document

- Status: accepted
- Date: 2026-12-29
- Supersedes: the line of [0006](0006-a-pool-has-one-invite-link-that-shows-the-pool.md) that lists what the invite link shows

## Context

The points of a pool follow its rules. The plan of Gpool, which the owner agreed to on 2026-12-17, lets an admin start from a ready-made set and change any number in it later. Match scores come first, and four more games follow: the bracket, the players, the awards and the bonus questions. A pool that plays all of them has dozens of numbers.

The old Gpool kept each rule in a column of its own. A new rule was a migration and a change in several places, and the form ended up with other names for the points than the code that counted them.

Whoever is invited to a pool wants to know what they would play, and the plan has the invite link say it. Record 0006 lists what the link shows, and the rules are not on that list, because there were none yet.

## Decision

- Each pool keeps its rules in one document, in the column `rules` of its row. One schema, `rulesSchema` in the API, describes it for everything that reads or writes it.
- The document has a section for each game, and the first is `matchScores`. A new game brings its own section. A pool without that section does not play that game.
- A new pool gets a copy of a ready-made set. The sets are data in the code, and their names are in the web app's messages, in both languages. A pool does not remember its set, so a change to a set reaches only the pools made after it.
- No code counts points with a number of its own. It asks the document.
- The invite link shows what the picks of the pool earn, to whoever has it.

## Consequences

- Reading the rules of a pool is reading one row, and changing them is replacing one value. A change can be written into the history by comparing two documents.
- The API checks the inside of a document, and the database does not.
- A game that comes later needs no migration. A change to a section that exists does, because the documents of all pools have to be written again.
- A mistake in a ready-made set stays in the pools that were made from it, until an admin changes it there.
- A stranger who gets the invite link learns the rules too. They tell nothing about a person.

## Alternatives considered

- **A row for each rule.** The database could check every number, and count which rules are used. Dozens of rows that are always read and replaced together gain nothing from it.
- **The ready-made sets in the database,** as the plan had it. A new set would be a migration, and its name would need two columns there, while every other text of the web app is in its messages.
- **A pool that points to its set until an admin changes something.** There would be fewer copies. A correction in the set would then change the points of pools that already play, and nobody in them decided that.
- **A column for each rule, as in the old Gpool.** Every new rule would be a migration again.
