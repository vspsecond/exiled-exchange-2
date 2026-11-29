# exiled-exchange-2 (lite fork)

The PoE 2 UI of **Exile Lens** (`vspsecond/exile-lens`, submodule
`frontends/poe2`), trimmed to price check, settings and chat hotkeys.
Upstream: `kvan7/Exiled-Exchange-2` `master`, merged into `lite`.

The full rules for all three repos are in exile-lens `docs/CONVENTIONS.md`
(`../exile-lens/docs/CONVENTIONS.md`). The ones that matter most here:

- Git identity: only vspsecond, `362398084+vspsecond@users.noreply.github.com`
  (the `.githooks/pre-commit` hook and CI enforce it).
- Work on `feat/`, `fix/` or `chore/<slug>` branches and merge into `lite` by
  PR (squash; the pre-commit hook refuses direct commits on `lite`, merges are
  fine). Never push `master` or anything to `upstream`. Versions and releases
  live in exile-lens: `merge-and-release` skill.
- `core.autocrlf=false`: keep each file's existing line endings, do not add
  a `.gitattributes`.
- Keep the diff to upstream small. Exile Lens behaviour is guarded by
  `Host.isExileLens`; the plain Electron build must keep working.
- Fork-only commits for Exile Lens start with `Exile Lens: `.
- Before pushing: `bash scripts/check.sh` (lint, type check + build, tests).
- After pushing `lite`, CI bumps the submodule in exile-lens; locally use the
  `bump-frontends` skill.
- Upstream merges: daily by `upstream-sync.yml`; conflicts arrive as a PR
  labelled `upstream-sync`, resolve them with the `upstream-sync` skill.
- `TODO(remove-ee2-api)`: the `api.exiledexchange2.dev` price API stays until poe.ninja serves a combined PoE 2 endpoint.
- Prettier style (double quotes, semicolons) in `renderer/src`.
- Requests: anything new or changed → `make-change` skill; changes from the
  original app (new league, fixes, a feature it has) → `update-from-upstream`.
  Map of all repos and files: `../exile-lens/docs/REPO-MAP.md`.
