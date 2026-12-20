# aerolopa-provider

The seat map function: seats (with their geometry where AeroLOPA still publishes it), cabin configurations and the layout index from AeroLOPA, for the MyPreflight API.

Last reviewed: 2026-11-10

This repo is part of MyPreflight. The knowledge base lives in the product repo, [mypreflight/product](https://github.com/mypreflight/product). It is the primary source of truth for product decisions, standards and architecture. Read it by URL before working here:

- Start: https://raw.githubusercontent.com/mypreflight/product/main/CLAUDE.md
- Standards: https://raw.githubusercontent.com/mypreflight/product/main/technology/backend/standards.md
- Architecture: https://raw.githubusercontent.com/mypreflight/product/main/technology/backend/architecture.md
- Data sources: https://raw.githubusercontent.com/mypreflight/product/main/product/data-sources.md

If this file or the code contradicts the knowledge base, the knowledge base takes precedence. Flag the conflict; don't silently change either side.

## Repo-specific notes

Keep this short. Anything shared between repos belongs in the knowledge base.

- Run locally: `cp .env.dist .env`, then `docker compose up -d --build`. Compose also starts an AeroLOPA mock, so nothing touches the real site.
- Test: `docker compose exec app npm run lint`, then `npm run typecheck`, `npm test` and `npm run test:functional` the same way.
- Layout: one package at the root. `src/lambda.ts` is the Lambda entry: it checks the `Authorization: Bearer` secret and routes `/seatmap` and `/layouts` to `src/seatmap/` and `src/layouts/`, which share the client, errors, types and parsers.
- Versions: title every PR as a [Conventional Commit](https://www.conventionalcommits.org/en/v1.0.0/) (`feat: …`, `fix(scope): …`, `feat!: …`) and never edit `version` in `package.json`. The `version` check sets it on the PR from `main` and the title: `feat` raises the minor version, a `!` before the colon the major version, and every other type (`build`, `chore`, `ci`, `docs`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`) the patch version. Any other title fails the check. It commits to the PR branch, and after each merge to `main` the `update-pull-requests` workflow merges `main` into every open PR, so pull before you push. PRs are squashed under their title.
- Deploy: merging to `main` tags the version, builds `dist.zip` with `./zip.sh` and applies the OpenTofu stack in `infra/` to AWS. The stack exports the Function URL and secret at SSM `/mypreflight/aerolopa-provider/url` and `/secret`.
- The API vendors `openapi.json` and mirrors it in hand-written types. Change the contract here and in the API together.

When your change alters product behaviour, also open a PR to the knowledge base updating the matching file.
