# VocabSync

A minimal vocabulary notebook. Words live in a Google Spreadsheet, so the same
list appears on every device. No server of your own, no build step, no fees.

The web app is laid out and behaves like the native iPhone and iPad apps —
everything but their Liquid Glass. Three tabs float along the bottom (along
the top on an iPad-wide window): **List**, **Cards** and **Settings**.

**List** is every word you have, by itself; tap one for its part of speech,
definition and note. The tab is labelled with the order in force (NEW / OLD);
choosing it again flips the order, and holding it down adds a word. Swipe a
word **left** to archive it and **right** (under Archived) to bring it back;
the **All / Archived** control shows the words in circulation or the ones put
aside. With room to spare the chosen word shows beside the list, and **+** (or
⌘N) adds one.

**Cards** is the same words one card at a time, shuffled, a tap turning each
card over. Choosing Cards again goes back to the first card, or from the first
card deals a new deck.

**Settings** holds the Background choice — Default, or Dim for soft greys in
dark mode — the Web App URL and passphrase, and the connection's status.

Every word carries a YouGlish link, for how it is said.

There are no folders. There were, and the column is still in the sheet with
every word's old folder in it — nothing in the app writes to it, and an edit
carries it through untouched, so the record of which subject a word came from
survives even though no screen shows it. `apps-script/MoveFoldersOut.gs` is
what reads it.

## How it fits together

```
Browser  ──►  Apps Script Web App  ──►  Google Spreadsheet
static files       free API layer          the actual data
```

The spreadsheet is the source of truth. The browser keeps a local copy so the
app opens instantly and still works offline, but that copy can be evicted by
the OS at any time and is never treated as authoritative.

## Setup

### 1. Spreadsheet and backend

1. Create a Google Spreadsheet.
2. **Extensions → Apps Script**, and replace the default `Code.gs` with
   [`apps-script/Code.gs`](apps-script/Code.gs).
3. Change `PASSPHRASE` at the top to something long and random — **in the
   Apps Script editor only**. The copy in this repository is public, so the
   real passphrase must never be written into it. Leave the placeholder where
   it is.
4. Run `setup()` once from the editor and approve the permission prompt.
   Run it again after any future update to this file: it adds new columns to
   an existing sheet without disturbing the rows already in it.
5. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy the `/exec` URL.

### 2. Publish the front end

Push this folder to a public GitHub repository and enable **Settings → Pages →
Deploy from a branch**. Nothing needs to be configured or compiled.

### 3. Connect

Open the site. It asks for the Web App URL and the passphrase, verifies them
against the sheet, and stores them on the device.

Afterwards the same sheet is reachable from the control at the top of the
screen, as **Connection**: point the device at a different deployment,
re-enter the passphrase after changing it in `Code.gs`, or disconnect
entirely. Disconnecting clears both values from that device; the words stay in
the spreadsheet.

If the app reports that Apps Script is out of date, the deployment predates a
column the app is already using — a word's known/unknown status, for
instance, gets written nowhere.
Paste the current `Code.gs`, run `setup()`, and deploy a **new version** of the
existing deployment.

Every device does this once. On iOS a page opened in Safari and the same page
launched from the Home Screen have **separate storage**, so each one needs its
own connection.

## Adding it to the iOS Home Screen

Open the site in Safari, tap Share, then **Add to Home Screen**. It then runs
full screen with no browser chrome, and gets its own icon.

Deleting the icon deletes the local cache with it. Nothing is lost — the words
are in the spreadsheet — but the app has to be connected again.

From 768px wide (an iPad, or a Mac window) the layout is the iPad app's: the
list and the chosen word side by side, the tab bar at the top, and the add and
edit sheets centred. The switch is the `min-width: 768px` media query in
`css/app.css`.

## What is in the sheet

One row per word, in a tab called `Words`:

| Column | Field | Notes |
|---|---|---|
| A | `id` | UUID, generated server-side |
| B | `word` | |
| C | `pos` | Verb / Adj / Adv / Noun / Idiom / Expression / Acronym |
| D | `definition` | |
| E | `note` | |
| F | `createdAt` | ISO 8601 |
| G | `updatedAt` | ISO 8601 |
| H | `color` | `default` or one of fifteen hues; see below |
| I | `folder` | Folder name, or blank for unsorted |
| J | `archivedFrom` | The folder a word was archived out of |
| K | `status` | `unknown` for a labelled word, else blank |
| L | `reviews` | Answers given about this word, ever |
| M | `streak` | Right answers in a row |
| N | `labelStreak` | Right answers in a row since the label went on |
| O | `gap` | Answers to wait before asking again |
| P | `ease` | How fast the gap grows for this word |
| Q | `dueTick` | The answer count at which it is due again |
| R | `archived` | `1` for an archived word, else blank |
| S | `lapses` | Answers missed about this word, ever |

`color` is one of sixteen keys — `default` plus fifteen hues. The key is what
is stored, never a hex value, so the same word picks the shade pitched for the
device's current theme.

New fields are always appended on the right. Inserting one in the middle would
shift every existing row's data into the wrong column.

A second tab, `Folders`, is the register of folder names — `id`, `name`,
`createdAt` and a `photo` column left over from an earlier version that nothing
reads. Words point at their folder by **name**, which keeps the sheet readable
by eye; renaming a folder rewrites the column, and deleting one blanks it, so
the words survive as **Unsorted**.

Running `setup()` again after an update appends any missing header to an
existing sheet without touching a row; words saved before a column existed read
back with its default — no colour, no label, nothing asked yet. It also clears
the `known` status a previous version wrote, which no longer means anything.

**Archiving.** `archived` is a column of its own rather than a value of
`status`. Archiving never touches `folder`: restoring a word just clears the
flag and it reappears where it always was. `archivedFrom` records that folder anyway, for the one case the folder
column cannot cover — the folder being deleted while the word is away.

Swiping left archives, swiping right restores, and only the swipe that would
change something is offered. Archiving by swipe asks first, because it takes
a word off the list and the cards at once; restoring does not, because it only
undoes that. Archive in a word's own view does not ask — it was chosen there,
on purpose. Archived is grey rather than red throughout: putting a word aside
is housekeeping, not a verdict on it.

None of this waits on the sheet. The change is applied locally and committed
before it is sent, so the row has already gone by the time the request leaves
— and the next word can be swiped straight away, with several changes on their
way at once. A dimmed row is one the sheet has not confirmed yet; the only
thing still waited on is the confirmation itself, since two of those would be
two dialogs over each other. Adding and editing work the same way: the sheet
goes down at once and the word is saved behind it.

Changes that overlap are settled by which was made last, not by which is
answered first. Each request supersedes whatever was outstanding for that
word, and a reply that has been superseded is dropped: it describes a state
the app has already moved past. The same token stops a late reply putting back
a word that has since been deleted.

**The quiz columns.** There is no quiz any more. `status`, `reviews`, `streak`,
`labelStreak`, `gap`, `ease`, `dueTick` and `lapses` stay in the sheet, and an
edit carries them through untouched, but nothing in the app reads or writes
them.

**The keyboard.** On the cards, Space or Enter turns the card on screen and
turns it back, and the arrow keys move through the deck. ⇧⌘R deals a new deck
and ⌘N adds a word in the wide layout.

The colour changes the word's own type only — never the definition, the note,
or the part-of-speech badge — and the stored value is the key rather than a hex
code, so the same word picks the right shade in light and dark.

## Updating the code

After changing any file, bump `CACHE_VERSION` in [`sw.js`](sw.js) before
pushing. Without that, devices keep serving the old version out of cache
forever.

The worker updates itself: on the next visit it caches the new shell, takes
over, and the page reloads once. There is nothing to accept.

Two rules in `sw.js` exist because breaking either one bricks the app:

- **The page and its modules must come from one cache generation.** Serving
  fresh HTML from the network while the scripts still come from the previous
  cache pairs new markup with old code, and the old code reaches for elements
  that no longer exist.
- **The updater must survive a broken release.** `start()` in
  [`js/app.js`](js/app.js) registers the worker outside the try/catch that
  wraps the interface, so the code that fetches the fix is never the code that
  just crashed.

To change `Code.gs`: **Deploy → Manage deployments →** edit the existing entry
→ Version: **New version**. That keeps the same URL. Picking "New deployment"
mints a different URL and every device would need reconnecting.

## What you should know about the security model

The deployment is published as "Anyone", which is the only setting that lets a
static page reach it. Apps Script cannot read request headers, so restricting
by domain is impossible. **The passphrase is the only thing protecting the
sheet.** Make it long, and do not put anything sensitive in there.

Leaving `DEFAULT_API_URL` empty in [`js/config.js`](js/config.js) is
deliberate: the deployment URL then never appears in the public repository at
all. Filling it in trades that for one less field during setup.

## Files

| Path | Purpose |
|---|---|
| `index.html` | Markup. No inline styles or scripts. |
| `css/app.css` | Every style: tokens, light / dark / Dim, layout, components, motion. |
| `js/config.js` | Constants. |
| `js/storage.js` | Guarded localStorage wrapper. |
| `js/auth.js` | Device-local credentials. |
| `js/api.js` | Transport to Apps Script. |
| `js/store.js` | State, cache, offline outbox. |
| `js/dialog.js` | Animated open/close for `<dialog>`. |
| `js/swipe.js` | Swipe a sheet down to dismiss it. |
| `js/scroll-lock.js` | Freezes the screen behind an open dialog. |
| `js/confirm.js` | Confirmation action sheet. |
| `js/icons.js` | The SF Symbol look-alikes, as inline SVG. |
| `js/theme.js` | Default / Dim background. |
| `js/toast.js` | Transient messages. |
| `js/sort.js` | List ordering: New–Old and Old–New, flipped from the tab. |
| `js/links.js` | The YouGlish link. |
| `js/view.js` | All / Archived, the tab on show, and the wide layout. |
| `js/list.js` | The word list. |
| `js/cards.js` | Cards, shuffled; tap to turn one over. |
| `js/swipe-row.js` | Drag a word left to archive it, right to restore it. |
| `js/detail.js` | A word's own view: the sheet, or the pane beside the list. |
| `js/form.js` | Add / edit sheet. |
| `js/settings.js` | Settings tab and the first-run connection screen. |
| `js/install-hint.js` | iOS Add-to-Home-Screen nudge. |
| `js/app.js` | Bootstrap and wiring. |
| `sw.js` | Offline shell. Bump `CACHE_VERSION` on release. |
| `manifest.json` | PWA metadata. |
| `icons/icon.svg` | Source of the mark. |
| `apps-script/Code.gs` | Backend. Not served — paste into Apps Script. |

## Replacing the icon

`icons/icon.svg` is the source, and matches the native app's
`VocabSync/AppIcon.icon` (same green, same glyph) without its Liquid Glass.
iOS ignores SVG for Home Screen icons, so PNGs at 180, 192 and 512 px are also
required. Any converter works; keep the same
filenames and the background opaque, since iOS applies its own rounded mask.

## Running it locally

```
python3 -m http.server 8765
```

Then open `http://localhost:8765`. Modules and service workers need a real
origin, so opening `index.html` from the file system will not work.
