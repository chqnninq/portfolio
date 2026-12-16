# portfolio

My personal portfolio 

Site files live in [`portfolio-main/`](portfolio-main/).

## Pages

| File | Route | What it is |
| --- | --- | --- |
| `index.html` | `/` | Homepage — intro |
| `portfolio.html` | `/portfolio.html` | **Portfolio** — experience list and project tiles (linked as "Portfolio" in the nav) |
| `portfolio/*.html` | `/portfolio/<slug>.html` | One page per project, opened from its tile on the Portfolio page |
| `contact.html` | `/contact.html` | Email and social links |
| `writings.html` | `/writings.html` | **Writings** — blog index, linked from the footer next to LinkedIn and X |
| `writings/*.html` | `/writings/<slug>.html` | One page per post. Start from [`templates/writing-post.html`](templates/writing-post.html), then add a line to `writings.html` |

The old Resume page is archived in [`archive/resume.html`](archive/resume.html), outside the deployed folder.
To restore it, move it back into `portfolio-main/` and re-add the `Resume` link to each page's nav.

## Assets

- `styles.css` — the whole design system. Light and dark themes, keyed off `<html data-theme>`.
- `theme.js` + the small inline script in each page's `<head>` — the light/dark switch in the top right. The inline script applies the saved choice (or the system setting) before the page draws; `theme.js` handles clicks and saves the choice in `localStorage`. New pages need both, plus the `.theme-toggle` button markup (copy from any page).
- `images/` — project photography used on the Portfolio page.
- `hover-video.js` — videos marked `data-hover-play` (e.g. the Colare tile) rest on their final frame and play from the start while hovered. Give each one a `poster` (its last frame) and `muted playsinline`.
- Fade-in — on every page load, elements with class `reveal` and `style="--i:N"` fade in one after another (100 ms apart); the top bar stays put. Give new pages' content blocks the same class and numbering.
- `music.js` + the `.music` block at the top of each page — the song player in the top left. It links to the track on Spotify and plays Spotify's 30-second preview (`data-preview`). To change the song, edit the link, title, artist and `data-preview` URL in each page.
- `chess-banner.js` + the `.chess-banner` block on the homepage — the dot-matrix chessboard behind the profile photo and name. It replays the finish of the Immortal Game (Anderssen v Kieseritzky, 1851) showing the top three ranks of the board, from 20…Na6 to 23. Be7#, then loops. The game's name, in the board's bottom-right corner (above the board on phones), links to its Wikipedia page. Timings are the constants at the top of the file. It pauses when scrolled out of view and shows the final position as a still with reduced motion.
- `cursor-light.js` — the cursor light on every page: a faint grid of square dots, like the chessboard's, appears around the mouse pointer (mouse and trackpad only). The look is under "Cursor light" in `styles.css`. New pages need the script tag (copy from any page).
- Footer — LinkedIn and X are shown as logos (inline SVG in each page's footer), with Writings on the right.
- `fonts/inter-latin.woff2` — Inter, self-hosted and preloaded on every page so text never draws in a fallback font first.
- `public/profile.jpg`, `favicon.png` — portrait and favicon.
- `CNAME` — custom domain (`channingchen.me`).

## Conventions

- Content width is set by two variables in `styles.css`: `--measure` (text) and `--container` (page/images).
- Project images go full container width. Add `project-figure--narrow` to a `<figure>` for low-resolution
  images so they don't get upscaled.
