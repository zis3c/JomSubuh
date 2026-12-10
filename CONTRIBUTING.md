# Contributing to JomSubuh

Bug reports, documentation fixes, tests, accessibility improvements, and focused pull requests are welcome.

Read [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for setup, code style, and the full review checklist.

Before opening a pull request, run:

```powershell
npm run lint
npm run typecheck
npm test
npm run test:e2e
$env:PYTHONPATH="backend"
backend\.venv\Scripts\pytest.exe backend\tests -q
backend\.venv\Scripts\ruff.exe check --config backend\ruff.toml backend\app backend\tests
cd video; npx tsc --noEmit
cd ..
```

Be kind and professional in every interaction; the [Code of Conduct](CODE_OF_CONDUCT.md) applies to all project spaces.

Do not commit `.env` files, database files, evidence photos, access tokens, internal planning documents, or production host details. Documentation is written in English and uses the current `jomsubuh.tech` domain. Security reports belong in the private channel described in [SECURITY.md](SECURITY.md), not a public issue.

By contributing, you agree that your changes are licensed under the MIT License in [LICENSE](LICENSE).
