# Operations

Running Merran: logs, error tracking, analytics, what leaves the server, how it's installed and updated, and backups. The rule throughout: **nothing leaves the server unless the person running it turned it on**, and every switch is documented.

## Logs

Setup improvements, October 17, 2026 (released in alpha.4): readiness logs use MERRAN SETUP CODE and a grouped code. The operator can retrieve it with `merran setup-code` even when info logs are suppressed. A mode-0600 file in the data directory holds the active code and is removed after claiming or normal shutdown; restrict data-directory access on hosts where Unix modes do not apply. `merran reset-password <username-or-email>` uses hidden prompts and revokes sessions. `MERRAN_DEV_SETUP=on` uses a new temporary SQLite database/secret each start and is refused in production and Docker. It never resets existing accounts. See [onboarding.md](onboarding.md) for implementation, acceptance and remaining checks.

- **pino:** JSON lines in production (for Loki, Dozzle or `docker logs`), readable colored lines in development.
- `MERRAN_LOG_LEVEL`: `info` by default; `debug` for troubleshooting.
- **Each request gets an id,** in the log lines it causes and the `X-Request-Id` response header, so a person's error message can be matched to the logs.
- **Redacted automatically:** cookies, `Authorization` headers, API keys, AI keys, passwords and tokens. Recipe text, chat messages and pantry contents are never logged at `info`.

## Host-manager installation examples — October 17, 2026

Installation-guide revision, October 18, 2026: separate Docker Compose, TrueNAS, Dockge, Portainer and Docker CLI into platform tabs. The public examples, README, homepage command and copied .env.example use next during alpha, matching root compose.yaml. On user review, next was chosen over a fixed alpha.1 pin because these documentation and setup changes ship together. Recommend latest with the first full release. The Compose quick start downloads main/compose.yaml and writes the release channel to .env. A short downloadable starter environment file makes port, time zone, IDs and public URL visible without requiring optional credentials. Render YAML previews directly from the downloadable files to prevent drift. Optional profiles/full stacks/tunnels stay in a collapsed advanced section. Pulling next and recreating follows published releases; users can still pin a version and change it deliberately before pulling. Setup-code instructions describe the banner and retrieval commands shipping with this revision. Storage paths and the image's entrypoint/ownership behavior are unchanged. Linux permission repair examples affect only a dedicated Merran directory; TrueNAS uses dataset ACL guidance.

Follow-up: the installation page also contains complete Postgres + Kokoro stacks for each manager and a combined inline example. They preserve each minimal example's Merran mount, add a separate Postgres 18 mount at /var/lib/postgresql, explicitly set DATABASE_URL and Kokoro settings, and contain no profiles or external env_file dependency. They are for fresh Postgres installations, not SQLite migration. The full project Compose path documents COMPOSE_PROFILES in .env so later update commands keep selected services enabled; optional tunnel setup and settings-only modules are described there too. Actual fresh database/voice/provider/host-manager acceptance is separate from Compose configuration validation.

The public installation guide includes complete SQLite stacks and downloadable YAML for TrueNAS Docker-based Apps (dedicated /mnt/POOL/... dataset), Dockge (a stack-relative data directory), and Portainer Docker Standalone (absolute endpoint directory). All mount only Merran's data at /data and keep the image's entrypoint/PUID/PGID ownership setup. The NAS examples describe a local dataset, not an SQLite database on an SMB/NFS mount. They are Compose examples, not catalog templates or certification of those host UIs. See site-platform-install-audit.md for source and validation details. Preserve the actual mounted directory and configuration when updating; stop before a consistent SQLite backup or dataset snapshot. Root compose.yaml and its ./data/app layout are unchanged.

## Health

- `GET /api/health`: is the process up (Docker's health check).
- `GET /api/health/ready`: can it reach the database, have migrations run, are jobs being worked. For uptime monitors like Uptime Kuma.
- Both return no personal data and need no sign-in.

## Error tracking

Two different needs, handled separately.

**1. The operator's own error tracking** (off by default)
- Set `MERRAN_SENTRY_DSN` and both the server and the web app report errors there. It works with Sentry, and with the self-hosted, Sentry-compatible **GlitchTip** and **Bugsink**, so errors can stay on the operator's own hardware.
- The browser gets its DSN from the server at start, so the image doesn't need rebuilding.
- **Scrubbed before sending:** cookies, headers, keys, request and response bodies, and anything that looks like a key. People are identified only by a random id, never a name or email.
- Settings: the environment name (`MERRAN_SENTRY_ENVIRONMENT`) and the share of errors sent (`MERRAN_SENTRY_SAMPLE_RATE`), in Settings → Server too. Performance traces come later.
- The SDK is loaded only when there's a DSN, on the server and in the browser, and sends errors only: no breadcrumbs, no tracing.

**2. A built-in Problems page** (always on, nothing sent anywhere)
- The server keeps the last few hundred errors in the database (message, where, when, request id, how often), with no personal data.
- Settings → Server → **Problems** lists them, grouped, so a server admin without Sentry can still see what's going wrong.
- **Copy diagnostics** puts together what a bug report needs: version, install method, modules on, the database (SQLite, or Postgres and its version), the recent problems. Personal data is left out, and it's shown before copying.
- **Report a problem** opens a new GitHub issue with the diagnostics filled in. Nothing is sent unless the person submits that issue themselves.

**Not in 0.1: crash reports sent to the Merran project.** Running a collector, and the privacy promises that come with it, isn't worth it while the Problems page and prefilled issues cover bug reports.

## Metrics

- `MERRAN_METRICS=true` turns on `/metrics` in Prometheus format: requests, response times, jobs (waiting, running, failed), AI calls and spend by provider, imports.
- Protected by a token (`MERRAN_METRICS_TOKEN`) or reachable only from addresses the operator lists.
- **Later:** OpenTelemetry traces, through the standard `OTEL_*` variables.

## Analytics

"Analytics" means three different things here, and they're kept apart.

### 1. Usage on your own server (for the server admin)

Built in, worked out from the database, never sent anywhere. Settings → Server → **Usage**:
- households, people, and who's been active in the past week and month
- recipes, imports, meals planned and cooked
- AI spend by household, task, model and whose key paid
- jobs run and failed

### 2. Telemetry for the Merran project (opt-in)

Knowing roughly how many servers run Merran, on which versions, and which modules people use helps decide what to build and when an old version can stop being supported. It must be something a self-hoster can trust.

- **Off unless the server admin says yes.** The first time the server admin opens Merran after setup, a dialog asks once ("Help improve Merran?"), with Yes and No and where to see exactly what's sent; decided October 17, 2026, instead of a box on the setup screen. Settings → Server → Telemetry can change it any time. If the receiver ever isn't answering, `RECEIVER_LIVE` hides both and nothing is sent ([telemetry.md](telemetry.md#until-its-live)).
- `MERRAN_TELEMETRY=off` turns it off for good and skips the question, for people deploying many copies.
- **See what's sent.** Settings shows the exact JSON of the next report.
- **What's sent, once a day:**
  - a random install id (not derived from anything; **Reset** makes a new one)
  - Merran version, install method (Docker image, source), CPU architecture, the database (SQLite, or Postgres and its major version)
  - which modules are on (yes or no each)
  - which kinds of AI provider have a key anywhere on the server (Anthropic, OpenAI, Google, OpenAI-compatible, none), not models or keys
  - counts in ranges: households (1, 2–5, 6–20, more), people, recipes (under 100, 100–500...)
  - not the server's language or country: Merran has no such settings (decided October 17, 2026; [telemetry.md](telemetry.md#what-a-report-holds))
- **Never sent:** names, usernames, emails, recipes, addresses, keys, IP addresses (the receiver doesn't store them), anything a person typed.
- **Where it goes:** a small receiver the project runs (`telemetry.merran.app`), with its code in this repo (`apps/telemetry`), so anyone can read what's kept. A public page shows the totals (like Home Assistant's analytics page): installs by version, modules in use. It runs on Cloudflare Workers with D1, live since October 18, 2026: [telemetry.md](telemetry.md) has what it keeps and for how long, how it checks reports, its API, where it runs and the page, and [apps/telemetry/README.md](../apps/telemetry/README.md#deploying) the one-time setup.
- **Nothing in the web app tracks clicks or pages.** No PostHog, no Google Analytics inside Merran, not even opt-in. That's the line between "an anonymous daily count" and tracking people in their own kitchen.

### 3. The project's own websites

The docs site and the demo can use privacy-friendly page counts (Plausible, Umami or Cloudflare Web Analytics, no cookies). This never touches anyone's Merran.

## What leaves the server

Every outside call Merran can make, when, and how to stop it. This table also goes in `PRIVACY.md`.

| Where | When | What's sent | Off by |
|---|---|---|---|
| The household's or server's AI provider | AI features | The recipe, page, photo or chat at hand, and the household's tastes and pantry when the task needs them | No AI key |
| Recipe sites and feeds | Importing a link; the suggested and followed sites' feeds every 6 hours, their new posts and photos; starter collections' classics weekly; Discover results | A normal page request, with Merran's user agent, following `robots.txt` in the background | Not importing; Recipe sites module off |
| TikTok, YouTube, Instagram, Facebook | Importing a video | Requests made by yt-dlp | Video import module off |
| Kokoro, at the address the server admin gave | Reading cook steps aloud, when it's the server voice | The words of each step, once | Voice set to each device |
| FlareSolverr, at the address the server admin gave (from alpha.7) | Importing a link a person asked for, after the site turned Merran away | The link; FlareSolverr's browser then opens it | No FlareSolverr address |
| GitHub releases | yt-dlp updating itself, weekly | A download request | `MERRAN_YTDLP_AUTO_UPDATE=false` |
| GitHub releases | The update check, every 6 hours | A request for the latest release | `MERRAN_UPDATE_CHECK=false` |
| USDA | Working out nutrition | Food names | No USDA key |
| Kroger | Prices, product search, sending a cart | Food names, product ids, the linked account's token | No Kroger app |
| Browsers' push services | Sending a notification | An encrypted message only the phone can read | Notifications off |
| Addresses a household chose | Webhooks ([plan](webhooks.md)) | Signed events: ids, names, titles and links, never whole recipes | No webhooks; private addresses refused unless the server admin allows |
| SMTP server | Administrator tests, household invitations and password recovery (released in alpha.4) | Sender, recipient, household name/role for invites, and the expiring invite or reset link | Off until enabled and configured |
| SSO provider | Signing in | The usual OIDC exchange | No SSO |
| Sentry or compatible | Errors | Scrubbed error reports | No DSN |
| `telemetry.merran.app` | Daily | The summary above | Off unless opted in |

`MERRAN_OUTBOUND=minimal` turns off everything Merran does on its own (update checks, yt-dlp updates, feed reads, telemetry) and leaves only what someone asks for at the time (importing a link, an AI call).

## Getting Merran

### Images

Runtime dependency fix, October 18, 2026: shared telemetry imports zod at runtime. The image previously copied only root and server node_modules, omitting the shared package's pnpm dependency links. Production and web installs now select workspace dependencies explicitly with the trailing ... filter, and the runtime copies packages/shared/node_modules. A final-image import check loads the shared entry point and telemetry schema during every CI/release build so this packaging failure blocks publication. This changes no settings or storage layout; recover by installing a corrected image while preserving app files, database and server secret.

- **Prebuilt images on GitHub's registry:** `ghcr.io/merran-app/merran`, for `amd64` and `arm64` (so a Raspberry Pi 4 or 5 works).
- **Tags:** the version itself (`0.1.0-alpha.1`, `1.4.2`), which never moves; `next` (the newest release, pre-releases included); for a release that isn't a pre-release, `1.4`, `1` (from 1.0 on) and `latest`; and `edge` (checked image-affecting changes on main, for testers). The compose file uses `next` while Merran is in alpha.
- **`latest` before the first full release** (decided November 2, 2026): until there's been a release that isn't a pre-release, each pre-release moves `latest` too, so it's the same as `next`. `latest` is the tag Docker tools, host-manager templates and a bare `docker pull` try first, and without it they failed with "manifest unknown". The Release workflow decides from the repo's tags: once a `v` tag without a hyphen exists (`v0.1.0`), pre-releases stop moving it.
- **Signed and described:** each image is signed with cosign and carries an SBOM and build provenance, so anyone can check it came from this repo's CI.
- **One image with everything,** yt-dlp and ffmpeg included (about 100 MB of the image), and Postgres's `pg_dump` so Merran can back up either database itself. Modules that aren't wanted are turned off rather than built out.
- **Running as a normal user:** the container drops to `PUID`/`PGID` as in the REFERENCE app, or runs as any user set in compose.

### Running it

- **The quickest way is one container, on SQLite,** with nothing to fill in:

  ```bash
  docker run -d --name merran -p 3000:3000 -v ./data:/data ghcr.io/merran-app/merran
  ```

- **The compose file** does the same, with room to grow: `merran` alone by default, plus optional services behind profiles: `postgres` (`postgres:18`), `voice` (Kokoro), `flaresolverr` (FlareSolverr, for importing from sites that turn servers away; added October 28, 2026, released in alpha.7) and `tunnel` (cloudflared).
- **For Postgres:** `docker compose --profile postgres up -d`, with `POSTGRES_PASSWORD` set in `.env`. The compose file points `DATABASE_URL` at it. An existing Postgres works too: set `DATABASE_URL` and skip the profile.
- `docker compose --profile voice up -d` adds Kokoro; no editing the file.

### Where people run it

| Where | How | When |
|---|---|---|
| Docker Compose (any Linux box, Dockge, Portainer) | The compose file | 0.1 |
| Unraid | A Community Applications template | 0.1 |
| TrueNAS SCALE | The community app catalog | After 0.1 |
| Proxmox | The community helper scripts | After 0.1 |
| Kubernetes | A Helm chart | When someone asks |
| CasaOS, Umbrel, YunoHost | Their app stores | When someone asks |

**What it needs:** about 512 MB of RAM on SQLite, or 1 GB with Postgres alongside; Kokoro adds 1 to 2 GB, and FlareSolverr starts a browser for each import it's asked for. Two CPU cores are plenty. On SQLite, the data folder must be on a local disk, not a network share (see [platform.md](platform.md#the-database)).

### Reaching it from outside

Docs for each common way in: a Cloudflare Tunnel (in the compose file), Tailscale, Caddy, Traefik and Nginx Proxy Manager. Each covers `MERRAN_PUBLIC_URL`, `MERRAN_TRUSTED_PROXIES`, and why sign-up should stay off on a public address.

## Releases and updates

- **Semantic versions.** `0.x` while the API and export format may still change; `1.0` once they're promised stable.
- **Alphas, then betas** (decided December 5, 2026): alphas while 0.1's features land, then betas once they're in, with only fixes from then until 0.1.0. [scope.md](scope.md#phase-7-beta-then-01) has the gate for each step and what a beta promises.
- **The Release workflow** (`.github/workflows/release.yml`), run by hand on main with a version: every check again, then the images for amd64 and arm64 with the version baked in (`MERRAN_VERSION`), signed with cosign (keyless, so anyone can check they came from this repo's workflow), the browser extension's zips, and last the GitHub release, tagged `v<version>`. It's published only once the images exist, because every Merran's update check sees it at once. Pre-releases (`0.1.0-alpha.1`) are marked so, and don't move `latest` once a full release exists.
- **Release notes, drafted as pull requests merge** (decided October 17, 2026, like Mealie's): Release Drafter (`.github/release-drafter.yml`) keeps a draft of the next release, with each merged pull request under a heading for its kind, taken from the start of its title: `feat:`, `fix:`, `docs:`, `chore:` (or `refactor:`, `perf:`, `test:`, `build:`, `ci:`), `chore(deps):` for dependencies, and a `!` for a breaking change (`feat!: ...`). The Pull request workflow's Title check holds every pull request to those, and the `skip-changelog` label leaves one out. Commit messages stay plain English; only pull request titles have a type. While Merran is in alpha, each draft is the next alpha (`prerelease-identifier: alpha`), during the beta the next beta, and the identifier is taken out for 0.1.0.
- **Making a release:** write the highlights in the draft on GitHub (what's new, with screenshots) just before running Release, since each merge writes the draft afresh. Release takes the draft's notes as they are when it starts, won't publish one that still has its placeholder, and adds how to get the release and a link to everything since the last one. The first release's draft has nothing to compare with, so its notes are written by hand, and Release won't publish it while Release Drafter's warning about that is still in it. Without a draft, GitHub writes the notes from the pull requests.
- **CI** (`.github/workflows/ci.yml`, with the checks in `check.yml`): every push to main and pull request selects checks from its changed files. Application checks run by package; server changes still test SQLite and Postgres. Relevant image changes build amd64 alongside PR checks; main publishes amd64 and arm64 as `edge`, versioned `0.0.0-edge.<commit>`, only after checks pass. Documentation-only changes do not publish another image. See the October 19 decision below.
- **Database changes run at startup.** Before applying any, Merran backs the database up into `data/backups` (`pre-1.5.0-<date>`), so a bad update can always be undone. Not built yet: migrations run straight away, and this backup is part of the [beta gate](scope.md#the-beta-gate).
- **Downgrades aren't supported,** and the release notes say when an update can't be undone without that dump.
- **The update check** (the Update check module) asks GitHub for Merran's releases (not commits, as the REFERENCE app did) every 6 hours, and a minute after Merran starts. A server on a pre-release hears about newer pre-releases too; one on a release only about releases; a build that isn't a release (from source, or `edge`) isn't checked. The server admin sees an Update badge in the sidebar and the account menu, and Settings → Server shows the release notes and the commands for their install method, with **Look now**. `MERRAN_UPDATE_CHECK=false` turns it off; only the request for the releases is sent.
- **Support:** the latest minor version gets fixes. Security fixes go to the latest minor of the current major.

### Selective CI — October 19, 2026

CI always starts, then `.github/scripts/changes.mjs` selects jobs from the complete Git diff. PRs use the merge base; pushes compare the previous and current commit. Renames include both paths and deletions count. An unavailable initial base runs all checks; a failed diff fails CI. Unknown paths, shared-package changes and global configuration changes select all checks conservatively.

| Changed area | Checks |
|---|---|
| Root Markdown, internal `docs/`, GitHub screenshots | Routing tests and final gates; no application builds |
| `apps/docs/` | Site formatting, typecheck, tests, build and link validation |
| `apps/web/` | Web formatting, typecheck, contrast, build, tests and generated-file checks; image |
| `apps/server/` | Server formatting, typecheck, SQLite and Postgres tests; site generation checks and image |
| `apps/extension/` | Extension formatting, typecheck and both browser builds |
| `apps/telemetry/` | Receiver formatting, typecheck and tests |
| `packages/shared/` | All checks and image |
| Dockerfile, `.dockerignore`, `docker/` | Image |

OpenAPI JSON changes also select the web and extension checks. Extension API types select the web consistency check. Web locale changes select the site glossary check. The web stylesheet selects all checks because the root Prettier configuration reads it. Every package job installs its workspace dependencies plus root tools, with a lockfile-keyed pnpm download cache. Jobs using root Prettier also install the web dependencies: its stylesheet imports tw-animate-css and shadcn, even when formatting another package. Site-only checks keep their smaller install because they use a separate Prettier configuration. Server tests keep both databases; only that job starts Postgres.

The public site checks are reusable (`docs-check.yml`), called once by CI and also by Release. The Public site workflow remains a manual build/deploy entry point and only uploads a Pages artifact when deploying main. Release selects every package regardless of the diff; the extension is typechecked there and built once per browser when making its versioned ZIPs. Published release images retain signing, provenance and SBOM generation. PR images keep the final-image import check and skip QEMU because they only build amd64.

**Required checks** (set November 3, 2026): main's **Required checks** ruleset requires **CI passed** and **Title** from GitHub Actions, on a branch that's up to date with main, and no one can bypass it, admins included. `check / Check and test` is retained as the package aggregate, but only **CI passed** also covers the image. The gates run with `always()` and reject failures, cancellations, missing results and unexpected skips. Do not require conditionally started workflows. The **Standard** ruleset keeps the rest: a pull request with one approving review, a straight history, and no force-pushes or deleting main. Org admins can bypass Standard, and so can the Renovate app, but only by merging a pull request, so its updates merge without a review but never without the checks (see [open-source.md](open-source.md#keeping-dependencies-healthy)). GitHub's auto-merge stays off. A pull request's branch is deleted once it merges.

Local validation: `node --test .github/scripts/*.test.mjs` covers routing, real Git merge-base and rename/deletion behavior, and gate failure cases. Run `actionlint` for workflow syntax and reusable-workflow inputs. Runtime execution, cache hits and elapsed-time comparisons still need GitHub-hosted runs.

## Backups and restore

- **Nightly backups by Merran itself,** on either database, so there's no separate backup container: SQLite's online backup (a consistent copy while Merran keeps running) or `pg_dump` for Postgres, into `data/backups`, kept for `MERRAN_BACKUP_KEEP_DAYS` (14 by default). The time is a setting.
- **Nightly clean-up** clears what nothing reads again, in the same daily job as the other clean-up: store prices after 91 days, expired sessions, verifications and OAuth tokens, rate-limit rows after a day, and applied or dismissed suggestions after 30 days (kept while the assistant chat they came from exists). On SQLite it also runs `pragma optimize`. Finished jobs go after 30 days.
- **Files** (photos, the secret key) are in `data/`, next to the compose file. The docs say plainly: back up the whole `data` folder, and keep `data/app/secret` (or `MERRAN_SECRET`) with it, or saved keys must be entered again.
- **Download a backup** (server admin, Settings → Server): the database and files in one archive.
- **Restoring** is documented step by step, and CI restores a dump into a fresh install on every release to prove the steps work.
- **A household export** (see [platform.md](platform.md#export-and-import)) is the way to move one household, not a backup of the server.

## Moving from SQLite to Postgres

Not built yet: moved to after 0.1 on December 5, 2026, with the [beta gate](scope.md#the-beta-gate). Until then, a server that wants Postgres starts on it.

A server that started on SQLite and outgrew it moves with one command, keeping everything:

```bash
docker compose exec merran merran db copy --to postgres://merran:<password>@db:5432/merran
```

- It copies every table, in order, into an empty Postgres at the same schema version, then checks the row counts match.
- Then set `DATABASE_URL` to the Postgres address and restart. The SQLite file is left alone, so going back is just unsetting `DATABASE_URL`.
- It works the other way too (Postgres to SQLite), for anyone shrinking a server.
- CI runs it on every change to the schema, on the sample household, so it can't quietly break.

## Authentication recovery and rollout

Decided October 19, 2026, for alpha.5: authentication methods and OAuth are opt-in. Configure a stable HTTPS public origin before relying on passkeys or remote OAuth. Keep the database and matching server secret in the same backup; `merran rotate-secret` now re-encrypts authenticator secrets, recovery codes, OIDC tokens and OAuth client secrets together with existing encrypted settings.

`merran reset-two-factor username-or-email` removes a lost authenticator and revokes sessions and OAuth connections. It preserves passkeys and does not bypass mandatory administrator assurance on the next sign-in. `merran reset-password` can establish a recovery password for an SSO-only person; restore password sign-in policy if it was disabled. See [authentication.md](authentication.md) and the public authentication guide for recovery and grant lifetime behavior.

Operator report, October 19, 2026: after deploying the merged authentication changes on TrueNAS through Dockge, an external AI client connected through MCP OAuth and produced recipe proposals. Bitwarden passkey registration and sign-in after logout also worked. Exact image and client versions and the database backend were not recorded. See [authentication.md](authentication.md#operator-verification--october-19-2026) for the report's scope. External OIDC, TOTP/recovery, hardware security keys, non-MCP REST OAuth, refresh/revocation and restart/restore remain deployment checks. Automated tests use SQLite and Postgres and exercise the protocol boundaries separately.

## A public demo

- `demo.merran.app`: a household full of sample recipes, a planned week and a list, reset every night.
- Sign-up off; everyone shares a demo account, or gets a throwaway household that's deleted after a day.
- AI on a small model with a strict daily limit, or off with a note saying what it would do.
- Store connections and email off.
