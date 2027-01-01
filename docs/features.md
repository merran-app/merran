# Features

Every Merran feature in one list, for the marketing site and the docs site. Each one has an importance and a status, so the site can lead with what matters and only claim what's built.

Keep this page current: when a feature is built, changed, planned or dropped, update its row here in the same change. [scope.md](scope.md) says where each feature lands and when; this page says what it is in words a visitor would use.

**Importance**

- **Headline:** a reason to pick Merran. Leads the home page.
- **Key:** worth its own section or screenshot on a feature page.
- **Detail:** belongs in a feature list or the docs, not a headline.

**Status** (reconciled October 28, 2026 for v0.1.0-alpha.6; see the earlier [roadmap audit](site-roadmap-audit.md))

- **Built:** works in the rewrite today.
- **Building:** started in the rewrite, not finished.
- **Planned:** coming in 0.1, not started.
- **Later:** after 0.1.
- **Skipped:** deliberately excluded from the current scope.

## Running it

| Feature | Importance | Status | Notes |
|---|---|---|---|
| Self-hosted and open source (AGPL-3.0) | Headline | Built | Your recipes stay on your server |
| One container, nothing to fill in, SQLite by default | Headline | Built | `docker run` and the setup page appears |
| Postgres for bigger servers | Detail | Built | Same image |
| Move a server from SQLite to Postgres (`merran db copy`) | Detail | Later | Moved to after 0.1 on December 5, 2026, with the [beta gate](scope.md#the-beta-gate); a server that wants Postgres can start on it |
| Everything beyond the basics is an optional module | Key | Built | Off until set up; the app says what's missing instead of breaking |
| Health checks for Docker and uptime monitors | Detail | Built | |
| Error tracking to your own Sentry, GlitchTip or Bugsink | Detail | Built | Off unless a DSN is set |
| Opt-in telemetry that shows exactly what it sends | Key | Built | Nothing leaves the server unless the admin turns it on; offered from 0.1.0-alpha.2 |
| The telemetry receiver and public totals page | Detail | Built | Live at `telemetry.merran.app` since October 18, 2026; the page shows totals from the first night's count ([telemetry.md](telemetry.md)) |
| Background jobs that survive restarts, with a jobs page | Detail | Built | The server admin's Jobs card. Since November 15, 2026: a quick lane for emails and webhook deliveries apart from long jobs (`MERRAN_JOBS_LONG`), one import or Discover search of a kind at a time per household, Stop reaching every fetch and AI call, time limits on AI, pages following jobs over the live stream instead of polling, a link import that carries on after a restart, and `GET /households/current/jobs` for household admins. Since November 15, 2026, one-link, video and file-check jobs, and the Imports page for every import; a page for a household's other jobs isn't built yet ([performance.md](performance.md)). Since November 24, 2026 (slice 4), any job can be waited on for 10 seconds and then handed over, and whoever started it can read it: nutrition, photos, **Check prices now**, scanned receipts and removing deleted recipes' photos are jobs, and site photos are fetched when the site is read ([what it built](performance.md#what-slice-4-built)) |
| Problems page for the server admin | Detail | Later | Moved to after 0.1 on December 5, 2026, with the [beta gate](scope.md#the-beta-gate) |
| Update badge when a new release is out | Detail | Built | GitHub's releases every 6 hours (pre-releases for a server on one), a badge for the server admin in the sidebar and account menu, the notes and update commands in Settings, Server |
| Prebuilt, signed images; releases with notes | Detail | Built | A Release workflow run with a version: images for amd64 and arm64, signed with cosign, with an SBOM and provenance; the extension's zips; notes drafted by Release Drafter from each pull request's title (`feat:`, `fix:`...), under a heading for each kind, with highlights written by hand; selective CI in alpha.5 publishes `edge` for image-affecting changes on main and skips application builds for site-only documentation changes; see [operations](operations.md#selective-ci--october-19-2026) |
| Automatic backups before migrations | Detail | Planned | Manual backups and restores are available; startup migration currently calls the migrator directly. Part of the [beta gate](scope.md#the-beta-gate), decided December 5, 2026 |
| Docker shared runtime dependency verification | Key | Built | Final-image imports verify shared code and telemetry dependencies before CI or release images can be published; workspace dependency links are copied into the runtime image |
| Release installation and backup/restore smoke tests | Detail | Built | SQLite and Postgres tests recorded in [site-release-verification.md](site-release-verification.md); automated restore coverage in CI remains planned |
| Platform-specific installation walkthroughs | Key | Built | Docker Compose, TrueNAS, Dockge, Portainer and Docker CLI tabs; alpha release-channel examples, copyable starter environment, persistent storage guidance and optional-service downloads ([operations.md](operations.md#host-manager-installation-examples--october-17-2026)) |
| Public documentation site | Key | Built | https://merran.app is published; PR #8 adds integration/deployment guides and scoped release verification |
| Unraid template and hosted app demo | Key | Planned | Homepage previews are scripted examples, not a hosted application instance |

## Accounts and households

| Feature | Importance | Status | Notes |
|---|---|---|---|
| Several households on one server, kept fully apart | Headline | Built | Proved by tests generated from the schema |
| Settings grouped by topic | Detail | Built | Ten pages by topic. A page with both household and server settings has a switch between This household and Whole server, seen only by the server admin; on a phone, Settings is a list of pages. Replaced the four tabs of alpha.5 ([spec](superpowers/specs/2026-11-09-settings-by-topic-design.md)) |
| Belonging to more than one household, with a switcher | Key | Built | |
| First-run setup with a code from the log | Detail | Built | Grouped readiness banner, retrieval and recovery guidance; new improvements released in alpha.4 ([onboarding.md](onboarding.md)) |
| Clear setup-code retrieval and recovery from interrupted setup | Detail | Built | Available in alpha.4: operator setup-code command; atomic claiming, concurrent-submission guard and retry/sign-in guidance |
| New-password confirmation and visibility controls | Detail | Built | Available in alpha.4: setup, invitation registration and password changes; inline visibility controls, and a compact responsive setup layout |
| Operator password reset without email | Detail | Built | Available in alpha.4: hidden interactive prompts and session revocation |
| Household setup review and resumable first-meal checklist | Key | Built | Available in alpha.4: time zone, week start, planned meals and household-derived milestones beyond the first recipe; numbered step cards, completed checkmarks, progress count and the next unfinished step highlighted; optional module status tiles and grouped household/server resources |
| Repeatable setup testing in an isolated development database | Detail | Built | Available in alpha.4: MERRAN_DEV_SETUP uses fresh temporary SQLite storage each start; refused in production and Docker |
| Invite links, roles, open sign-up (off by default) | Key | Built | |
| Export your own account's data | Detail | Built | |
| Passkeys | Key | Built | Available in alpha.5: opt-in WebAuthn, required user verification, account management and last-method protection. Operator confirmed Bitwarden registration and sign-in after logout on TrueNAS/Dockge ([authentication](authentication.md)). |
| Two-step sign-in | Detail | Built | Available in alpha.5: TOTP enrollment, single-use recovery codes, operator recovery and mandatory administrator policy across sign-in methods |
| Single sign-on (OIDC) | Key | Built | Available in alpha.5: one operator-configured provider, explicit linking, optional account creation and password policy; no automatic email linking |
| Household invitations by email (SMTP) | Detail | Built | Available in alpha.4: optional SMTP settings and test, address-bound seven-day invitations, queued delivery with retries, resend/cancel and provider-acceptance status; styled HTML with plain-text fallback; requires MERRAN_PUBLIC_URL |
| Password reset by email | Detail | Built | Available in alpha.4: optional SMTP recovery with styled, single-use 30-minute links, durable delivery, rate limits, password confirmation and session revocation; operator recovery remains available |
| Account email verification | Detail | Skipped | Decided October 18, 2026: unnecessary for the intended self-hosted deployment; no verification email or verified-email sign-in requirement. Provider sending-domain verification is separate |
| Encrypted saved secrets and secret rotation | Detail | Built | SecretBox storage and the merran rotate-secret command ship in alpha.1 |
| Audit log | Detail | Later | Secret encryption and rotation are not an audit trail. Moved to after 0.1 on December 5, 2026, with the [beta gate](scope.md#the-beta-gate) |
| A limited role for kids | Detail | Later | |

## Recipes

| Feature | Importance | Status | Notes |
|---|---|---|---|
| A recipe library: photos, servings, times, sections, notes, source, rating | Headline | Built | |
| Steps and ingredients edited in a box each, or as text | Detail | Built | Enter starts the next line and Backspace joins; pasting lines adds one for each; sections as heading rows; a menu to move, add a section or delete; steps numbered, ingredients with a dot; Edit as text, remembered on the device for each card; [plan](recipe-editor.md) (November 14, 2026) |
| Scaling | Key | Built | Servings go by whole numbers, to half a serving below one; a recipe without servings by half batches. Every amount in a line scales, such as "plus 2 tbsp" and "(240 ml)", but not the size of each ("1 (14.5 oz) can"). A scaled amount moves to the spoon, cup or weight that measures it: half of ¼ cup is 2 tablespoons. The servings shown go along to the plan and the list, which say how many, and a recipe opened from a planned meal starts at that meal's; a recipe without servings is planned and listed by how many times it's made (January 1, 2027) |
| Units as written, US or metric, both ways | Key | Built | Per device |
| Versions, with restore | Detail | Built | |
| Tags: rename, merge, delete | Detail | Built | |
| Possible duplicate recipes | Detail | Built | No AI: the same link under any address, or the same name by its words; noted on new recipes, listed under Recipes → Possible duplicates, and in Tidy up's Review; "Not the same" is kept for the household |
| Fast search, filters and sorting, even in big libraries | Key | Built | On the server; tags picked from a searchable list (a bottom sheet on a phone), filters on one row; the last results stay on screen, dimmed, while a new search loads, in the library and the recipe pickers. Since November 26, 2026, the meal and pairings pickers show 50 at a time with Show more, with a small photo on each tile; the assistant's `search_recipes` takes an `offset` and its description no longer claims to match tags ([what it built](performance.md#what-slice-6-built)) |
| Diet labels worked out from the ingredients, with corrections | Key | Built | |
| Goes with: pair recipes, like chicken with any of your sauces | Key | Built | |
| "I made this", and a New badge for ones you haven't cooked | Detail | Built | |
| Cooking off the plan uses the pantry too | Detail | Built | See [pantry.md](pantry.md): a recipe made with no meal of it planned is added to today, cooked, with the servings cooked, so it takes from the pantry and can be undone. A meal of it already cooked today counts instead |
| How did it go? Stars and notes after cooking | Key | Built | Available in alpha.8: half stars, from ½ to 5; the left half of a star picks half of it. Mealie's half stars come in as they are, and household exports are version 2 ([export format](export-format.md)) |
| Select and act on many recipes; Recently deleted for 30 days | Detail | Built | Since November 24, 2026, **Empty**, **Delete for good** and the daily purge remove the recipes at once and leave their photos to a background job, so they don't wait on a slow file store |
| Right-click menus on items | Detail | Built | See [platform.md](platform.md#context-menus): recipe cards, meals on the plan, pantry items, things on the list, and Recently deleted. On a phone, a long press opens the same menu (it started selecting until November 25, 2026) |
| Swipe rows on a phone; pull to refresh and swipe back in the installed app | Detail | Built | See [mobile-gestures.md](mobile-gestures.md): swipe a thing on the list to remove it or check it off, and a pantry item to mark it used up or put it on the list, with Undo |
| Nutrition from the recipe's site | Detail | Built | |
| Nutrition worked out from USDA data or by AI, with plan totals | Key | Built | Module: a free USDA key; AI estimates without one. Worked out by itself when a recipe's saved, and for the whole library. The foods Merran knows have their USDA food checked by hand, so they aren't searched for. Available in alpha.4: free-key signup steps and email/spam guidance in Settings. Since November 24, 2026, **Work out nutrition** is a job: it waits up to 10 seconds and then hands over, the recipe says "Working out nutrition…" meanwhile (after a reload too), and whoever pressed it gets a notice when it's done ([what it built](performance.md#what-slice-4-built)) |
| What recipes cost, and a weekly budget, in any currency | Key | Built | Module (stores): each line's share of its product's price at the household's Kroger store (by weight or volume, a baking staple's density, or a can as one can), shown on recipes and cards when three in five lines have a price; the Plan page says what the week comes to against the budget, and Fill the week and the autoplan pick recipes that fit what's left of it more |
| AI photos in a consistent style for recipes without one | Key | Built | Module, off by default; an OpenAI or Google key; four styles per household, one by itself for each new recipe, or the whole library. Since November 24, 2026, **Make a photo** is a job in the same way: it waits up to 10 seconds, then the recipe says "Making a photo…" and whoever pressed it gets a notice ([what it built](performance.md#what-slice-4-built)) |
| Recipe translations, step photos, meaning-based search | Detail | Later | |

## Cooking

| Feature | Importance | Status | Notes |
|---|---|---|---|
| Cook view for the kitchen counter: get ready, ingredients per step, big text | Headline | Built | Available in alpha.6: change servings in cook view without losing your place; a planned meal's new count is saved to the plan. Put a step on hold, keep it visible while cooking ahead, and return before finishing. Available in alpha.7: a step's ingredients are its own section's where a food is listed twice, picked by the amounts it gives, without what it says "except" for, and without a soy sauce for "the sauce" being made; a step pointing to "Note 3" shows that note. |
| Kitchen timers from the steps | Key | Built | |
| Screen stays on, and your place is kept | Detail | Built | |
| Random celebrations when shopping or cooking is finished | Detail | Built | Available in alpha.4: falling showers of confetti, stars or petals after successful list completion/clearing and marking a meal made or cooked; respects reduced motion ([decision](shopping-and-planning-feedback.md#completion-celebrations)) |
| Hands-free: steps read aloud, voice commands | Key | Built | Uses the device's voice. Commands in English and German, since December 5, 2026 |
| A better server voice (Kokoro or OpenAI) | Detail | Built | Module; each step read once and kept; the device's own voice when it can't |
| Swap an ingredient you're out of | Key | Built | AI; for this time or saved to the recipe, with the steps rewritten to match, in cook view too |
| Turn a cooking note into a suggested edit | Detail | Built | AI |

## Adding recipes

| Feature | Importance | Status | Notes |
|---|---|---|---|
| Import from a link | Headline | Built | Honest user agent. Available in alpha.7: a WordPress Recipe Maker card's ingredient groups, notes and summary, which its recipe data leaves out; a summary section before the steps ("Abbreviated recipe") is left out. When the recipe data has no description, the page's own (for search engines or sharing) when it shares a word with the dish's name and isn't just its title; the extension sends it too, and AI imports keep the source's own description and never write one. You have this one knows the same page under another address: http or https, with or without www., its print or AMP version. Since November 15, 2026, every link imports as a job: one that takes more than about 10 s carries on in the background ("Still importing"), from the app, the extension, the share sheet and the assistant, with a notice when it's in and its place on the Imports page |
| Type one in | Detail | Built | |
| Paste many links at once | Key | Built | Runs in the background |
| Every import in one place: what came in, what didn't, Undo | Key | Built | Built November 15, 2026 ([what it built](performance.md#what-slice-3-built)): Recipes → ⋯ → Imports lists links, collections, Mealie, Paprika and Merran imports, and a single link or video that went on in the background, for 90 days; each shows the recipes it brought in to check and delete, what was already here, what didn't come in and why with Try again, Undo to Recently deleted (untick any to keep) and Restore, a hundred at a time. Whoever started an import is told when it's in, with View. On finished imports, **Missing photos** filters the recipes that came in and lets people add photos from the results |
| Import from text, photos, PDFs, or pages with no recipe data | Headline | Built | AI; any model that reads images and PDFs, or the household's model for photos and PDFs |
| Add a photo after an import | Detail | Built | A recipe saved without a photo, and with no AI photo coming, offers Upload your own photo or Continue without a photo. Finished imports' results offer the same step, and Missing photos filters to the recipes that need one ([performance.md](performance.md#the-imports-page)) |
| Move from Mealie: a backup file, an export, or connecting to it | Headline | Built | |
| Import from Paprika | Key | Built | |
| Merran export and import of a whole household | Key | Built | |
| Share to Merran from Android's share sheet or an iPhone Shortcut | Key | Built | Links, pages, photos, screenshots and PDFs; on Android, once installed from Merran's https address |
| Tidy up: AI fixes a recipe, you review each change | Key | Built | Available in alpha.5: paired previous/proposed line comparisons with changed/added/removed counts, description and detail comparisons, and full recipe previews in Review; recipe Review and Tidy up open in mobile drawers while desktop keeps dialogs. AI; also marks which ingredients a recipe can do without, names the food of lines Merran doesn't know for the list, and estimates missing servings from ingredient quantities. Keeps the recipe's language, and sums up in the asker's ([platform.md](platform.md#a-recipes-language-in-suggestions--december-19-2026)). A run's suggestions can be gone through one at a time, with Skip for now, and it names the recipes it couldn't tidy ([platform.md](platform.md#a-runs-suggestions-one-at-a-time--december-19-2026)) |
| Edit a proposal during review | Detail | Built | Correct the proposed ingredients, steps, tags, description or notes before applying the selected sections. |
| Video links (TikTok, YouTube, Instagram, Facebook) | Headline | Built | Module, on by default: yt-dlp and ffmpeg (in the image) and AI; listens to videos without captions on an OpenAI key. Since November 15, 2026, each video is a job that goes on in the background at once (two at a time, one per household), so a restart doesn't lose it and a tunnel's time limit doesn't cut it off, and several links bring their videos in with the rest |
| Follow recipe sites and see their newest recipes | Key | Built | Module, on by default; respects `robots.txt`; on Recipes and Today too. Since November 26, 2026, each site shows its newest 24 with Show more, up to the 120 kept, and the spotlight fills with up to 24 recipes that suit the household ([what it built](performance.md#what-slice-6-built)) |
| Starter collections that fill themselves from recipe sites, fitted to your tastes | Key | Built | Module, on by default; a rule and a few classics per collection, in data files per language; Find more with AI. Since November 26, 2026, a collection shows 24 with Show more, counts every recipe that suits the household, and its import button brings in what's shown, up to 100 ([what it built](performance.md#what-slice-6-built)) |
| Imports in your language: a recipe from another language translated as it comes in | Key | Later | AI; a setting, with the app's translations. Moved to after 0.1 on December 5, 2026, with the [beta gate](scope.md#the-beta-gate) |
| Discover: find recipes for any theme with AI | Key | Built | AI, with web search; each page is opened first, so they all import. Since November 25, 2026 (slice 5): matches from the shelf come first, recipes show as they're found, with **Stop** and **Find more**, and photos are kept small on Merran ([what it built](performance.md#what-slice-5-built)) |
| Browser extension: import a page, right-click, the list in a side panel | Key | Built | Chrome, Edge, Firefox; even sites that turn servers away or need a sign-in; in the stores with 0.1 |
| Import from sites that turn servers away, through your own FlareSolverr | Detail | Built | Available in alpha.7. Module, off until the server admin gives FlareSolverr's address, with a Test; only for imports a person asks for, including phone shares and the API, never feed reads or photos. A `flaresolverr` Compose profile and a guide with examples ([plan](flaresolverr-imports.md), [#51](https://github.com/merran-app/merran/issues/51)) |
| Tandoor import | Detail | Later | |

## Planning

| Feature | Importance | Status | Notes |
|---|---|---|---|
| A week of meals, with the meals your household eats | Headline | Built | Breakfast, lunch and dinner each optional. The **Plan** link on a recipe opened from the plan returns to that week. |
| Browse consecutive weeks of planned meals | Detail | Built | **Agenda view** uses the meal cards and week actions from **Week view**. It starts with this week, with its earlier days folded away, and loads later weeks as you scroll down; **Earlier weeks** at the top loads past ones. **Today** shows the current week's pool above today's meals. Each person's default view is saved in **Settings → Planning** ([#128](https://github.com/merran-app/merran/issues/128)). |
| A pool of meals for the week, cooked in any order | Key | Built | |
| Did you make these? Past meals nobody marked, asked about on Today | Key | Built | See [pantry.md](pantry.md): recipe meals from the past six days, and last week's pool for six days after it ends; Made it (cooked on its own day), Didn't, or Made them all, so the pantry stays right |
| See which recipes are already planned for the week | Detail | Built | Available in alpha.4: Already planned badges in meal and side pickers for the destination week; Planned this week on recipe-library cards. Includes sides and any-day meals, counts cooked meals and excludes skipped ones ([decision](shopping-and-planning-feedback.md#see-recipes-already-planned-for-the-week)) |
| See the destination week when adding or moving a meal | Detail | Built | **Plan it**, **Move or change**, and tapping a meal's move arrow all show the same day cards with existing meals in their slots. **Plan it** starts at today, with dinner selected ([#127](https://github.com/merran-app/merran/issues/127)). Moving starts in the meal's week with its current slot selected and can load earlier weeks. All three load later weeks as you scroll. |
| What's next: tonight's dinner, this afternoon's lunch | Key | Built | |
| Fill the week, re-roll, Something else | Headline | Built | No AI needed |
| Saying why for each pick: on hand, needs using, not had lately... | Headline | Built | With the stores module, what's on sale too |
| Tastes and rules | Key | Built | A recipe Merran can't read, like one kept in Arabic, isn't suggested to a household with allergies, and says why |
| Leave it out: dislikes crossed off a recipe instead of ruling it out | Headline | Built | Allergies are never left to chance |
| Theme nights: tacos on Tuesday, eat out on Friday | Key | Built | |
| A week that plans itself on a schedule | Headline | Built | |
| Select meals, repeat last week, clear the rest | Detail | Built | |
| Leaning on sales | Key | Built | Module (stores): Fill the week and the weekly autoplan pick recipes with real deals at the household's Kroger store more, as much as its Lean on sales says (off, a little, a lot), and say so; Recipes has an On sale filter |
| Deals worth having: a sale judged against price history | Key | Built | Module (stores): prices checked each morning and kept by day; each sale is the lowest in a while, a normal sale, or barely off what it usually costs, and only real deals count |
| Quickly move planned meals between days and the any-day pool | Key | Built | Available in alpha.4: drag by the move handle with a mouse, pen or touch, or activate it to choose a destination. Moves and Undo appear immediately, roll back on save failure, and preserve meal details and shopping-list state. Occupied slots offer Swap with each dish there or Move alongside, by drag or the destination picker; a meal's dishes reorder by drag or Move up / Move down, the pool's within each meal type ([decision](shopping-and-planning-feedback.md#rearrange-meals-after-automatic-planning), [#45](https://github.com/merran-app/merran/issues/45)) |
| AI-ranked suggestions | Detail | Later | |

## Shopping and the pantry

| Feature | Importance | Status | Notes |
|---|---|---|---|
| A shopping list from the plan: combined, converted, pantry taken off | Headline | Built | One line per food however recipes name it (plain flour is all-purpose flour, chopped parsley is parsley, lemon wedges are lemons) and measure it (a head of garlic is ten cloves, a stick of butter half a cup, a cup of flour 120 g); names without how it's used or prepped ("to serve", "or vegetable oil", "large" on vegetables); a line naming more than one food is each of them ("salt and pepper", "½ tsp each thyme and oregano") |
| Add a recipe to the list without planning it | Key | Built | Built November 25, 2026: **Add to list** in a recipe's **More** menu or its card's right-click menu, or **List → More → Add a recipe** with its servings; a meal of it planned this week and not on the list yet goes on, or else it goes in this week's any-day meals (on the week's last day it asks whether it's for tonight, or else next week's), its ingredients on the list as Add from plan would put them, every-week items left out, with Undo ([decision](shopping-and-planning-feedback.md#add-a-recipe-to-the-list-without-planning-it)) |
| See what the pantry kept off the list | Key | Built | Available in alpha.6: a Covered at home section under the List names each food at home counted on for meals on the list, the meals it's for, and what's still to buy when it covers only part, with Not at home for when the pantry's wrong; the line's info popup says what was at home for each meal, and Add from plan's message opens the section. Using up or lowering something set aside for a meal on the list offers to put it back on the list ([decision](shopping-and-planning-feedback.md#see-what-the-pantry-kept-off-the-list)) |
| Every-week items and always-on-hand staples | Key | Built | |
| Sorted by aisle, and it remembers where things go | Key | Built | |
| A list for each place you shop | Key | Built | Lists are names and aisles, however the household sorts what it buys; the store is chosen for each thing (the two rows below) |
| Find any thing at any of your stores | Key | Built | Find on every thing on every list opens a menu of the household's stores (picked once in Settings, Shopping and stores, Your stores): Fry's or Walmart's product picker, kept for that food there, or any other store's search; the extension's side panel has a Find at picker of them |
| Prepare and manage usual products at multiple stores | Key | Built | Available in alpha.6: [store-product-mappings.md](store-product-mappings.md). A household page with collapsible aisle sections for choosing, changing and forgetting the product bought for each food at each connected store, without adding it to a list; select the ordering store on shopping day to use that store's saved products |
| One Send that splits the list across your stores | Key | Built | Module (stores): each thing goes to the store it's mapped to, asks when it's mapped to more than one, and the rest go to one store; then Fry's and Walmart each review and send their part. Available in alpha.6: choose one ordering store for unsent items to use that store's saved products, or keep a mixed order |
| Shopping progress and store review on the list | Key | Built | Available in alpha.4: compact store/status menus on list rows, with product and sent-pack details inside; per-store counts and cart links on List. Review and product finding open in phone drawers; on desktop the finder replaces review in the same dialog with Back to review preserving the basket; review has fixed close/back controls, and the finder keeps search above scrolling results. Filter items needing attention or sent to a cart, mark sent purchases bought with Undo, then put away. Send snapshots flag changed quantities/products and unverified older sends; sending alone never marks food bought. |
| Complete list items after a successful store send | Key | Built | Available in alpha.4: after checkout, mark unchanged, verified sent items bought from List, with Undo; changed, unverified, failed and unsent items stay open. Sending alone never completes items or puts food in the pantry ([decision](shopping-and-planning-feedback.md#complete-list-items-after-sending-to-a-store)) |
| Contextual swaps while shopping | Key | Built | Available in alpha.4: automatic AI search across all contributing recipes and sides, one substitute choice with amounts and instructions for each recipe, manual replacements, scaled preview, durable meal recipe variants and atomic Apply/Undo. Explicit optional library edits remain available for a single recipe context. Preserves purchases and manual remainders ([decision](shopping-and-planning-feedback.md#ingredient-purpose-and-substitutions-while-shopping)) |
| Start shopping mode with screen wake and trip controls | Key | Built | Available in alpha.4: focused aisle view with a header that scrolls with the list, larger checkboxes, store focus, set aside or try another store, collapsed bought/deferred sections and a finish review. Household-scoped trip focus persists on this device; shared list and meal changes stay live ([decision](shopping-and-planning-feedback.md#start-shopping-mode)) |
| Shopping together: the list updates live on every phone | Headline | Built | |
| Recipe ingredient details on each shopping row | Detail | Built | Available in alpha.4: tap or hover the info icon for current recipe lines, scaled planned amounts, and recorded meal contributions after pantry deductions. Main dishes and sides stay identifiable; manual list edits remain separate. |
| Usual buys: "Milk? You last got some Oct 9" | Key | Built | Reads the last 365 days of purchases (November 27, 2026, slice 7 of [performance.md](performance.md)); before, every purchase ever |
| A pantry: amounts, use soon, leftovers, cooking uses it up | Headline | Built | |
| Ran out of anything? Check off what you used up after cooking | Key | Built | See [pantry.md](pantry.md): its own step when cooking is done, before "How did it go?", and offered in the message after marking a meal cooked anywhere else. The recipe's foods and staples as chips; each ticked one is used up at home (not the freezer, unless cooking took from it) and goes on the list unless it's there already, with Undo |
| Checking off puts it away, then a look at where it all went | Key | Built | Available in alpha.8, see [pantry.md](pantry.md): a household setting, on to start; unchecking takes it back out. When the shopping's done, a drawer shows what went to the fridge, freezer and cupboard, to move, fix the amount or freeze some |
| The pantry learns where you keep things | Detail | Built | Available in alpha.8, see [pantry.md](pantry.md): moving all of something to another place remembers it for that food; freezing some doesn't |
| Put away what you bought in one tap | Detail | Built | |
| Select and act on many list or pantry items | Detail | Built | |
| Fridge, freezer or cupboard | Detail | Built | Released in 0.1.0-alpha.1; storedIn on pantry items and place controls in the pantry UI |
| Receipts into the pantry: looked over, then off the list | Key | Built | AI; a photo, screenshots, a PDF or pasted text, shared from Android or an iPhone, or sent to the assistant. Since November 24, 2026, a scanned receipt is read in a job: past 10 seconds the scan page holds on, and one you leave is under Waiting receipts as "Reading…", with a notice when it's ready or couldn't be read. The share sheet's and the assistant's receipts are still read in their requests ([what it built](performance.md#what-slice-4-built)) |
| Kroger stores (Fry's, Ralphs...): products, send the cart, prices, sales | Key | Built | Module (stores), with the server admin's Kroger developer app: a store by ZIP code, one linked account for the household, Merran's pick and how many for each thing, today's price and sale, sent to the cart by barcode. Available in alpha.4: developer registration and redirect guidance in Settings. Since November 24, 2026, **Check prices now** is a job: it waits up to 10 seconds, then says "Checking prices…" and gives a notice when it's done, and pressed during a check already waiting it joins that one |
| What the list costs, and the deals on it | Key | Built | Module (stores): each thing left on the list for Kroger priced for the packs needed (~ when how many is a guess), from the product kept for it and the last price seen; what a real deal saves under its price, and what it's for on one line under the name; each list's card says about what it comes to and what the sales save |
| Costco and any store with a search page | Detail | Built | Find any thing on its site, in the app and the extension, from the household's stores; stores by country |
| Buying by the package: the rest of a 2 lb pack goes in the pantry | Key | Built | Module (stores): what was sent to the Kroger cart is put away as the packs bought, with the meals' share set aside and the rest there to use |
| Every food known by any of its names: brands, regional names (plain flour, coriander leaves), kinds of (a green bell pepper is a bell pepper), a household's own "same as" | Key | Built | [foods.md](foods.md); one vocabulary for recipes, the list, the pantry, nutrition and the stores; 705 foods so far, with what a cup and one of each weighs, how each keeps, what the store calls it and (for 625) its USDA food; a kind covers its food at home (green bell peppers for a bell pepper); Same as and Not the same on the list |
| Fill a Walmart cart through the extension | Detail | Built | Module (stores), experimental and off until the server admin turns it on: Walmart's part of Send on the list; the extension finds each thing and fills the cart in a Walmart tab of the person's own, Merran picks a product for each and keeps every price and what Walmart had, so Change offers other brands and sizes at once; it stops at Walmart's check that it's a person for them to finish, and carries on by itself after; a setup card for the extension that ticks itself off |
| Barcode scanning | Detail | Later | |

## The assistant and AI

| Feature | Importance | Status | Notes |
|---|---|---|---|
| Bring your own AI key: Anthropic, OpenAI, Google, or OpenAI-compatible (Ollama) | Headline | Built | Available in alpha.4: provider-specific registration/key links and setup steps, with API billing and test-cost guidance |
| The server admin doesn't pay for everyone: household keys, a policy, monthly limits | Headline | Built | |
| Usage and cost by key; warnings when a key runs low | Detail | Built | Settings → AI opens on Spending: this month against each limit, six months split by whose keys paid, and this month by task and person; the Whole server side shows it by household, month and model, and each key a bar of its credit left |
| A suggested model for each task | Detail | Built | |
| A model for photos and PDFs | Detail | Built | Household and server default; used for every photo and PDF call, ahead of a task's own model |
| The AI proposes, people apply: a Review queue | Key | Built | |
| A cooking assistant to chat with, that can plan and edit with your OK | Headline | Built | AI; knows the recipe or week on screen, and offers changes as cards to apply. On a phone the message box stays above the keyboard, and the latest reply stays in view when the keyboard reopens at the bottom of the chat |
| Show the assistant a photo: is it done, is the sauce thick enough? | Key | Built | AI; any model that reads images, or the household's model for photos and PDFs; take one with a phone's camera or a computer's webcam |
| Send the assistant a recipe as a PDF or photo, and it drafts it for your library | Key | Built | AI; any model that reads PDFs or images, or the household's model for photos and PDFs |
| Ask what to use instead, and get a swap to use this time or save | Detail | Built | AI |
| Finding recipes online in chat | Key | Built | AI, with web search |

## Everywhere

| Feature | Importance | Status | Notes |
|---|---|---|---|
| Today: the next meal, the rest of the week, ideas for tonight | Headline | Built | Since November 28, 2026, its counts and names come from one summary, `GET /api/today`, loaded with the page, rather than the whole list, the pantry and 54 recipes ([what it built](performance.md#what-slice-8-built)) |
| Made for phone, tablet and desktop | Key | Built | Available in alpha.5: forms, confirmations and other overlays that use dialogs open as bottom drawers on phones; larger screens keep dialogs. Since November 28, 2026, the first load is lighter and in fewer files (55 files and 359 KB with Brotli for Today, from 152 and 424 KB, held by a budget every build checks), Today, the library and the plan start loading their data with their code, and a thin bar shows at the top while a page loads ([what it built](performance.md#what-slice-8-built)) |
| Install to the home screen | Detail | Built | |
| Three palettes, light and dark, per person | Detail | Built | |
| Settings for the server, the household and you, kept apart | Detail | Built | Through the Whole server switch on each topic page, and the Server page |
| Notifications and prep reminders: thaw the chicken, start the marinade | Key | Later | Module. Moved to after 0.1 on December 5, 2026, with the [beta gate](scope.md#the-beta-gate) |
| Works offline: recipes you've opened, this week's plan, the list | Key | Later | Moved to after 0.1 on December 5, 2026, with the [beta gate](scope.md#the-beta-gate) |
| Guided tours, ⓘ explanations, a glossary and a Help menu | Key | Built | Available in alpha.4: core-page Driver.js tours start on first visit with remembered skip/disable choices; assistant orientation, Help replay and contextual explanations share the public glossary. In alpha.5, replay waits for Help's mobile drawer to finish closing; real-device acceptance remains ([onboarding.md](onboarding.md#3-driverjs-and-help)) |
| Choose your language | Key | Built | Settings → Profile → Language, saved per person, with Match my browser by default. Shows once a second language exists |
| Translations, with units, aisles, stores and currency by country | Key | Built | 0.1's translations are the framework and German (decided December 5, 2026, with the [beta gate](scope.md#the-beta-gate)); more languages come as people contribute them, in any release. Aisle names and the stores offered follow the household's country. Groundwork built November 9, 2026: one list of languages, locales loaded on demand, the Language setting, and a completeness check in CI. German, the first translation, contributed December 5, 2026. The layout mirrors for right-to-left languages, since November 9, 2026 |

## For developers and integrations

| Feature | Importance | Status | Notes |
|---|---|---|---|
| A documented public API (OpenAPI), with a reference page | Headline | Built | The web app uses the same API |
| API keys with permissions, one household, rate limits | Key | Built | Available in alpha.5: key creation and the generated-key screen use a drawer on mobile, including MCP setup; larger screens use a dialog. |
| Live events stream | Detail | Built | Since November 28, 2026, the stream stays open as you move between pages, and the page open is told with `PUT /api/events/page`; a recipe write announces only the areas it changes ([what it built](performance.md#what-slice-8-built)) |
| Webhooks for Home Assistant, n8n and others | Key | Built | All four pull requests built, November 10, 11, 13 and 13, 2026 ([plan](webhooks.md)): household admins add webhooks in Settings → Webhooks, its own page, with signed Standard Webhooks deliveries, retries over about 27 hours, a deliveries log, Send a test and pausing, with a server card to turn them off and allow the home network, and events for recipes added, changed, deleted and restored, imports finishing, tidy-up and Review, the plan changing or autoplanned, meals made or skipped, the list changing, finished or sent to a store (Walmart through the extension, which now reports when its fill ends), and the pantry changing, with the busy ones gathered for 30 seconds into one event for each person, and cooking from cook view: cooking started and ended, and timers started, given more time, done (sent by the server, on time) and cancelled, with `GET /api/cooking/sessions` for a Home Assistant sensor; and the daily heads-ups, under Heads-ups: a daily summary at the household's Daily summary at time (07:00 unless changed), "time to start" for each meal from its time and its longest dish, and what's come close to its use-by date; guide for Home Assistant and n8n |
| Server-level webhooks: an update is available, a job keeps failing, someone signed up, a backup finished | Detail | Later | On the same engine as the household's ([plan](webhooks.md#later)) |
| MCP server for compatible external AI apps | Headline | Built | Available in alpha.5: stateless /mcp with the official SDK, scoped API keys or OAuth tokens, shared assistant tools and proposals in Review. Direct plan/list application remains future work ([decision](platform.md#mcp-server)) |
| OAuth connections for MCP and REST clients | Key | Built | Available in alpha.5: PKCE, discovery, dynamic and administrator client registration, household consent, separate resource audiences, rotating refresh tokens and connection revocation. Operator confirmed MCP OAuth and recipe proposals on TrueNAS/Dockge; REST clients and broader lifecycle checks remain. General “Sign in with Merran” is excluded ([plan](authentication.md)). |
| Household-owned API keys; OpenTelemetry; a Helm chart | Detail | Later | |

## Research candidates — October 17, 2026

These are exploratory additions from [roadmap research](roadmap-research.md), not commitments for 0.1. Existing Planned items retain their status. For this table, Later means consideration after the current planned scope, not a promise to implement.

| Feature | Importance | Status | Notes |
|---|---|---|---|
| Saved meal plans and menus | Key | Later | Exploring; Save named plans such as a busy week, camping trip, or holiday dinner and reuse them with new dates and serving counts. Goes beyond Repeat last week. |
| Prepared meals and freezer portions | Key | Later | Exploring; Track portions of food already cooked, when they were made or frozen, and schedule them without buying the original ingredients again. Goes beyond storage locations and leftover notes. |
| Meal-plan calendar subscriptions | Key | Built | Available in alpha.6; [plan](calendar-subscriptions.md). Household meal times and one-day overrides, grouped calendar events with recipe links, and revocable read-only subscriptions. Calendar-client acceptance remains. Calendar-side edits do not change Merran. |
| Minimum-stock reminders | Key | Later | Exploring; Set a desired stock level and review suggested top-ups based on measured pantry quantities. Complements recurring buys and staples. |
| Recipe sharing outside the household | Key | Built | One live link per recipe, sent through the device's share sheet or copied; the recipient reads, scales, switches units and cooks it with steps and timers, without an account, with no editing or AI. Link previews show the photo and title, and other recipe apps can import it. Members share, admins can turn it off and stop any link; [plan](recipe-sharing.md) (November 8, 2026) |
| Print-friendly recipes, plans and cookbooks | Detail | Later | Exploring; Print a clean recipe, shopping list or meal plan; later assemble selected recipes into a family cookbook using print/PDF export. Complements structured data export. |
