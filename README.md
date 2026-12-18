# portfolio

My personal portfolio 

Site files live in [`portfolio-main/`](portfolio-main/).

## Pages

| File | Route | What it is |
| --- | --- | --- |
| `index.html` | `/` | Homepage — intro |
| `portfolio.html` | `/portfolio.html` | **Portfolio** — experience list and project tiles (linked as "Portfolio" in the nav) |
| `portfolio/*.html` | `/portfolio/<slug>.html` | One page per project, opened from its tile on the Portfolio page |

The old Resume page is archived in [`archive/resume.html`](archive/resume.html), outside the deployed folder.
To restore it, move it back into `portfolio-main/` and re-add the `Resume` link to each page's nav.

## Assets

- `styles.css` — the whole design system. Light and dark themes, keyed off `<html data-theme>`.
- `theme.js` + the small inline script in each page's `<head>` — the light/dark switch in the top right. The inline script applies the saved choice (or the system setting) before the page draws; `theme.js` handles clicks and saves the choice in `localStorage`. New pages need both, plus the `.theme-toggle` button markup (copy from any page).
- `images/` — project photography used on the Portfolio page.
- `hover-video.js` — videos marked `data-hover-play` (e.g. the Colare tile) rest on their final frame and play from the start while hovered. Give each one a `poster` (its last frame) and `muted playsinline`.
- Fade-in — on every page load, elements with class `reveal` and `style="--i:N"` fade in one after another (100 ms apart); the top bar stays put. Give new pages' content blocks the same class and numbering.
- `music.js` + the `.music` block at the top of each page — the song player in the top left. It links to the track on Spotify and plays Spotify's 30-second preview (`data-preview`). To change the song, edit the link, title, artist and `data-preview` URL in each page.
- `chess-board.js` — the dot-matrix chessboards. Each page picks a game with `data-chess` on the board's wrapper; the games and their settings are in `GAMES` at the top of the file.
  - Homepage (`data-chess="immortal"`, the `.chess-banner` block): the board behind the profile photo and name. It replays the finish of the Immortal Game (Anderssen v Kieseritzky, 1851), showing the top four ranks, from 20. Ke2 to 23. Be7#, then loops. The board runs a little past the fourth rank and fades out at the bottom and the left edge; the canvas's background fades there too (a CSS mask in `styles.css`), so the cursor light blends in with no hard line. The game's name, in the board's bottom-right corner (above the board on phones), links to its Wikipedia page.
  - 404 page (`data-chess="swindle"`, the `.chess-board` block): the full board plays Evans v Reshevsky, 1963 (the "Swindle of the Century") from 47...Re2+ into stalemate after 50...Kxg7. The white king pulses, and the game doesn't loop. The board shrinks so the whole page fits in the window without scrolling.
  - Both pause when scrolled out of view and show the final position as a still with reduced motion.
- `404.html` — GitHub Pages serves it for any missing URL, so it uses absolute paths (`/styles.css`, `/theme.js`, ...).
- Homepage layout: on desktop the homepage fits on one screen and doesn't scroll. The footer sits at the bottom of the window, and windows 760-900px tall get tighter spacing. Phones, and windows under 760px tall, scroll as normal. This is the "Homepage on desktop" section at the end of `styles.css`; it uses `<body class="page-home">`.
- Portfolio layout: on desktop the portfolio page also fits on one screen and doesn't scroll. It has less space under the header, and the footer sits at the bottom of the window. The project grid takes the remaining height: on shorter windows the tiles get shorter and the images crop a little. Phones, and windows under 600px tall, scroll as normal. This is the "Portfolio page on desktop" section at the end of `styles.css`; it uses `<body class="page-portfolio">`. If you add a third row of tiles, update `--pf-chrome` and the row count there.
- Writings is archived: `writings.html` and its posts are in `archive/` (outside `portfolio-main/`, so they aren't published), and the footer link is removed. To bring it back, move them back into `portfolio-main/` and re-add `<a href="/writings.html">Writings</a>` to each page's footer. `templates/writing-post.html` is still there for new posts.
- `email-copy.js` — the homepage's "Book a call" and "Email" buttons sit under the name. Hovering "Email" shows the address in a small label underneath with "Click to copy". Clicking copies it: the icon turns into a tick, and the button and label say "Copied" for two seconds. The button never changes size, and there's no pop-up or mail app. Without JavaScript the button is a plain mailto: link. The address is in `index.html` (`data-email` and the label text).
- Theme switch: `theme.js` cross-fades the whole page between light and dark (0.3s; "Theme fade" in `styles.css`). Browsers without view transitions, and visitors with reduced motion on, switch instantly.
- `cursor-light.js` — the cursor light on every page: a faint grid of square dots, like the chessboard's, appears around the mouse pointer (mouse and trackpad only). The look is under "Cursor light" in `styles.css`. New pages need the script tag (copy from any page).
- Footer — LinkedIn and X are shown as logos (inline SVG in each page's footer), with Writings on the right.
- `fonts/` — IBM Plex Sans (`plex-sans.woff2`, all text; preloaded on every page so text never draws in a fallback font first) and IBM Plex Mono (`plex-mono-400/500.woff2`, small labels: years, captions, project meta lines, the homepage buttons). Both are self-hosted; the licence is `IBM-Plex-LICENSE.txt`.
- `public/profile.jpg`, `favicon.png` — portrait and favicon.
- `CNAME` — custom domain (`channingchen.me`).

## Conventions

- Content width is set by two variables in `styles.css`: `--measure` (text) and `--container` (page/images).
- Project images go full container width. Add `project-figure--narrow` to a `<figure>` for low-resolution
  images so they don't get upscaled.
