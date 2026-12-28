# 0003. The shape of a competition is data

- Status: proposed
- Date: 2026-12-28
- Supersedes: none

## Context

A pool follows one season of a competition. Gpool's plan, which the owner agreed to on 2026-12-17, starts with tournaments only, on a structure that can take leagues later. A tournament has groups and then knockout rounds. A league has one table and 38 matchdays.

Tournaments differ too. The European Championship of 2028 has 24 teams and no match for third place. The World Cup of 2026 had 48 teams, a round of 32 and that match.

Gpool speaks English and Spanish, and the keeper of the match data types or pastes every team by hand.

## Decision

- A competition has seasons. A season has stages in order, and each is a table or a knockout. A stage has its rounds in order, and a table has its groups. A team belongs to one season, and starts in a group of its first stage.
- A ready-made format makes those rows when the keeper adds a season. No column names the format, and no code asks for it: code asks for the stages, the groups and the rounds that are there.
- The formats to begin with have 16, 24, 32 or 48 teams in groups of four, with or without a match for third place.
- A league is a season with one stage: a table with one group that has no name, and a round for each matchday. A test keeps a league of 20 teams and 38 matchdays in these tables, so that the way stays open.
- A round has a kind, such as `semi_finals`, and never a text. The web app has the words for each kind in both languages.
- A competition and a team each have a name in English and one in Spanish. For a country the keeper gives one of them, and the API fills in the other from Node.js's own list and from the names that football uses. Any other name stays the same in both until the keeper changes it.

## Consequences

- A new format is a few lines in `formats.ts` and its words on the page, with no migration.
- The number of teams of a season never changes. A season with the wrong one is deleted and added again.
- Spain in two tournaments is two teams. A squad, a name or a group then belongs to one season, and a correction leaves the others as they were. A page that follows one team through several tournaments would need a link between them, and none is planned.
- A new version of Node.js can write a country in another way. That changes what the API fills in from then on, and nothing that is saved.

## Alternatives considered

- **A column with the name of the format, and the rules of each format in code.** Every page and every query would ask which format it has before it, and a league would touch all of them.
- **One row for each country, shared by every tournament.** A new name or a correction would change old tournaments too, and the keeper would look for each team in a list before adding it.
- **One name for each team, in English, as the old Gpool had.** A page in Spanish would say Germany.
- **The keeper types both names.** Up to 96 names for one tournament, and two chances for a slip in each team.
