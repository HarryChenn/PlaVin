# Vinyl Player Simulator

[中文](README.md) · English

Play vinyl in your browser. Pick a record, pick a pressing, slide it out of its sleeve, put it on the turntable and drop the needle.

**Try it: https://harrychenn.github.io/Vinyl_Player_Simulator/**

![A walnut turntable playing an orange marbled record](public/share.jpg)

## How it works

| Drag the inner sleeve out to the right | Drag again to slide the record out | Put it on, then drag the needle over it |
| :-: | :-: | :-: |
| ![A cover with its inner sleeve pulled out](docs/step-1.jpg) | ![An inner sleeve with the record pulled out](docs/step-2.jpg) | ![The needle resting on a spinning record](docs/step-3.jpg) |

You work directly on the record and the turntable:

- Drag the cover, inner sleeve or record and it follows your hand. Tap the record to flip it.
- Press the keys on the turntable to start it or change speed, drag the tonearm to drop the needle, and drag the amplifier knob to set the volume.
- Records you save with the heart go up on the wall behind the turntable. Tap one there to play it, or open the record shelf and search.
- To sit back and watch, press play at the bottom left. It goes from the sleeve to the needle drop by itself, then flips sides and changes discs in a set.

The keyboard works too:

| Key | What it does |
| :-- | :-- |
| Space | Do the next step; while playing, lift or lower the needle |
| ← → | Previous or next song |
| ↑ ↓ | Volume |
| 1–9 | Play that song on this side |
| S | Start or stop the platter |
| F | Flip the record |
| / | Start a search on the home page |

## What's in it

**Records.** You can search 4.39 million albums released on vinyl, in 8.6 million pressings, from the [monthly Discogs data release](https://data.discogs.com/). Search by artist, album or song title. Chinese artists can also be found by pinyin.

**Pressings.** Each album lists its pressings with year, country, label, catalog number, size, speed, color and sleeve. Colored, clear, marbled, splattered, picture, shaped and holographic discs are drawn from those notes. Where the data says nothing, the page tells you instead of guessing.

**Sound.** Each song uses the first of these that is available:

1. Your own audio file, or a YouTube link you add.
2. The full song on YouTube, in a small video window beside the turntable. It asks before connecting the first time.
3. A 30-second preview from Apple Music.

"Full songs" on the home page also has 4,000 78s from before mid-1925. Their recordings come from the [Internet Archive](https://archive.org/details/georgeblood) and play in full without YouTube.

![Eight saved records on the wall above a turntable, amplifier and speakers](docs/wall.jpg)

**Rooms and turntables.** Four rooms, each with its own turntable, all worked by their own switches and tonearms. Daylight follows your local time, except in Late night, where it is always evening.

| Oak | Walnut | White | Late night |
| :-: | :-: | :-: | :-: |
| ![Oak](src/ui/rooms/oak.webp) | ![Walnut](src/ui/rooms/walnut.webp) | ![White](src/ui/rooms/white.webp) | ![Late night](src/ui/rooms/night.webp) |
| Slim base, glass platter, straight arm | Walnut plinth, cast deck, rotary switch | Aluminium top, linear arm, one-touch automatic | Direct drive, strobe platter, S-shaped arm |

All four play 33⅓ and 45 rpm. For 78s, a gramophone takes the turntable's place.

**Also.** The interface is in Chinese and English, fits phones, and can be installed as an app. There are no accounts: your shelf, history and added audio stay on your device. You can share your shelf as a link.

## Run it locally

You need Node.js 22.12 or a later 22 release, or Node.js 24.

```bash
npm install
```

```bash
npm run dev
```

Searching, browsing pressings and playing all work at this point. Search goes through MusicBrainz, though, and there is no search by song title and no matched YouTube videos. To get everything the live site has, download the full data once (about 1.1 GB):

```bash
node tools/get-find.mjs
```

Other commands:

| Command | What it does |
| :-- | :-- |
| `npm test` | Unit tests |
| `npm run build` | Downloads the data if needed, checks types and builds to `dist/`, about 1 GB |
| `npm start` | Serves the build on port 8080; set `PORT` to change it |
| `npm run smoke` | Walks through the whole app in a real browser. Build first, and install Playwright globally with Chromium |

## Host it yourself

`dist/` is plain static files, so any static host will do. Keep in mind that it is about 1 GB.

- **GitHub Pages:** in the repository, set Settings → Pages → Source to "GitHub Actions". Every push to the default branch then tests, builds and publishes the site. See `.github/workflows/pages.yml`.
- **Your own server:** use `npm start`. It also forwards Discogs images, so people who add a Discogs token see each pressing's own cover in 3D. On a static host, the album's cover from Apple is used instead.

The token is optional. Each visitor enters their own on the page and it stays in their browser. Never put one in the code or the build.

## Where things are

| Folder | Contents |
| :-- | :-- |
| `src/scene/` | 3D: records, sleeves, turntables, rooms, camera, and the full motion from sleeve to needle drop |
| `src/audio/` | Playback, converting needle position to song time, the YouTube window |
| `src/catalog/` | Search, pressings, reading vinyl colors from text, and each data source |
| `src/ui/` | React interface |
| `src/models/` | Models and baked lighting generated by the Blender scripts; not edited by hand |
| `tools/` | Scripts that generate the catalog, data packs, models and fonts |
| `tests/` | Unit and browser tests |

It is built with TypeScript, React, Three.js and Vite, with no backend and no database. What has been done, why, and what comes next is in [docs/ROADMAP.md](docs/ROADMAP.md) (in Chinese). Each script explains its own use at the top of the file, also in Chinese.

## Sources and rights

- Record data comes from the monthly Discogs data release (CC0) and [MusicBrainz](https://musicbrainz.org/).
- Covers load from Apple, the [Cover Art Archive](https://coverartarchive.org/) and Discogs when you open a page. Previews come from Apple, and full songs play in YouTube's own player. The repository contains no recordings and no real covers.
- The turntables follow a few classic real-world layouts, but their names and badges are fictional and they are not products of any real brand. The audio equipment and rooms are original designs. The record in the pictures here is fictional.
- Licenses for the fonts, libraries and pinyin data are in [licenses.txt](https://harrychenn.github.io/Vinyl_Player_Simulator/licenses.txt) on the site.
- This project is not affiliated with Discogs, MusicBrainz, Apple, YouTube or the Internet Archive.
- The repository has no open-source license yet. If you want to use the code elsewhere, please open an issue and ask first.
