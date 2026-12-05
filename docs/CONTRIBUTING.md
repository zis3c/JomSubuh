# Contributing

Thanks for helping improve JomSubuh. Keep changes small, tested, and privacy-conscious.

## Setup

Follow [Installation](INSTALLATION.md). Do not commit `.env`, `.dev.vars`, `*.db`, `backend/local_evidence/`, or build output.

## Before opening a pull request

Run the same checks as CI:

```powershell
npm run typecheck
npm test
npm run test:e2e
$env:PYTHONPATH="backend"
backend\.venv\Scripts\pytest.exe backend\tests -q
backend\.venv\Scripts\ruff.exe check --config backend\ruff.toml backend\app backend\tests
```

Add a test when you change verification, authentication, rate limiting, storage, or any parser. Security-sensitive changes need a test that fails when the control is removed.

## Code style

- TypeScript strict mode. Avoid `any`.
- React components stay in `src/features/<feature>/` or `src/components/`.
- Backend code stays under `backend/app/` by concern: `auth`, `verification`, `rate_limit`, `storage`, `jakim`, `mosque_registry`, `streak`.
- No comments that restate the code. Explain the why when it is not obvious.
- No new dependency when the standard library or an existing helper is enough.

## Commit messages

Use conventional commits, for example:

```text
feat: add per-device session list
fix: reject duplicate daily attendance
docs: expand installation guide
security: bound evidence upload reads
```

Keep the subject under 100 characters.

## Pull requests

- Describe the problem and the fix.
- List the tests you ran.
- Include screenshots for UI changes.
- Call out migration, environment, or deployment changes.
- Do not include credentials, tokens, or real user data.

## Security

Do not open a public issue for a vulnerability. Follow [Security Policy](SECURITY.md).
