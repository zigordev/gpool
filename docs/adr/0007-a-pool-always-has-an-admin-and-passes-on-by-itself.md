# 0007. A pool always has an admin, and passes on by itself

- Status: accepted
- Date: 2026-12-29
- Supersedes: none

## Context

Somebody has to let people into a pool, remove them and, later, set its rules. Whoever makes a pool is its first admin. The plan of Gpool, which the owner agreed to on 2026-12-17, gives a pool more admins, lets them remove people, and puts leaving a pool on the account page.

People also go without a thought for the pool: they change jobs, or delete their account. When they were its only admin, the pool would stay without one for the rest of the competition. Nobody outside a pool can help, because no page and no route reaches a pool that a person is not in, as [record 0005](0005-only-its-members-reach-a-pool.md) says.

## Decision

- An admin can make any member an admin, up to ten in one pool. All of them can do the same, so one admin can also remove another, or make them an ordinary member again.
- Everybody can leave a pool at any time, its only admin too. Whoever has been in the pool longest becomes an admin then, also when the only admin deletes their account. The pool's history says what happened, and the question before leaving names that person.
- An admin who wants to stay in the pool without the role can give it up only while there is another admin.
- A pool goes with its last member, and so does its history. Whoever still asks to join it gets an email that says no.
- Every one of these changes checks the rules inside its own transaction, with a lock on the pool. So two admins who remove each other at the same moment never leave it without one.
- The database refuses to delete a person who is still in a pool. An account leaves its pools first and goes afterwards.

## Consequences

- Nobody is kept in a pool, and no pool is ever without an admin.
- When somebody makes or joins a pool in the very moment that their account goes, the deletion fails and they keep the account. They can ask for it again. Without that refusal the pool would stay behind with nobody in it.
- Somebody can become an admin without having asked for it, and gets no email about it. They see it in the pool's history, and in the places that only an admin has. They can name another admin and stop, or leave.
- Whoever made the pool has no right that the other admins do not have. An admin who falls out with the others can remove them all, and the page where an admin is named says what the role can do.
- A stranger with the invite link causes ten emails at most when they ask to join, because each admin gets one.

## Alternatives considered

- **The only admin cannot leave before naming another.** Whoever leaves then chooses who follows. It also holds a person back at the moment they want to go, and it cannot hold for an account that is deleted, which would need the rule above anyway.
- **A pool that waits without an admin until a member takes the role.** Nobody gets a role they did not ask for. Until somebody notices, nobody can let people in, and then the first one to press the button runs the pool.
- **An owner above the admins, whom nobody can remove.** It protects whoever made the pool from an admin they named. It is a third role to explain on every page, and the question of who follows an owner who leaves stays the same. It can come later without a change to what is stored today.
- **As many admins as a pool likes.** Each request to join would then send up to 200 emails.
