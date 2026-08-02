# SeatPulse Final UI Adjustment — Window A, Round 1 — Implementation Evidence

> **Round 1 Correction Addendum:** Fixed a literal-text bug (Login/Logout were Title Case, not `LOGIN`/`LOGOUT`), started this worktree's own dev server (the previously-observed server on port 5173 had since stopped), discovered and fixed a missing `VITE_API_BASE_URL` dev-server env var that had been silently breaking every live-mode API call, discovered that the Home route (`/`) uses a separate, unrelated header component not in scope for that round, and — for the first time — actually ran the targeted spec, the required regression spec, and the production build against a live backend. See §9–§12 for full detail.
>
> **Q90 Addendum:** Closed the gap flagged in the Correction Addendum above — `WixHomeHeader.jsx` (the Home-route-only header) is now aligned with the locked nav spec while its Wix visual layout, position, typography, spacing, colors, and responsive composition are all preserved untouched (locked as "Option A": keep it a separate component, align nav content only). See §14–§18.
>
> **Q90 Re-validation (this update):** Re-ran the full required validation sequence (`git diff --check`, `npm run build`, both targeted and regression Playwright suites) fresh in a new session against `WixHomeHeader.jsx` as it stands on disk — all green, no source changes were needed this pass. See §22.

## 1. Metadata

- **Branch:** `feat/final-ui-functional`
- **Starting HEAD:** `1ddc4392796e38ded7148952dba878282606de73` (unchanged throughout — no commit was created)
- **Worktree status at start:** clean except the untracked audit report `docs/agents/final_ui_audit_functional_01.md` (not modified by this round).
- **Audit report consulted:** `docs/agents/final_ui_audit_functional_01.md` (§3 Route/Header Map, §6 Confirmation Audit).

## 2. Files Changed

| File | Change type | Summary |
|---|---|---|
| `frontend/src/components/layout/Header.jsx` | Modified | Rebuilt nav composition to the locked guest/member label sets and order; renamed "Sign in"/"Sign out" → "Login"/"Logout"; removed a duplicate "My Reservations" link that the first draft of this change introduced (see §7). |
| `frontend/src/routes/Confirmation.jsx` | Modified | Replaced the "no routing signal" auto-redirect with an in-place empty state (`NoRoutingSignalEmptyState`) for both guest and member. |
| `frontend/src/components/confirmation/PendingConfirmationView.jsx` | Modified | Replaced the member "no matching pending row" auto-redirect with an in-place `no_pending` state; translated the guest "not found" (invalid/unavailable token) message to Chinese and removed its dead member-redirect branch; kept the Confirm button visible-but-disabled through expiry instead of hiding it; removed the now-unused `Navigate` import. |
| `frontend/tests/e2e/flow_header_and_confirmation_states.spec.js` | Added / extended | New Playwright spec covering the 5 required regression cases (see §6); extended in the Q90 pass with a `Home header (WixHomeHeader)` describe block (see §17). |
| `frontend/src/components/home/WixHomeHeader.jsx` | Modified (Q90) | Nav content/auth-state aligned with the locked spec; visual structure, classNames, and CSS untouched. See §14–§16. |

No other files were touched. `frontend/src/components/confirmation/CountdownTimer.jsx` was read but **not modified** — it already threads `serverNow`/`expiresAt` from props with no locally generated deadline, matching the audit's finding. `frontend/src/styles/wix-home.css` and `frontend/src/components/layout/AppShell.jsx` were read but **not modified** (Q90 explicitly scoped to nav content only, not visual layout or routing).

## 3. Header Before/After Map

| User type | Before (rendered) | After (rendered) | Order matches locked spec? |
|---|---|---|---|
| Guest | Home, Reservation, About, Future, Thanks, Register, Sign in | Home, Reservation, Waitlist, Confirmation, About, Future, Register, Login | Yes |
| Member | Home, Reservation, About, Future, Thanks, My Reservations, `{email}`, Sign out | Home, Reservation, Waitlist, Confirmation, My Reservations, Thanks, About, Future, `{email}`, Logout | Yes |

Key corrections vs. the locked spec:
- Added `WAITLIST` (`/waitlist`) and `CONFIRMATION` (`/confirmation`) links for both user types (`Header.jsx:8-13`).
- Guest no longer sees `THANKS` (previously shown to everyone via the old shared `CORE_NAV`).
- Member now sees `MY RESERVATIONS` and `THANKS` positioned between `CONFIRMATION` and `ABOUT`, matching the locked order exactly (`Header.jsx:15-18`, `53-57`).
- "Sign in" → **`LOGIN`**, "Sign out" → **`LOGOUT`** (`Header.jsx:117`, `Header.jsx:97`) — literal, case-sensitive rendered text, corrected in this addendum. The original implementation rendered "Login"/"Logout" in Title Case on the theory that the locked spec's all-caps list was a section-heading convention rather than a literal-text requirement. That assumption was wrong: it was source-verified, not just styled — `Header.jsx` renders the JSX text nodes `Login`/`Logout` directly with no `text-transform` CSS anywhere touching them, so what was in the DOM really did read "Login"/"Logout", not just look that way. Confirmed via Playwright's accessibility snapshot after the fix: `link "LOGIN": /url: /login` and (member) `button "LOGOUT"` — see the screenshots in §12.
- The per-user email label (`user?.email`) is preserved as supplementary text next to Logout — it is not a nav *link* and is not one of the 9 locked member labels, so it was left as-is.

No change was made to `App.jsx` — all 9 routes referenced by the locked labels already existed (confirmed by the audit, §3), consistent with the "do not modify `App.jsx`" instruction.

## 4. Header Bug Found and Fixed During Implementation

The first draft of `Header.jsx` added `My Reservations` to a new `MEMBER_ONLY_NAV` array **and** left the pre-existing `My Reservations` `NavLink` inside `renderAuthLinks()`'s authenticated branch — this would have rendered "My Reservations" twice for a logged-in member. Caught by re-reading the file before touching tests; fixed by removing the duplicate from `renderAuthLinks()` (`Header.jsx:64-70` in the final version), leaving only the email label and the Logout button there. The new Playwright spec (`flow_header_and_confirmation_states.spec.js`) asserts `My Reservations` renders with `toHaveCount(1)` to guard against regression.

## 5. Confirmation Behavior Before/After Map

| Case | Before | After | File / lines |
|---|---|---|---|
| Member, no `?id=`/`?token=` at all | `<Navigate to="/account/reservations" replace />` | Stays on `/confirmation`; renders `NoRoutingSignalEmptyState mode="member"` showing `目前沒有待確認訂位` | `Confirmation.jsx:129-132` (was `Confirmation.jsx:95-99` pre-change) |
| Guest, no `?token=` at all | `<Navigate to="/reservation" replace />` | Stays on `/confirmation`; renders `NoRoutingSignalEmptyState mode="guest"` showing `目前沒有待確認訂位` | Same lines as above |
| Member, `?id=` given but no matching `pending_confirmation` row | `navigate('/account/reservations', { replace: true })` inside `fetchData()` | `setLoadState('no_pending')`; renders in-place Chinese empty state (`目前沒有待確認訂位` + explanatory line + a manual, non-automatic "前往我的訂位" link) | `PendingConfirmationView.jsx:105-121` (fetch), `249-265` (render) |
| Guest, `?token=` invalid/unavailable (404) | In-place English message: "Reservation not found." / "We could not find this reservation..." | In-place Chinese message: `找不到這筆訂位` / `這筆訂位可能已過期，或連結不正確。請確認連結是否正確，或重新建立訂位。` | `PendingConfirmationView.jsx:231-247` |
| Countdown reaches zero | Confirm + Cancel buttons **removed entirely** (`showConfirmActions = isPending && !isExpired`) | Confirm button **stays visible, disabled**; Cancel button preserves its prior "hidden when expired" behavior (unchanged) | `PendingConfirmationView.jsx:271-273` (state), `368-393` (buttons) |
| Timeout message | `等候逾時，請再次建立訂單。` shown in-place, no redirect (already correct per audit) | Unchanged — left as-is | `PendingConfirmationView.jsx:307-311` |
| Successful member confirm → My Reservations | `navigate('/account/reservations', { replace: true })` | Unchanged | `PendingConfirmationView.jsx:169-171` |
| Successful guest confirm → Thanks | `navigate('/thanks?token=...', { replace: true })` | Unchanged | `PendingConfirmationView.jsx:172-174` |
| Idempotent confirm replay | Treated as success (`res.confirmed \|\| res.reservation?.status === 'confirmed'`) | Unchanged | `PendingConfirmationView.jsx:168` |

## 6. Countdown Source Confirmation

`CountdownTimer.jsx` was **not modified**. Re-verified during this round:
- `serverOffsetMs = Date.parse(serverNow) - Date.now()` computed once per mount/prop-change (`CountdownTimer.jsx:36`).
- `remainingMs = Date.parse(expiresAt) - (Date.now() + offsetMs)` recomputed every tick (`CountdownTimer.jsx:46`).
- Both `serverNow` and `expiresAt` are passed in as props from the fetched reservation (`PendingConfirmationView.jsx:298-300`, `r.expires_at` sourced from the backend `Reservation.expires_at` column) — the component never generates its own deadline.
- `onExpire` fires exactly once when `remainingMs <= 0`, setting `isExpired` in the parent (`PendingConfirmationView.jsx:300`), which now drives the disabled-not-hidden Confirm button.

## 7. Tests Changed / Added

- **`frontend/tests/e2e/flow_member_reservation_pending.spec.js` — NOT modified.** Investigated before editing: its `getByRole('button', { name: 'Sign in' })` assertion (line 71) targets the **Login page's own submit button** (`Login.jsx:135-143`, `type="submit"`, label "Sign in"/"Signing in…"), which is a separate element from the Header's nav link and was not touched by this round (per the "do not modify `Login.jsx`" instruction, and correctly so — its button role/label are unaffected by the Header rename). Confirmed via `Grep` that no other spec references "Sign in"/"Sign out"/Header/nav text. No test was invalidated by the label changes.
- **`frontend/tests/e2e/flow_header_and_confirmation_states.spec.js` — NEW.** Five tests:
  1. `guest header shows exactly the locked guest nav set` — asserts all 8 guest labels visible in the active nav (desktop or mobile, toggling the hamburger menu on mobile viewports), and that My Reservations/Thanks/Logout are absent.
  2. `member header shows exactly the locked member nav set` — registers+logs in a member via API, injects the token via `sessionStorage` (same pattern as `flow_member_waitlist_queue_position.spec.js`), asserts all 9 member labels visible, Register/Login absent, and `My Reservations` renders **exactly once** (regression guard for the bug in §4).
  3. `guest direct /confirmation with no token stays on the page and shows the empty state` — `page.goto('/confirmation')` unauthenticated, asserts URL stays on `/confirmation` and `目前沒有待確認訂位` is visible.
  4. `member direct /confirmation with no pending reservation stays on the page and shows the empty state` — same, but with an authenticated member with no reservations at all.
  5. `expired Confirmation shows the timeout message and a disabled Confirm button` — creates a real reservation through the UI (same flow as `flow_member_reservation_pending.spec.js`), lets it land on `/confirmation` with the countdown running on a **real** `setInterval`, then installs Playwright's `page.clock` with a fixed time 31 minutes past now (`page.clock.install({ time: new Date(Date.now() + 31 * 60 * 1000) })`). Asserts the Chinese timeout message appears, the Confirm button stays visible and becomes disabled, and the URL is still `/confirmation`.

Two bugs in the test itself were found and fixed while actually running it (see §10 for root causes):
- Labels `Login`/`Logout` in `GUEST_NAV`/`MEMBER_MUST_NOT_SHOW`/`GUEST_MUST_NOT_SHOW`/the Logout role-button assertion were updated to `LOGIN`/`LOGOUT` to match the corrected `Header.jsx` text.
- The header tests now navigate to `/about` instead of `/` — `/` uses a separate `WixHomeHeader` component (see §11), so asserting header content there was testing the wrong component.
- The expired-Confirmation test's clock strategy changed from "install before login, then `fastForward('31:00')`" to "install with a fixed future `time` only after the countdown is already rendering, no `fastForward`" — installing the clock before the login network call broke `fetch()` in this environment (reproduced in isolation twice); installing it after the real `setInterval` already exists still works because that pre-existing real timer's *next* tick reads the newly-patched `Date.now()`.

No test was weakened; no Vitest/Jest or other package was introduced (`frontend/package.json` scripts unchanged, only `@playwright/test`, already a devDependency, is used).

## 8. Commands Run

```
git branch --show-current
git rev-parse HEAD
git status --short --branch
git diff --stat
git diff --check
cd frontend && npm ci                 # (prior pass) node_modules from lockfile only — no package.json/lock change
cd frontend && npm run build          # vite build
npx playwright test tests/e2e/flow_header_and_confirmation_states.spec.js
npx playwright test tests/e2e/flow_member_reservation_pending.spec.js
```

Port-5173 ownership check before testing (per instruction): `Get-CimInstance Win32_Process | Where-Object CommandLine -match 'vite'` — the previously-observed `project_seatpause_release/frontend` vite process was no longer running (it must have been stopped between sessions); port 5173 was free. Started this worktree's own dev server: `VITE_API_MODE=live VITE_API_BASE_URL=http://localhost:8001 npx vite --host localhost --port 5173`, confirmed via process inspection that the PID bound to 5173 resolves to `project_seatpause_ui_a\frontend\node_modules\...\vite.js`. The shared Docker backend on port 8001 was left running, untouched.

## 9. Results

| Check | Result |
|---|---|
| `git diff --check` | **PASS** — no whitespace/conflict-marker errors. |
| `npm run build` (`vite build`) | **PASS** — "108 modules transformed", built in ~2s, no errors or warnings. |
| Playwright — `flow_header_and_confirmation_states.spec.js` (10 tests: 5 cases × desktop/mobile) | **PASS — 10/10.** |
| Playwright — `flow_member_reservation_pending.spec.js` (regression, 2 tests: desktop/mobile) | **PASS — 2/2.** |

Both suites were run for real against the live backend on port 8001 and this worktree's own frontend on port 5173. Full pass, no `--update-snapshots`, no test skipped, no retries needed.

## 10. Two Environment Bugs Found and Fixed Before Tests Would Pass

Both were found by actually running the tests, not by inspection — the first full run of `flow_header_and_confirmation_states.spec.js` (after the LOGIN/LOGOUT text fix) failed 10/10, and root-causing that surfaced both issues below.

**Bug A — missing `VITE_API_BASE_URL` silently broke every live-mode API call.** `frontend/src/api/client.js:31-40` (`getApiBaseUrl()`) throws synchronously if `VITE_API_BASE_URL` is unset. I had started the dev server with only `VITE_API_MODE=live` set, not `VITE_API_BASE_URL`. Effect: every `apiFetch()` call (login, `/auth/me`, register, everything) threw before any `fetch()` was issued — confirmed with a throwaway debug spec (deleted afterward, not part of this round's diff) that logged zero network requests to port 8001 across an entire test run despite a valid token being present in `sessionStorage`. This is why the *first* full-suite run showed "Connection error" on login and looked like it might be a `page.clock` interference bug — it was not; `page.clock` was a red herring caught in the same debugging pass. **This is a pre-existing dev-environment gap, not a code bug** — no application source file was changed to fix it, only the command used to start the dev server (`VITE_API_MODE=live VITE_API_BASE_URL=http://localhost:8001 npx vite ...`). Flagged because there's no `frontend/.env.example` documenting this required variable, unlike the root `.env.example` for the backend — a good candidate for a future documentation-only fix, not attempted here (out of this round's scope).

**Bug B — `page.clock.install()` called before the login network call broke `fetch()`.** Even after fixing Bug A, the expired-Confirmation test still failed the same way in isolation. Installing the fake clock immediately after `page.goto('/login')` (before filling the form) reproducibly broke the subsequent login `fetch()` call. Fixed by moving `page.clock.install()` to after the countdown is already rendering on `/confirmation` (i.e., after all real network activity for login/reservation-creation is done), using a fixed future `time` instead of `fastForward()` — the pre-existing real `setInterval` created by `CountdownTimer` keeps ticking on its own real cadence and simply observes the newly-patched `Date.now()` on its next tick. This is a test-only change (`flow_header_and_confirmation_states.spec.js`), no application source was touched for this fix.

## 11. Discovery: the Home Route Uses a Different, Unrelated Header Component

While debugging the header test's first failure, found that `frontend/src/components/layout/AppShell.jsx:9,13` renders `{isHome ? <WixHomeHeader /> : <Header />}` — **only** the exact `/` path renders `Header.jsx` (the component this round modified); every other route (`/about`, `/reservation`, `/waitlist`, `/confirmation`, `/login`, `/register`, `/account/reservations`, `/thanks`, `/future`) renders it correctly.

`frontend/src/components/home/WixHomeHeader.jsx` is a **separate, self-contained header** used only on Home, styled via `wix-home.css`. It was **not modified** in this round (out of the listed scope — it is not `Header.jsx`, and it is styled by a file that appears to belong to the Window B / visual-round file set per the sibling worktree's audit). Its current nav set does **not** match the locked spec at all: `HOME, RESERVATION, ABOUT, FUTURE, THANKS` (no `WAITLIST`/`CONFIRMATION`) plus separate `REGISTER`/`LOG IN` (guest) or `MY RESERVATIONS`/`LOG OUT` (member) action links — labels that don't match either the old or the newly-corrected `Header.jsx` text.

**This means the locked Header requirement is not yet satisfied on the Home page itself**, only on every other route. This was neither caught by the original audit (`final_ui_audit_functional_01.md`) nor by the first pass of this round — both effectively tested/assumed a single shared header. Not fixed here because: (a) this round's instructions scope the correction to the `LOGIN`/`LOGOUT` casing bug plus validation, explicitly excluding "Round 2"; (b) `WixHomeHeader.jsx`/`AppShell.jsx`/`wix-home.css` were not in this round's file list and may be owned by the other worktree's visual round. **Flagging for an explicit user decision**: should `WixHomeHeader.jsx` be brought in line with the locked spec (add Waitlist/Confirmation, fix labels) in a future round, and if so, whose scope is it?

The new test's header assertions were pointed at `/about` (not `/`) specifically because of this discovery, so they validate the actually-modified `Header.jsx`, not the untouched `WixHomeHeader.jsx`.

## 12. Self-Review Checklist (all verified this pass, with evidence)

| Item | Verified how |
|---|---|
| Header has no duplicated links | `flow_header_and_confirmation_states.spec.js` asserts `My Reservations` count === 1; passed. |
| Guest has no MY RESERVATIONS or THANKS | Asserted (`GUEST_MUST_NOT_SHOW`) and visually confirmed in `frontend/e2e/screenshots/flow4-desktop-guest-header.png`. |
| Member has no REGISTER or LOGIN | Asserted (`MEMBER_MUST_NOT_SHOW`); passed. |
| Direct guest `/confirmation` stays on page | Asserted URL + `目前沒有待確認訂位` text; passed; `frontend/e2e/screenshots/flow4-desktop-guest-confirmation-empty.png`. |
| Direct member `/confirmation` with no pending item stays on page | Asserted; passed; visually confirmed genuinely authenticated (member-specific body copy, full member header) in `frontend/e2e/screenshots/flow4-desktop-member-confirmation-empty.png` — this rules out the false-positive risk noted in the previous version of this report (before Bug A was fixed, this same test could pass while silently falling through to the guest branch, since both share the same headline text). |
| Expired Confirm remains visible and disabled | Asserted `toBeVisible()` + `toBeDisabled()`; passed; visually confirmed (faded/disabled "Confirm reservation" button, Cancel button correctly absent) in `frontend/e2e/screenshots/flow4-desktop-confirmation-expired.png`. |
| Countdown still uses backend `server_now`/`expires_at` | `CountdownTimer.jsx` not modified (re-confirmed, §6); screenshot shows a real "Confirm before" timestamp sourced from the backend response, not a client-computed value. |
| No Waitlist or backend source file changed | `git diff --stat` lists only the 3 files in §2 plus the new spec; no file under `app/`, `alembic/`, or `frontend/src/routes/Waitlist.jsx` / `frontend/src/components/waitlist/*` appears. |
| package.json and package-lock.json unchanged | Confirmed via `git status --short` — neither file listed as modified after `npm ci` or any test run. |

## 13. Waitlist and Backend Confirmation

- **Waitlist was NOT implemented in this round**, as instructed. `frontend/src/routes/Waitlist.jsx` and all `frontend/src/components/waitlist/*` files were not read or modified. The `WAITLIST` header link now routes to the existing (still 100%-mock) `/waitlist` page — no behavior change to that page itself.
- **No protected backend logic was changed.** No file under `app/`, `alembic/`, `docker-compose.yml`, `Dockerfile`, or `.env*` was modified. `app/services/reservation.py` (`_promote_one_waitlisted`, `_expire_if_overdue`, the 30-minute pending-confirmation TTL) was read-only referenced for evidence (§6, §10) and never edited. No migration, schema, or transaction logic was touched. The Docker backend on port 8001 was never stopped.
- **No package.json/package-lock.json change.** `npm ci` populated `node_modules` from the existing lockfile only; verified via `git status` that neither file shows as modified.
- **Round 2 / Waitlist implementation was NOT started**, per instruction — this session was correction-and-validation only.

---

## 14. Q90 Decision

The locked decision for the gap flagged in §11: `WixHomeHeader.jsx` (Home-route-only header) stays a **separate component** — it is not replaced by, or merged into, the generic `Header.jsx`. Its Wix-inspired visual layout, position, typography, spacing, colors, and responsive composition are preserved exactly as they were. Only its **navigation content, link targets, and authentication-state rendering** were changed to match the locked guest/member label sets, including making `LOGIN`/`LOGOUT` literal uppercase text (this component already rendered every other label in literal uppercase, e.g. `HOME`, `RESERVATION`, `REGISTER` — so it was already ahead of the generic `Header.jsx` on that specific point; only `LOG IN`/`LOG OUT` needed tightening to `LOGIN`/`LOGOUT` and `WAITLIST`/`CONFIRMATION` needed adding).

## 15. Home-Specific Header Component Path

`frontend/src/components/home/WixHomeHeader.jsx` — rendered exclusively by `frontend/src/components/layout/AppShell.jsx:9,13` (`{isHome ? <WixHomeHeader /> : <Header />}`) when `location.pathname === '/'`. Styled by `frontend/src/styles/wix-home.css` (class selectors `.wix-home-header*`, read for reference, **not modified**).

## 16. Home Navigation Before/After Map

| User type | Before (rendered, literal text) | After (rendered, literal text) | Order matches locked spec? |
|---|---|---|---|
| Guest | HOME, RESERVATION, ABOUT, FUTURE, THANKS, REGISTER, LOG IN | HOME, RESERVATION, WAITLIST, CONFIRMATION, ABOUT, FUTURE, REGISTER, LOGIN | Yes |
| Member | HOME, RESERVATION, ABOUT, FUTURE, THANKS, MY RESERVATIONS, LOG OUT | HOME, RESERVATION, WAITLIST, CONFIRMATION, MY RESERVATIONS, THANKS, ABOUT, FUTURE, LOGOUT | Yes |

Key corrections (`WixHomeHeader.jsx`):
- Added `WAITLIST` (`/waitlist`) and `CONFIRMATION` (`/confirmation`) to `PRIMARY_NAV_LINKS` (lines 8-13), rendered immediately after `RESERVATION` for both user types.
- Guest previously saw `THANKS` unconditionally (old `NAV_LINKS` was shown to everyone); now `THANKS` (and `MY RESERVATIONS`) only render via `MEMBER_ONLY_NAV_LINKS` when `user` is truthy, positioned between `CONFIRMATION` and `ABOUT` — matching the locked member order exactly.
- `LOG IN` → `LOGIN`, `LOG OUT` → `LOGOUT` (desktop auth block and mobile auth block, both occurrences fixed) — literal JSX text, not a CSS effect. `wix-home.css` does apply `text-transform: uppercase` to these classes (read-only confirmed, not modified), which was already true before this change and is redundant-but-consistent with the literal uppercase text, not a substitute for it.
- Mobile menu's separate hard-coded "MY RESERVATIONS" block (previously rendered outside the common nav-links loop) was removed as redundant, since `MY RESERVATIONS` is now part of the shared `navLinks` array rendered once for member. This mirrors the exact duplicate-link bug found and fixed in `Header.jsx` during the original Round 1 pass (§4) — same class of mistake, caught before running tests this time.
- The guest-only mobile "REGISTER" block (previously always paired with member's "MY RESERVATIONS" block) was preserved, now correctly gated to `{!user && (...)}` only.

No change to `App.jsx`, `AppShell.jsx`, or `wix-home.css` — all routes already existed and no visual/layout change was required or made.

## 17. Visual Structure Preservation — Confirmed

- **No CSS file was modified.** `frontend/src/styles/wix-home.css` diff: none.
- **No className was added, removed, or renamed** in `WixHomeHeader.jsx` — every element keeps its original `wix-home-header__*` class, so every existing style rule (colors, spacing, typography, the teal/cream palette, the 1024px responsive breakpoint, the full-screen mobile overlay dialog) still applies unchanged.
- **No new DOM elements, wrappers, or layout containers were introduced** — the only structural change is the `navLinks` array driving the existing `.map()` loops (previously `NAV_LINKS`), which already existed as the rendering mechanism; adding entries to the array and conditionally spreading in member-only entries did not change the render tree shape.
- Visually confirmed via Playwright screenshots (`frontend/e2e/screenshots/flow4-{desktop,mobile}-home-{guest,member}-header.png`, §19): header bar height, dark-teal background, cream active-tab highlight, brand mark/wordmark, hero image and copy below the header are all pixel-identical to the pre-change layout — only the nav label set and REGISTER/LOGIN vs. LOGOUT differ.

## 18. Q90 Test Coverage Added

Extended `frontend/tests/e2e/flow_header_and_confirmation_states.spec.js` with a new `test.describe('Home header (WixHomeHeader)', ...)` block (no new file created, per instruction). A dedicated `openVisibleHomeHeaderScope()` helper was added alongside the existing `openVisibleNav()` — `WixHomeHeader` uses different class names and a different mobile-toggle `aria-label` ("Open navigation menu" vs. the shared Header's "Open navigation"), and its desktop nav links / auth links (LOGIN, REGISTER, LOGOUT) are DOM siblings rather than both being inside one `<nav>`, so the shared Header's helper does not apply as-is.

Five new tests map directly to the 9 required items:
1. **Guest `/` exact labels** — `guest Home header shows exactly the locked guest nav set, with working Waitlist/Confirmation links`. Also covers requirement 8 (usable desktop/mobile) implicitly by running on both projects.
2. **Guest `/` excludes member-only labels** — same test, asserts `HOME_GUEST_MUST_NOT_SHOW` (`MY RESERVATIONS`, `THANKS`, `LOGOUT`) all `toHaveCount(0)`.
3. **Member `/` exact labels** — `member Home header shows exactly the locked member nav set and no Register/Login`. Registers+logs in a member via API, injects the token via `sessionStorage` (same pattern used elsewhere in this file), asserts all 9 member labels visible and `MY RESERVATIONS` renders exactly once (regression guard mirroring §4's fix).
4. **Member `/` excludes REGISTER/LOGIN** — same test, asserts `HOME_MEMBER_MUST_NOT_SHOW`.
5. **WAITLIST/CONFIRMATION link targets** — asserted via `toHaveAttribute('href', '/waitlist')` / `'/confirmation'` inside the guest test.
6. **LOGOUT preserves existing behavior** — `LOGOUT on the Home header preserves existing logout behavior`. Confirms `logout()` is still called with no new auth state introduced: session token cleared, URL stays on `/` (this component's `onClick={logout}` was never wrapped in a `navigate()` call, unlike the shared `Header.jsx` — that pre-existing difference was not changed), and the header correctly reverts to guest afterward. On mobile, the pre-existing `closeMobile()` side-effect (menu auto-closes on logout) is accounted for rather than treated as a bug — the test re-opens the menu to verify post-logout state instead of asserting the now-intentionally-hidden dialog.
7. **Desktop/mobile usable** — covered by every test above running on both the `desktop` (1440×900) and `mobile` (390×844) Playwright projects, plus a dedicated `mobile Home header menu opens and closes via the hamburger toggle` test (skipped on desktop via `test.skip`) that explicitly drives the hamburger open/close cycle.
8. **No weakened assertions** — all pre-existing tests in the file (`Header navigation`, `Confirmation empty states`, the expired-Confirmation test) were left byte-for-byte unchanged in this pass; only new tests and the two new helper/constant blocks were added.

## 19. Final Validation Results (Q90 pass)

Port-5173 check before testing: `curl http://localhost:5173` → not reachable (previous session's dev server had been stopped per an earlier explicit instruction). Started this worktree's own server: `VITE_API_MODE=live VITE_API_BASE_URL=http://localhost:8001 npx vite --host localhost --port 5173`, confirmed via process inspection it resolves to `project_seatpause_ui_a\frontend\...\vite.js`. Backend on port 8001 (Docker) was left running throughout, confirmed healthy (`{"status":"ok"}` from `/health`) both before and after.

| Check | Result |
|---|---|
| `git diff --check` | **PASS** — no whitespace/conflict-marker errors. |
| `npm run build` (`vite build`) | **PASS** — "108 modules transformed", built in ~1.4s, no errors or warnings. |
| Playwright — `flow_header_and_confirmation_states.spec.js` (18 tests total: 13 pre-existing + 5 new Home-header tests, × desktop/mobile where applicable) | **PASS — 17/17 run, 1 intentionally skipped** (the mobile-hamburger test on the desktop project — `test.skip` by design, not a failure). |
| Playwright — `flow_member_reservation_pending.spec.js` (regression) | **PASS — 2/2.** |

Two locator bugs in the new tests themselves were found and fixed while running them (not application bugs): the first draft checked `REGISTER`/`LOGIN`/`LOGOUT` against the `<nav>` element only, but `WixHomeHeader.jsx`'s desktop markup renders those as siblings of `<nav>` inside `<header>` — fixed by widening the assertion scope to the whole `<header>` (desktop) / mobile dialog (already inclusive) via the new `openVisibleHomeHeaderScope()` helper. The LOGOUT test also initially asserted the mobile dialog was still visible immediately after logout, not accounting for the pre-existing `closeMobile()` call in the mobile logout handler — fixed by re-opening the menu before asserting post-logout state on mobile.

## 20. Screenshot Evidence — Kept, Restored, or New

Running `flow_header_and_confirmation_states.spec.js` and `flow_member_reservation_pending.spec.js` this pass regenerated screenshots at fixed, pre-existing paths (both specs always overwrite the same filenames on every run — this is how they were already designed, not a new behavior introduced this round).

**Restored (git-tracked, unrelated to Q90 — reverted to the committed HEAD version via `git checkout --`):**
- `frontend/e2e/screenshots/flow1-desktop-confirmation.png`
- `frontend/e2e/screenshots/flow1-desktop-login.png`
- `frontend/e2e/screenshots/flow1-desktop-reservation-step3.png`
- `frontend/e2e/screenshots/flow1-mobile-confirmation.png`
- `frontend/e2e/screenshots/flow1-mobile-login.png`
- `frontend/e2e/screenshots/flow1-mobile-reservation-step3.png`

These are `flow_member_reservation_pending.spec.js`'s own evidence screenshots. Running that regression spec (required by this round's validation steps) regenerates them as a side effect — restored to the committed version afterward since they carry no Q90/Header/Confirmation-specific information beyond what was already committed, and this round did not intend to update them.

**Kept — new, untracked, directly relevant Q90 evidence:**
- `frontend/e2e/screenshots/flow4-desktop-home-guest-header.png`
- `frontend/e2e/screenshots/flow4-mobile-home-guest-header.png`
- `frontend/e2e/screenshots/flow4-desktop-home-member-header.png`
- `frontend/e2e/screenshots/flow4-mobile-home-member-header.png`

**Kept — new, untracked, from the prior (non-Q90) correction pass, unchanged by this pass:**
- `frontend/e2e/screenshots/flow4-{desktop,mobile}-guest-header.png`
- `frontend/e2e/screenshots/flow4-{desktop,mobile}-member-header.png`
- `frontend/e2e/screenshots/flow4-{desktop,mobile}-guest-confirmation-empty.png`
- `frontend/e2e/screenshots/flow4-{desktop,mobile}-member-confirmation-empty.png`
- `frontend/e2e/screenshots/flow4-{desktop,mobile}-confirmation-expired.png`

None of these were git-tracked before this round (all remain untracked/new relative to `HEAD`), so "restoring" does not apply to them — they are additive evidence, not overwritten committed files. `git clean` was never run; nothing was deleted blindly. `frontend/test-results/` (Playwright's own ephemeral trace/video dump, not evidence) was removed after each run, consistent with the prior pass's convention.

## 21. Confirmation: Backend, Reservation, Waitlist, Package Manifests Untouched (Q90 pass)

- **Backend:** no file under `app/`, `alembic/`, `docker-compose.yml`, `Dockerfile`, or `.env*` was read for editing or modified. Docker backend on port 8001 was never stopped (`/health` returned `{"status":"ok"}` before and after).
- **Reservation components:** `frontend/src/routes/Reservation.jsx` and `frontend/src/components/reservation/*` were not read or modified this pass.
- **Waitlist:** `frontend/src/routes/Waitlist.jsx` and `frontend/src/components/waitlist/*` were not read or modified this pass. Round 2 was not started.
- **Package manifests:** `frontend/package.json` and `frontend/package-lock.json` — confirmed unchanged via `git status --short` after `npm run build` and all Playwright runs.
- **Home page content / sashimi image:** `frontend/src/routes/Home.jsx` was not modified — only the separate header component it renders alongside was touched.

---

## 22. Q90 Re-validation Pass

A follow-up instruction in this session asked to "continue Window A Round 1 and complete the already-approved Q90 decision," describing the prior summary as stale ("explicitly says `WixHomeHeader.jsx` was not modified"). On inspection, `WixHomeHeader.jsx` **was** already modified and intact on disk exactly as described in §14–§18 above (`git status` showed it as `M` at the start of this pass, and its content matched the Option-A implementation verbatim) — no source regression had occurred and no re-implementation was needed. This section records a **fresh, full re-run** of the required validation sequence in this session, confirming the existing implementation still holds.

**Startup check:** `git status --short --branch` at the start of this pass showed the same 4 modified source files and 15 untracked files (report, audit, spec, screenshots) as the end of the prior pass — no drift. `HEAD` unchanged at `1ddc4392796e38ded7148952dba878282606de73`.

**Port/backend check:** `curl http://localhost:5173` → `200` (this worktree's dev server, started in the prior pass, was still running); process inspection re-confirmed the PID resolves to `project_seatpause_ui_a\frontend\...\vite.js`, not a sibling worktree. `curl http://localhost:8001/health` → `{"status":"ok"}` — Docker backend untouched throughout.

| Command | Result |
|---|---|
| `git diff --check` | **PASS** — no whitespace/conflict-marker errors. |
| `cd frontend && npm run build` | **PASS** — "108 modules transformed", built in ~1.4s, no errors or warnings. |
| `npx playwright test tests/e2e/flow_header_and_confirmation_states.spec.js` | **PASS — 17/17 run, 1 intentionally skipped** (mobile-hamburger test, `test.skip` on the desktop project by design — not a failure). |
| `npx playwright test tests/e2e/flow_member_reservation_pending.spec.js` | **PASS — 2/2.** |

No assertion was weakened or removed to obtain these results — the spec file is unchanged from the version described in §18. `frontend/test-results/` was deleted after each run (ephemeral trace/video output, not evidence) and was never staged. The same 6 tracked `flow1-*.png` screenshots were regenerated as a side effect of running the required regression spec and were restored via `git checkout --` afterward, per the same screenshot-hygiene policy as §20 — full list of what remains changed/untracked after this pass is identical to §20 and reproduced here for this pass's record:

**Changed (tracked, intentional, Q90):**
- `frontend/src/components/home/WixHomeHeader.jsx`
- `frontend/src/components/layout/Header.jsx`
- `frontend/src/routes/Confirmation.jsx`
- `frontend/src/components/confirmation/PendingConfirmationView.jsx`

**Restored (tracked, unrelated, reverted to HEAD):**
- `frontend/e2e/screenshots/flow1-desktop-confirmation.png`
- `frontend/e2e/screenshots/flow1-desktop-login.png`
- `frontend/e2e/screenshots/flow1-desktop-reservation-step3.png`
- `frontend/e2e/screenshots/flow1-mobile-confirmation.png`
- `frontend/e2e/screenshots/flow1-mobile-login.png`
- `frontend/e2e/screenshots/flow1-mobile-reservation-step3.png`

**Untracked (kept, evidence):**
- `docs/agents/final_ui_audit_functional_01.md`
- `docs/agents/final_ui_impl_functional_round1.md`
- `frontend/tests/e2e/flow_header_and_confirmation_states.spec.js`
- `frontend/e2e/screenshots/flow4-desktop-confirmation-expired.png`
- `frontend/e2e/screenshots/flow4-desktop-guest-confirmation-empty.png`
- `frontend/e2e/screenshots/flow4-desktop-guest-header.png`
- `frontend/e2e/screenshots/flow4-desktop-home-guest-header.png`
- `frontend/e2e/screenshots/flow4-desktop-home-member-header.png`
- `frontend/e2e/screenshots/flow4-desktop-member-confirmation-empty.png`
- `frontend/e2e/screenshots/flow4-desktop-member-header.png`
- `frontend/e2e/screenshots/flow4-mobile-confirmation-expired.png`
- `frontend/e2e/screenshots/flow4-mobile-guest-confirmation-empty.png`
- `frontend/e2e/screenshots/flow4-mobile-guest-header.png`
- `frontend/e2e/screenshots/flow4-mobile-home-guest-header.png`
- `frontend/e2e/screenshots/flow4-mobile-home-member-header.png`
- `frontend/e2e/screenshots/flow4-mobile-member-confirmation-empty.png`
- `frontend/e2e/screenshots/flow4-mobile-member-header.png`

No commit was created.
