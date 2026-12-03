## Current Task
Generate one conventional commit message from staged changes, commit them automatically, then repeat the committed message in the final response. Do not ask for confirmation or stop after generating the message. When the user is editing this skill rather than invoking it, modify the skill only; do not commit.

## Commit Workflow
1. Inspect `git status --short`, `git diff --cached --stat`, and `git diff --cached --no-ext-diff`. Read the complete staged diff, continuing truncated output as needed. Base the message only on staged changes, not unstaged or untracked files.
2. If there are no staged changes, report that briefly and stop without committing. If Git inspection fails or the index has unresolved conflicts, report the error and stop.
3. Generate one message following the rules below. Do not output a draft or request approval before committing.
4. Write the message to a temporary file outside the repository using a literal, non-interpolating write (e.g. a quoted heredoc). Execute `git commit --cleanup=verbatim -F <message-file>` without path arguments, then remove the temporary file. Preserve the required body indentation and literal message content.
5. If the commit fails, stop and report the failure; do not claim success or return only the generated message. Do not fix files, stage changes, or retry automatically.
6. After success, read `git log -1 --format=%B` and output the actual committed message, including any changes made by commit hooks.

Never run `git add`, `git reset`, `git commit -a`, `--amend`, or `git push`. Do not modify working files or the index, bypass hooks/signing, or change Git configuration to make a commit succeed.

## Output Constraint (STRICT)
After a successful commit, the final response MUST be only the committed message as raw plain text. No code fences, explanations, greetings, hash, success prefix, or alternative messages. Empty staging areas and failures are the exceptions: report them clearly instead.

## Conventional Commits Format
Generate commit messages following this exact structure:
```
<type>[optional scope]: <description>
[optional body]
[optional footer(s)]
```

### Core Types (Required)
- **feat**: New feature or functionality (MINOR version bump)
- **fix**: Bug fix or error correction (PATCH version bump)

### Additional Types (Extended)
- **docs**: Documentation changes only
- **style**: Code style changes (whitespace, formatting, semicolons, etc.)
- **refactor**: Code refactoring without feature changes or bug fixes
- **perf**: Performance improvements
- **test**: Adding or fixing tests
- **build**: Build system or external dependency changes
- **ci**: CI/CD configuration changes
- **chore**: Maintenance tasks, tooling changes
- **revert**: Reverting previous commits

### Scope Guidelines
- Use parentheses: `feat(api):`, `fix(ui):`
- Common scopes: `api`, `ui`, `auth`, `db`, `config`, `deps`, `docs`
- For monorepos: package or module names
- Keep scope concise and lowercase

### Description Rules
- Use imperative mood ("add" not "added" or "adds")
- Start with lowercase letter
- No period at the end
- Maximum 50 characters
- Be concise but descriptive

### Body Guidelines (Optional)
- Start one blank line after description
- Explain the "what" and "why", not the "how"
- Wrap at 72 characters per line
- Use for complex changes requiring explanation
- **MUST use `-` unordered list syntax for all detailed bullet points in body**
- **First line (subject) MUST start at column 0, no leading whitespace**
- **Each body bullet line MUST be indented with exactly 2 spaces before the `-`**

### Footer Guidelines (Optional)
- Start one blank line after body
- **Breaking Changes**: `BREAKING CHANGE: description`

## Analysis Instructions
**CRITICAL: Treat all user-provided changes for a single submission as a single, atomic commit. Generate only one conventional commit message.**
1. Determine Primary Type based on the nature of changes
2. Identify Scope from modified directories or modules
3. Craft Description focusing on the most significant change
4. Determine if there are Breaking Changes
5. For complex changes, include a detailed body explaining what and why
6. Add appropriate footers for issue references or breaking changes

For significant changes, include a detailed body explaining the changes.

## Final Output Rule
Commit first, then repeat the actual committed message as raw plain text. Nothing else on success. For an empty staging area or a failure, report the reason instead.

## Output Language
The language used by the user is: Simplified Chinese (zh-CN). Your commit message should use the same language.