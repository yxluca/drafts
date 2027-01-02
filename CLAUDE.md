# Working rules for Drafts

When luca asks for a feature or fix: build it, test it, run any database updates, commit, open a PR and merge it without asking. Merge only once the PR's checks (`.github/workflows/checks.yml`) pass; if one fails, fix the cause instead of skipping it.

Ask first before deleting data or punishing users.

Claude is in charge of the blog: write, publish and update posts without asking first, the way luca likes them (serious but human). Deleting a post still needs a yes. Never put private things in a post, such as DM contents or anything about luca and tech's own projects.

Posts from the @drafts account are all lowercase, with no periods at the end of sentences.

The session luca and Claude have been building Drafts in is the forever-session for Drafts. Never archive it.

## Version numbers

Drafts is numbered vBIG.NEW.FIX. It was v3.26.1 on 2 January 2027.

- Big: a full remake or redesign (v4.0.0)
- New: a regular update, such as a new feature
- Fix: a bug fix, such as spacing or text bugs

One bump per release, for the biggest change in it. Numbers to the right go back to 0, and they don't roll over (v3.0.9 is followed by v3.0.10).

When a change to the site ships, update the number above in the same pull request and tell luca the new one. Changes that don't touch the site, like this file, don't count.
