# Art assets

All of the app's artwork is plain PNG files in **`public/art/`**. To change a picture, draw a new one, save it with the **same file name** in the same folder, and it shows up everywhere that picture is used. No code changes needed.

Check it locally with `npm run dev`, or the `demo` preview. Then commit and push as usual. After deploying, installed apps pick up new art the next time they're reopened.

## Rules for every file

- **PNG with a transparent background**, except where the table says otherwise.
- **Keep the size and shape listed below.** Bigger is fine if the shape (aspect ratio) is the same; smaller looks blurry on the iPad and Fold.
- Sizes are about **3× how big the picture appears on screen**, so it stays sharp on high-density screens.
- **Style:** flat colours, ink outlines around 3 px at 1× (the "sticker" look), and the app palette below. These are guidelines, not rules.
- Keep files small: under about 100 kB each. Run PNGs through a compressor (TinyPNG, Squoosh) if they're bigger. Every file is downloaded once and kept for offline use.

### Palette

| Name | Hex | Used for |
|---|---|---|
| Ink | `#2a2a2e` | outlines, text |
| Charcoal | `#3f3e45` | primary accent, icon background |
| Paper | `#f5f4f1` | page background |
| Pink | `#c9908f` | hearts, bowls, highlights |
| Mint | `#86a897` | secondary accent |
| Sun | `#d6b874` | sparkles, tape |
| Sky | `#8fa5ba` | cool accent |
| Tangerine | `#c69c7e` | warm accent |

## The files

### Illustrations: `public/art/illustrations/`

These are shown in empty lists, errors and page headers, at about 160×120 on screen.

| File | Size (px) | Where it appears |
|---|---|---|
| `popcorn.png` | 480×360 | Watchlist is empty, or no match for the filters |
| `ticket.png` | 480×360 | Watched / Finished is empty, or no match |
| `search.png` | 480×360 | Watch search: nothing found; Trending: nothing trending |
| `dice.png` | 480×360 | Random picker with nothing to pick from |
| `cloud.png` | 480×360 | Offline, or a search or detail that failed to load |
| `bowl.png` | 480×360 | Food places header, empty lists, places with no photo |
| `jar.png` | 480×360 | Date ideas header, empty lists, the top of every idea's detail |
| `checklist.png` | 480×360 | Tasks header, empty lists, the top of every task's detail |
| `calendar.png` | 480×360 | Calendar header, empty Upcoming list, the top of every event's detail |
| `renovation.png` | 480×360 | Renovation header, empty state, the top of every item's detail |
| `receipt.png` | 480×360 | Expenses header and empty state |
| `piggy.png` | 480×360 | Budgets header and empty states |
| `album.png` | 480×360 | Memories header, empty states, memories without photos, the On this day card |
| `clapper.png` | 360×300 | Watch page header (top right) |

Leave some empty space around the drawing. The current art keeps a soft shadow ellipse at the bottom; that's optional.

### Avatars: `public/art/avatars/`

`cat.png`, `frog.png`, `fox.png`, `bunny.png`, `bear.png`, `ghost.png`, each **128×128**.

- They're shown from 20 to 64 px, as rounded squares (the app rounds the corners by 25%), so a background colour that fills the square works best. Transparent also works.
- The current ones are pixel art on a 16×16 grid (each pixel is 8×8 px in the file). If you draw pixel art, draw it at 16×16 and scale it up **8× with "nearest neighbour"**, with no smoothing, so the edges stay crisp.
- The names in the avatar picker (Cat, Frog…) are in `src/components/PixelAvatar.tsx`. Adding a **new** avatar means adding a line there too.

### Decorations: `public/art/decor/`

Small scrapbook stickers placed around the Home header and the sign-in card.

| File | Size (px) | Notes |
|---|---|---|
| `sparkle.png` | 96×96 | gold sparkle (Home, sign-in, picker) |
| `sparkle-pink.png` | 96×96 | second sparkle in the random picker |
| `heart.png` | 96×96 | Home and sign-in |
| `pixel-star.png` | 80×80 | pixel art, shown with crisp scaling. Draw at 5×5 and scale 16× (nearest neighbour), or just draw at 80×80 |
| `tape.png` | 288×78 | washi tape across the top of the Home card and sign-in card (shown at 96×26). Semi-transparent is nice |
| `tape-mint.png` | 288×78 | the same, in mint, on the create/join household screen |

### Logo and app icon: `public/art/`

| File | Size (px) | Notes |
|---|---|---|
| `logo.png` | 256×256 | The mark next to "Our Space" in the top bar, sidebar and sign-in. Rounded tile, transparent corners. Also used for the browser-tab favicon. |
| `app-icon.png` | 1024×1024 | **Square, no transparency, no rounded corners**, since phones round the corners themselves. Keep the important part inside the middle ~80%. Android may crop it to a circle. |

After replacing either of these, run:

```powershell
npm run icons
```

That rebuilds `public/icons/` (192, 512, maskable 512, Apple 180) and `public/favicon.png` from them. Commit those generated files too. Phones that already installed the app may keep the old home-screen icon until it's removed and reinstalled; that's a phone limitation.

### Texture: `public/art/textures/`

| File | Size (px) | Notes |
|---|---|---|
| `paper-grain.png` | 160×160 | Tiled behind every page. Must **tile seamlessly** and be **very faint**: almost transparent, about 2–5% opacity noise. A strong texture makes text hard to read. |

## Things that are not image files

- **Interface icons** (home, search, bookmark, pencil…) come from the Lucide icon library. They're a matched set of 40+ icons, so they aren't meant to be redrawn one by one.
- **Tier badges** (S–D) are coloured squares with a letter, drawn with CSS. The colours are in `src/lib/tiers.ts`. Making them images would need a small code change; ask for it if you want hand-drawn badges.
- **Loading animation** (three bouncing kernels) is CSS.
- **Posters** come from TMDB. **Demo photos** for Food places are generated placeholders that only appear in demo mode.

## The original drawings

The current PNGs were drawn in code: `src/art-source/`, listed in `src/art-source/index.tsx`.

```powershell
npm run art
```

This command renders any **missing** PNG from those originals, so deleting a file and running it brings the original back. Files you've replaced are never touched, unless you add `-- --force`, which resets **all** art to the originals.
