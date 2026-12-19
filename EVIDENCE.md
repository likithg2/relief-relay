# Codex evidence pack

Understand and Plan are recorded in AGENTS.md in the first commit. Build is recorded in the subsequent individual commits. Run git log --reverse --oneline to trace them.

Codex (GPT-6) used the shell, patch tools and Git. One model was used throughout. Reasoning effort settings were not recorded. No independent human review or field trial is claimed.

## Test
Five Node tests cover stale writes, retry tokens, release, partial delivery, priority, HTTP origin rejection and a SQLite restart. A separate Edge run verified a 10-unit dispatch, 7 received, 3 outstanding and 0 available.

## Review
The browser test caught a collision between the item field and the form collection method. The initial API tests passed despite this error. Explicit namedItem lookup fixed the problem and the real browser scenario then passed. See the corrective commit.

## Document and Ship
README.md covers use and limits. Use the tagged source ZIP and Node 24. The database is created locally and excluded from Git.

## Automate
GitHub Actions runs the Node suite, syntax check and browser drill on pushes and pull requests.
 
## Patch review

SonarCloud flagged asynchronous event handling and a dynamic origin string. Commit 4e915cf awaits form and button updates and compares the incoming origin with the fixed loopback address and the active server port. All five Node tests passed again.
