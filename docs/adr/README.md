# Decision records

Each significant decision about this repo gets one short record: the context, the decision, its consequences and the alternatives that were not taken. A record is written for a reader who was not there.

The records are numbered from 0001. An accepted record is never edited: a new record supersedes it by naming it, and this index then marks the old one as superseded.

The decisions that shape the whole platform are not here. They are recorded once, [in toolkit](https://github.com/zigordev/toolkit/blob/main/docs/adr/README.md). A record here that follows from one there names it and does not repeat it.

To add one, use the `write-decision-record` skill, or copy [its template](../../.claude/skills/write-decision-record/template.md) to `NNNN-short-title.md` with the next free number, and add a row here in the same pull request.

| #                                                                           | Decision                                                           | Date       | Status                              |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------- | ----------------------------------- |
| [0001](0001-gpool-starts-from-the-product-template.md)                      | Gpool starts from the product template                             | 2026-12-28 | accepted, partly superseded by 0002 |
| [0002](0002-the-templates-examples-go-before-gpools-own-pages-come.md)      | The template's examples go before Gpool's own pages come           | 2026-12-28 | accepted                            |
| [0003](0003-the-shape-of-a-competition-is-data.md)                          | The shape of a competition is data                                 | 2026-12-28 | accepted                            |
| [0004](0004-a-setting-names-the-keeper-of-the-match-data.md)                | A setting names the keeper of the match data                       | 2026-12-28 | accepted                            |
| [0005](0005-only-its-members-reach-a-pool.md)                               | Only its members reach a pool, at an address that does not name it | 2026-12-29 | accepted                            |
| [0006](0006-a-pool-has-one-invite-link-that-shows-the-pool.md)              | A pool has one invite link that shows the pool                     | 2026-12-29 | accepted, partly superseded by 0008 |
| [0007](0007-a-pool-always-has-an-admin-and-passes-on-by-itself.md)          | A pool always has an admin, and passes on by itself                | 2026-12-29 | accepted                            |
| [0008](0008-each-pool-keeps-its-own-rules-as-one-document.md)               | Each pool keeps its own rules, as one document                     | 2026-12-29 | accepted                            |
| [0009](0009-a-job-counts-the-points-of-a-match-again-after-every-result.md) | A job counts the points of a match again after every result        | 2026-12-29 | accepted                            |
| [0010](0010-a-pick-is-open-until-its-match-starts-and-names-its-teams.md)   | A pick is open until its match starts, and names its teams         | 2026-12-30 | accepted, partly superseded by 0012 |
| [0011](0011-a-change-to-a-pools-points-counts-for-every-round.md)           | A change to a pool's points counts for every round                 | 2026-12-30 | accepted                            |
| [0012](0012-an-admin-chooses-when-the-picks-lock.md)                        | An admin chooses when the picks lock                               | 2026-12-31 | accepted                            |
| [0013](0013-a-knockout-match-says-where-its-teams-come-from.md)             | A knockout match says where its teams come from                    | 2026-12-31 | accepted                            |
| [0014](0014-a-bracket-keeps-what-a-person-tapped-and-works-out-the-rest.md) | A bracket keeps what a person tapped, and works out the rest       | 2026-12-31 | accepted                            |
| [0015](0015-a-team-earns-points-in-the-round-it-reached.md)                 | A team earns points in the round it reached                        | 2027-01-01 | accepted                            |
