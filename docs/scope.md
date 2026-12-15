# Scope and build order

What comes over from the REFERENCE app, what's new, what changes on the way, and the order to build it in. The features were described in full in the REFERENCE docs (`product.md` and `roadmap.md`, in the repo's history before 0.1.0-alpha.1); this page only says where each one lands.

**The first release, 0.1, has everything the REFERENCE app does, plus new work** (decided October 15, 2026): the platform (SQLite or Postgres, household AI keys, API keys, SSO, export, translations, units both ways, belonging to more than one household, guided tours), the pool of meals (M16), fridge, freezer or cupboard and usual buys (M17), working offline (M17), reminders and the install button (M12), smarter deals and saying why (M15), and webhooks and an MCP server.

Nothing carries over from the REFERENCE app's data, names or schema. Merran starts with a fresh database; migrations matter from 0.1 on.

## Where each feature lands

Everything here is in 0.1 unless it says **Later**.

- **Core:** needs nothing beyond Merran itself, on SQLite or Postgres.
- **AI:** needs an AI key, at the server or the household.
- **Module:** a [module](platform.md#modules-everything-optional), with its own setup.
- **Later:** after 0.1.

### Recipes

| Feature | REFERENCE | Lands in | Changes |
|---|---|---|---|
| Recipes: photos, servings, times, sections, notes, source, rating | M1 | Core | |
| Scaling, fractions | M1 | Core | |
| Units | As written or grams | Core | **As written, US or metric, both ways,** with ml and °C (planned for M17) |
| Versions and restore | M1 | Core | |
| Tags: rename, merge, delete | Built | Core | |
| Possible duplicate recipes | New | Core | No AI: the same link under any address, or the same name by its words |
| Search, filters and sorting in the address, cards or a list, endless scroll | Built | Core | Search and filters move to the server, so big libraries stay quick and the API can use them |
| Diet labels from ingredients, with corrections | Built | Core | Ingredient words per language |
| Goes with (pairings) | Built | Core | |
| "I made this", New badge | M14 | Core | |
| How did it go? (stars and notes) | M7 | Core | Turning a note into an edit is AI |
| Select and bulk actions, Recently deleted | M14 | Core | |
| Cook view: get ready, step ingredients, timers, text size, keeping your place, wake lock | M1 | Core | |
| Hands-free with the device's voice | M7, M10 | Core | Commands per language |
| Server voice (Kokoro or OpenAI) | M10 | Module | Kokoro behind a compose profile, not on by default |
| Swap an ingredient | M7 | AI | Also offered for a disliked food that can't just be left out: "zucchini instead of the mushrooms" |
| Tidy up, auto tidy, library runs, Review queue | M1 | AI | Tidy up also marks each ingredient as the main thing, safe to leave out, or swappable, so leaving out a dislike no longer leans on the recipe's name |
| AI photos | Built | Module | A few photo styles to choose from per household; the REFERENCE dark plate on white marble is the default |
| Nutrition from the site | M1 | Core | |
| Nutrition: USDA calculation, AI estimate, plan totals | M5 | Module | |
| Recipe costs and weekly budget | M13 | Module (stores) | Any currency |
| Recipe translations, step photos, meaning-based search | Later, maybe | **Later** | |

Tidy up fills in missing servings from a serving count stated in the recipe or, when one isn't stated, estimates them from the ingredient quantities and the kind of dish. A yield such as two loaves is only a clue. If there's too little information to make a reasonable estimate, servings stay empty. Existing servings are kept, and a suggestion waits in Review.

Bulk recipe actions, December 15, 2026: household admins can translate confidently identified foreign-language recipes or optimize new and edited recipes while preserving their language. The background run uses existing proposals, with one-at-a-time review and edits by default. Automatic application is an explicit choice and stores a version per recipe. Both modes show progress and identify failed recipes.

Possible duplicates, decided November 9, 2026: two recipes may be the same one when their links are the same page under any address (scheme, `www.`, a trailing slash, print and AMP versions and tracking parameters set aside), or their names have the same words, ignoring order, case, accents, plurals and filler like "easy" and "recipe". A name inside another counts only when they share at least 3 foods, at least 70% of the smaller recipe's. It needs no AI, so it works on every server; it shows on a recipe added in the last 7 days, on Recipes → Possible duplicates, and in Tidy up's Review, and "Not the same" is kept for the household. Merging two recipes is left out: moving plans, notes, ratings and versions across is a design of its own, and Delete covers the common case. It ports the idea in bula87's fork, which only checked slug prefixes and exact links during an AI tidy-up.

### Adding recipes

| Feature | REFERENCE | Lands in | Changes |
|---|---|---|---|
| Link import from recipe data (JSON-LD) | M1 | Core | Honest user agent; sites that block servers are left to the extension |
| Typed in | M1 | Core | |
| Several links at once | M14 | Core | Runs on the job runner |
| Text, photos, pages without recipe data | M1 | AI | Works with any model that can read images |
| Video links | M1 | Module | |
| Imports in your language | New | **Later** (moved December 5, 2026) | **A setting** in Settings, Profile: AI imports are written in the person's language, translated, with the original language in the notes. Until then a recipe keeps the language it was written in |
| Mealie import | M1 | Core | **Also from a Mealie backup file,** so the server needn't reach Mealie |
| Paprika and schema.org imports | New | Core | |
| Tandoor import | New | **Later** | |
| Merran export and import | New | Core | |
| Share to Merran: Android share sheet and the iPhone Shortcut | M13 | Core | The Shortcut uses a key that can only share |
| Starter collections | M8 | Module (recipe sites) | **A rule per collection, not a list of links:** data files per language, open to contributions, each with a few hand-picked classics (checked weekly) and filled from the recipe sites' newest posts that fit; fitted to the household's tastes; Find more with AI |
| Follow recipe sites | M8 | Module (recipe sites) | Honest user agent, `robots.txt` respected; one shelf for the server, so a site is read once for every household |
| Discover with AI, finding recipes online in chat | M7, M8 | AI | Needs a model with web search |
| Browser extension: page import, right-click, list side panel | M6 | Module | WXT; Chrome, Edge and Firefox; connects through `/extension/connect`, which makes it a key with just what it needs; store listings with 0.1 |

### Planning

| Feature | REFERENCE | Lands in | Changes |
|---|---|---|---|
| Week view, meals chosen per household, first day of the week | M3 | Core | |
| What's next (time of day) | Built | Core | |
| Fill the week, re-roll, Something else | M3 | Core | |
| Tastes and rules | M7 | Core | The rules apply without AI; the assistant offering to remember one is AI |
| **Leave it out: dislikes crossed off rather than ruled out** | New | Core | Each avoided food is an allergy, never, or leave it out, with who it's for. A dislike to leave out is crossed off the recipe and in the cook view, not bought, and not used from the pantry, unless it's in the recipe's name or the household says the recipe needs it. Nuts, dairy, gluten, eggs and meat can't be left out. Rules only; AI tidy up and swaps make it smarter later |
| Theme nights | M13 | Core | |
| Weekly autoplan | M8 | Core | |
| Select meals, Repeat last week, Clear the rest | M14 | Core | |
| **A pool of meals for the week** | Planned (M16) | Core | New |
| **Saying why for each suggestion** | Planned (M15) | Core | New. One reason builder for Fill the week, the autoplan, Today, the assistant and sale suggestions: on hand, needs using, a usual buy, not had lately, tastes, the night's theme, and sales when the stores module is on |
| Leaning on sales | M11 | Module (stores) | |
| **Deals worth having** (a sale judged against price history) | Planned (M15) | Module (stores) | New |
| AI-ranked suggestions | Later | **Later** | |

### Shopping and the pantry

| Feature | REFERENCE | Lands in | Changes |
|---|---|---|---|
| List from the plan: combining, converting, pantry subtracted, always on hand left off | M3, M4 | Core | |
| Every-week items, typed items, aisles remembered, check off, put away | M3 | Core | Aisles per country |
| Lists by store | M9 | Core | Stores from the household's country |
| Shopping together: live list, who's on it | M13 | Core | |
| Select on the list and pantry | M14 | Core | |
| Pantry: amounts, use soon, leftovers from skipped meals, cooking uses it up | M4 | Core | |
| **Fridge, freezer or cupboard** | Planned (M17) | Core | New |
| **Ran out of anything?** After cooking, a run through the recipe's ingredients to check off what's used up | New | Core | New. Its own step when cooking is done, before "How did it go?"; each checked food comes out of the pantry (and can go on the list), so the pantry stays right when cooking used more than the recipe said ([pantry.md](pantry.md)) |
| **Usual buys** ("Milk? You last got some Oct 9") | Planned (M17) | Core | New. Learned from what's put away (a `purchases` record), offered when the list is made |
| Receipts into the pantry | M13 | AI | |
| Kroger: products, cart, prices, sales | M6, M11 | Module (stores) | A store adapter; banner names (Fry's, Ralphs...) come from Kroger, not the code |
| Costco and other link-only stores | M6 | Module (stores) | Any store with a search address, per country |
| **Buying by the package** (what's left of a 2 lb pack goes in the pantry and into suggestions) | Planned (M15) | Module (stores) | New |
| Walmart cart through the extension | M6 | Module (stores) | **Experimental, off by default,** still stopping at Walmart's bot check |
| Barcode scanning | Later, maybe | **Later** | |

### Everywhere

| Feature | REFERENCE | Lands in | Changes |
|---|---|---|---|
| Today | Built | Core | |
| Phone, tablet and desktop layouts, stacked full-width cards | Built | Core | |
| Three palettes, light and dark, per person | M0 | Core | |
| Settings in tabs, a list on phones | Built | Core | Server, household and person levels made clear |
| **Belonging to more than one household, with a switcher** | New | Core | See [platform.md](platform.md#more-than-one-household) |
| The assistant: chat with tools, proposals, page context, saved chats | M2, M7 | AI | Any provider with tools |
| **The install button** | Planned (M12) | Core | New |
| **Notifications and prep reminders** (thawing, marinating, time to start cooking) | Planned (M12) | **Later** (moved December 5, 2026), as a module | New. Prep found by rules, and by the small AI model when there is one |
| **Working offline** (recipes opened, this week's plan, the list) | Planned (M17) | **Later** (moved December 5, 2026) | New |
| **Webhooks** | Later, maybe | Core | New. See [platform.md](platform.md#webhooks) |
| **MCP server** | Dropped in REFERENCE | Core | New, now that API keys exist. See [platform.md](platform.md#mcp-server) |
| Update badge | Built | Core | From GitHub releases |
| **Guided tours, ⓘ explanations, a glossary and a Help menu** | New | Core | driver.js. See [platform.md](platform.md#help-and-guided-tours) |

## Not coming over

| REFERENCE | Instead |
|---|---|
| Building the image from the repo on every start | Prebuilt, signed images ([operations.md](operations.md#images)) |
| Fetching sites dressed as Chrome to get past bot blocks | An honest user agent, and the extension for sites that block servers |
| Every household on the server's AI keys | Server and household keys, with a policy ([platform.md](platform.md#whose-key-pays)) |
| Tokens with their owner's full rights | API keys with permissions, a household and an expiry ([platform.md](platform.md#api-keys)) |
| Drafts and sign-in states kept in memory | In the database, with an expiry |
| Postgres only, with the schema in Drizzle | SQLite or Postgres, with the schema in MikroORM entities ([stack.md](stack.md#sqlite-or-postgres)) |
| Hand-written sign-in, schedules and AI provider code | Better Auth, a proper job runner, AI SDK ([stack.md](stack.md)) |
| Prices in dollars, US units and aisles, "Fry's" in the code | Currency, units, aisles and stores by country |
| The `mise` and Nourvio names | Merran everywhere |

## Build order

Each phase ends with something that runs and can be tried, on `edge` images. 0.1 is released when all of them are done, with a beta first once the features are in ([Phase 7](#phase-7-beta-then-01), decided December 5, 2026).

### Phase 0: Foundation

- The repo: pnpm workspace (`apps/server`, `apps/web`, `apps/extension`, `apps/docs`, `apps/telemetry`, `packages/shared`), with REFERENCE kept aside, read-only, until Merran had everything it did
- CI with every check in [open-source.md](open-source.md#keeping-the-code-healthy), Renovate, release notes drafted by Release Drafter, and `edge` images published to GHCR
- The settings schema and the module registry, with `GET /api/capabilities`
- Hono with OpenAPI routes, the generated client, `/api/docs`
- MikroORM entities with migrations generated for SQLite and Postgres, every test on both, and `merran db copy`; the job runner; the storage interface; the one fetch helper; the internal event stream
- pino logs, request ids, health checks, the Problems page, Sentry when a DSN is set
- i18next from the first string; locale, units and currency plumbing
- The web shell: TanStack Router and Query, shadcn on Base UI, the three palettes, `/styleguide`, the phone and desktop layouts
- The tour framework: driver.js styled to the palettes, tours registered per page and per role, steps skipped for modules that are off, what each person has seen saved, the ⓘ explanations and the Help menu. Each later phase adds the tours for its own pages.
- The docs site skeleton, and the compose file

**Done when:** a fresh `docker run` of the `edge` image, with nothing set, shows the setup page on SQLite; the same image does on Postgres; and CI is green with every check running on both.

### Phase 1: Accounts, households and keys

- Better Auth: setup code, sign-in, households with roles, invites, open sign-up and its limits, devices
- Belonging to more than one household, with the switcher
- Passkeys, two-step sign-in and OIDC behind their switches; SMTP for invites and resets; the reset command
- API keys with permissions and a household, and the connect flow the extension and Shortcut will use
- The scoped data layer and the generated isolation test
- The audit log; encrypted secrets with a rotatable master key

**Done when:** two households on one server can't see each other's anything (proved by the generated tests), one person moves between both with the switcher, and a read-only API key works from the API reference page.

### Phase 2: Recipes

- Recipes, ingredients, steps, sections, the parser, scaling, units both ways
- Link import from recipe data, typed in, several links at once
- Photos, versions, tags, diet labels, pairings, New, Recently deleted, select
- Server-side search and filters
- The recipe page and the cook view, timers, and hands-free with the device's voice
- Merran export and import; Mealie (API and backup file) and Paprika imports
- Share to Merran (Android and the Shortcut)

**Done when:** a Mealie library comes in with photos, a recipe is cooked start to finish on a tablet, and a household export imports cleanly into another server.

October 19, 2026: cook view groups servings, hands-free, timer and text-size controls in the header, below Exit and the recipe title on phones and alongside them on desktop. On phones, servings sit on the left and the other controls sit on the right; on desktop, a small gap separates servings from the actions. Save to plan appears below the controls on phones when servings change. The secondary Get ready/step and Screen stays on line is omitted; the content and step navigation already show progress. Ingredient amounts change in place without restarting steps or timers. For a planned meal, Save to plan updates its servings and linked shopping amounts; Done cooking saves an unsaved serving change with the cooked status. Exit saves an unsaved planned change before leaving. An unplanned recipe's change applies only to that cook session and does not rewrite the recipe.

October 19, 2026: a cook can put any instruction step on hold from the bottom bar beside Next and continue to the next one. On phones, the bar uses two even columns: Back and Ingredients above Hold this step and Next; on larger screens the buttons share one row. Held steps remain listed above the recipe and marked in the step navigation; the cook can return to one and clear its hold from the same bottom bar. Holds are saved with this browser's cooking progress for the same 12 hours, and Start over clears them. Finishing with any holds remaining asks the cook to return to one or finish anyway. A hold is a reminder, separate from timers, and does not change the recipe or plan.

### Phase 3: Plan, list and pantry

- The week, the pool of meals, what's next, Fill the week with a reason for each pick, theme nights, tastes and rules (dislikes left out rather than ruled out), the autoplan
- The list from the plan, every-week and always-on-hand items, usual buys, aisles, lists by store, live updates
- The pantry with fridge, freezer and cupboard, use soon, leftovers, put away, cooking uses it up
- Today, and the install button

**Done when:** a week plans itself on schedule and says why for each meal, its list leaves off what's in the pantry and offers the usual milk, and two phones shop the same list live. From here the maintainer's household uses Merran day to day.

### Phase 4: AI

- Providers through AI SDK: Anthropic, OpenAI, OpenAI-compatible, Google; the model catalog
- Server and household keys, the server admin's policy, monthly limits, usage by key source
- AI import (text, photos, pages), tidy up and the Review queue, swaps, cooking notes into edits
- Smarter leave it out: tidy up marks which ingredients a recipe can't do without, and swaps offer a stand-in for a dislike
- The assistant with its tools and proposals, web search, Discover
- Receipts

**Done when:** a second household on the server, with no access to the server's keys, adds its own key and uses the assistant, and the server admin's spend page shows only their own household on the server's keys. Import works with Claude, OpenAI and a local Ollama model.

### Phase 5: Modules

In this order:
1. Video import
2. Nutrition (USDA and AI)
3. Recipe sites and starter collections
4. AI photos and the server voice (Kokoro, OpenAI)
5. The browser extension (WXT)
6. Stores: the adapter, Kroger, link-only stores, prices and sales, deals worth having, buying by the package, costs and budget
7. Foods: one vocabulary of foods for recipes, the list, the pantry, nutrition and the stores ([foods.md](foods.md))
8. The Walmart cart (experimental), which searches by the foods' names

**Done when:** every REFERENCE feature works in Merran. The REFERENCE done-whens for M5, M6, M8, M10 and M11 pass, with the Walmart cart turned on.

### Phase 6: Around the house

- Notifications and prep reminders (M12)
- Working offline: recipes opened, this week's plan and the list, with check-offs catching up later (M17)
- Webhooks
- The MCP server

**Done when:** at 8 a.m. a phone says to take the chicken out for tonight, the list works in a store with no signal and catches up after, Home Assistant hears about a change to the list, and Claude Desktop adds milk to the list.

December 5, 2026: webhooks and the MCP server are built; notifications and prep reminders, and working offline, moved to after 0.1 with the beta gate ([Phase 7](#the-beta-gate)).

### Phase 7: Beta, then 0.1

**Decided December 5, 2026.** The last phase has two steps: a beta once 0.1's features are in, and then 0.1.0. Until now the alphas were to run straight to 0.1.0. After ten alphas in six weeks, with people running them on real households, the line between "still adding features" and "only fixing them" is worth drawing before the release itself, and the beta is that line.

Already done from this phase: the telemetry question after setup, and the telemetry receiver with its totals page ([telemetry.md](telemetry.md)); the docs site, with install, configuration, use, AI and API guides; and `SECURITY.md` and the other project files.

#### The beta gate

`0.1.0-beta.1` is cut when all of these are true:

- **0.1's features are in.** Every 0.1 row in [features.md](features.md) is Built, or moved to Later. Each of these is a project of its own and none had started, so they moved to after 0.1:
  - Working offline, and notifications and prep reminders (the rest of [Phase 6](#phase-6-around-the-house))
  - Imports in your language
  - `merran db copy` (a server that wants Postgres can start on it), the Problems page and the audit log

  Translations count as done for 0.1 with the framework and German. More languages come as people contribute them, in any release, beta included.
- **An update can be undone.** Before it applies any migration, Merran backs the database up into `data/backups`, with SQLite's online backup or `pg_dump`, as [operations.md](operations.md#releases-and-updates) describes. Today migrations run straight away, and backups are left to the server admin.
- **Restoring is proven.** CI restores a backup into a fresh install on every release ([operations.md](operations.md#backups-and-restore)).
- **Upgrades are tested.** The published alpha.1 image, with a sample household, updates in place to the beta's image on SQLite and on Postgres, and everything is still there afterward. Every migration since alpha.1 has only been added to, never edited, so this should already hold; the test makes it a promise.
- **The status pages say where things stand:** [features.md](features.md) reconciled for the beta, the site's roadmap and release verification pages, and the status line in [README.md](README.md).

#### What the beta promises

- **Upgrades in place,** from any alpha to the beta, from each beta to the next, and to 0.1.0. A released migration is never edited or squashed.
- **No new features until 0.1.0.** Fixes, speed, docs, translations, accessibility and polish go in. A `feat:` pull request waits for 0.1.0, unless it finishes something already in 0.1.
- **Breaking API changes only when a fix needs one,** marked with a `!` and called out in the release notes. The API and export format are still promised stable only at 1.0.

#### From beta to 0.1.0

0.1.0 is released when, on top of the beta gate:

- The browser extension is listed in the Chrome Web Store and on Firefox Add-ons.
- The Unraid template and the demo ([operations.md](operations.md#a-public-demo)) are up.
- Merran makes its own nightly backups ([operations.md](operations.md#backups-and-restore)), with what the backup before migrations builds.
- The `@merran` npm scope is claimed, and the app store names are checked (see [README.md](README.md#open-questions)).
- The last beta has run for two weeks with no open bug that loses data, breaks an update or is a security hole.

Then the 0.1 release and the announcement.

**Done when:** someone who's never seen Merran installs it from the docs, moves their Mealie library over, and plans and shops a week, in under an hour.

#### Switching to beta

In the pull request that comes just before `0.1.0-beta.1` is cut:

- `.github/release-drafter.yml`: `prerelease-identifier: beta`, so each draft is the next beta. It's taken out for 0.1.0, as before.
- "Merran is in alpha" becomes "in beta" everywhere it's said: the README's badge and its Run it section, the comments in `compose.yaml` and `.env.example`, `.github/SECURITY.md`, the bug report's version placeholder, and the site's home, install, roadmap and API pages.
- Nothing else changes. The Release workflow takes `0.1.0-beta.1` as it is. The update check puts a beta after every alpha, as semver does, so servers on an alpha are offered it. `next` stays the recommended tag, and `latest` keeps following pre-releases until 0.1.0 ([operations.md](operations.md#images), decided November 2, 2026).

beta.1's highlights say what a beta means for the person running it: 0.1's features are all in, updates keep your data and can be undone, and from here until 0.1.0 releases are fixes.

## After 0.1

- **On the way to 1.0:** fixes and requests from early users, translations open on Weblate, and the API and export format promised stable.
- **Moved from 0.1 on December 5, 2026** ([Phase 7](#the-beta-gate)): working offline, notifications and prep reminders, imports in your language, `merran db copy`, the Problems page and the audit log.
- **Later:** household-owned API keys; OAuth so the ChatGPT and Claude apps can connect to the MCP server; AI-ranked suggestions; the providers' batch APIs for library runs; meaning-based search with `pgvector`; recipe translations; step photos; barcode scanning; a Tandoor importer; OpenTelemetry; a Helm chart; a limited role for kids.

## Roadmap status reconciliation — October 19, 2026

The phase lists above describe intended scope, not a record that every listed task shipped. The public roadmap was compared with release v0.1.0-alpha.4; the evidence is in [site-roadmap-audit.md](site-roadmap-audit.md), and current individual statuses are in [features.md](features.md).

At the October 17 audit baseline, pantry storage locations, home-screen installation, measurement conversion, secret encryption/rotation, scoped API keys and SSE were already implemented. Public docs were published, and PR #8 recorded manual release installation/restore smoke tests. Offline data/sync, prep notifications, passkeys/2FA/OIDC, webhooks, non-English UI, automatic pre-migration backups, audit logging and the database-copy command still needed implementation then. Real-device/provider acceptance work is tracked separately from missing features. SMTP invitations/recovery, guided onboarding, shopping mode/substitutions/progress and meal moves are released in alpha.4; the authentication follow-up below records what alpha.5 adds. The telemetry receiver and public totals are live.

Email follow-up, October 18, 2026 (released in alpha.4): SMTP settings and test messages, address-bound household invitations, durable delivery/retries, resend/cancel and styled HTML/plain-text messages are now built. A separate password-reset change adds anonymous recovery requests, single-use 30-minute links, request limits, password confirmation and session revocation. Account email verification is skipped by operator decision on October 18, 2026 for the self-hosted scope; sending-domain verification required by providers remains separate. This supersedes the SMTP implementation gap in the audit baseline above; provider/inbox acceptance remains separate. See [platform.md](platform.md#accounts-and-households) for the final email design and [features.md](features.md) for current status.

MCP follow-up, October 19, 2026 (alpha.5): the bearer-key endpoint and shared tools create proposals in Review. Household-scoped OAuth connections are also included; optional direct plan/list application remains planned. See [platform.md](platform.md#mcp-server).

Authentication round, October 19, 2026 (alpha.5): passkeys, two-step sign-in, external OIDC, recovery, account linking and OAuth connections are implemented for household-scoped MCP and REST clients. General “Sign in with Merran” and machine-to-machine grants are excluded. See [authentication.md](authentication.md).

## Research candidates — October 17, 2026

Saved menus, prepared-meal/freezer portions, iCalendar subscriptions, minimum-stock reminders, recipe-only share links and print/cookbook views were added to public Exploring after comparing official documentation from similar apps with Merran's source. These are not added to the 0.1 commitments or build order. See [roadmap-research.md](roadmap-research.md) for evidence, suggested first slices and tradeoffs.

Calendar subscriptions received a [scoped plan](calendar-subscriptions.md) on October 19, 2026. It was built outside the 0.1 commitments and released in alpha.6; calendar-client acceptance remains.
