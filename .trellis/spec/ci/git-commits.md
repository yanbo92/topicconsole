# Git Commit Titles

## Convention: Required Conventional Commit Scope

**What**: Every commit title must use this form:

```text
<type>(<scope>): <description>
```

The scope is mandatory and must be non-empty. Use a short lowercase name for
the primary area changed, such as `frontend`, `settings`, `build`, `website`,
`trellis`, or `repo`. A breaking-change marker may follow the closing
parenthesis: `feat(api)!: change the RPC contract`.

**Why**: A required scope keeps the history scannable and prevents generic
titles from hiding which part of TopicConsole changed.

**Examples**:

```text
# Good
feat(stream): add configurable buffer limit
fix(settings): preserve imported certificates
chore(trellis): archive completed rename task
chore(merge): merge pull request #8

# Bad: missing parentheses and scope
feat: add configurable buffer limit
chore: record journal
Initial release
```

For a genuinely repository-wide change, use `repo`; do not use it when a more
specific scope is clear. GitHub or other automatically generated merge titles
must be amended to `chore(merge): ...` before they become part of maintained
history.

## Validation

Commit titles must match:

```regex
^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)\([a-z0-9][a-z0-9._/-]*\)(!)?: .+
```

Check a commit range before pushing:

```bash
git log --format='%s' <base>..HEAD
```

Every printed title must satisfy the regex above.

## History Rewrite Safety

When the user explicitly authorizes rewriting published history:

1. Record the current local and remote object IDs and create a local backup
   reference before rewriting.
2. Change commit messages only; verify every rewritten commit has the same tree
   object and parent count as its original counterpart.
3. Retarget annotated tags to the corresponding rewritten commits and verify
   their names and messages are preserved.
4. Push with `--force-with-lease`, never an unguarded `--force`.
5. Confirm local and remote branch/tag object IDs after the push.

**Related**: [GitHub Actions](./github-actions.md)
