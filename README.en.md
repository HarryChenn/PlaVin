# PlaVin

[中文](README.md) · English

Play vinyl and CDs in your browser. Pick an album and a pressing, slide the record out of its sleeve, put it on the turntable and drop the needle. Or open the case, take out the CD, put it in the player and press play.

**Try it: https://harrychenn.github.io/PlaVin/**

![A walnut turntable playing an orange marbled record](public/share.jpg)

The first time you open the site, you choose vinyl or CD. After that, switch any time in the top bar.

## Playing vinyl

| Drag the inner sleeve out to the right | Drag again to slide the record out | Put it on, then drag the needle over it |
| :-: | :-: | :-: |
| ![A cover with its inner sleeve pulled out](docs/step-1.jpg) | ![An inner sleeve with the record pulled out](docs/step-2.jpg) | ![The needle resting on a spinning record](docs/step-3.jpg) |

You work directly on the record and the turntable:

- Drag the cover, inner sleeve or record and it follows your hand. Tap the record to flip it.
- Press the keys on the turntable to start it or change speed, drag the tonearm to drop the needle, and drag the amplifier knob to set the volume.
- Records you save with the heart go up on the wall behind the turntable. Tap one and it comes off the wall to play, then goes back to its spot. You can also open the record shelf and search.
- Pick a camera angle from live thumbnails: auto, eye level, top, needle, amplifier and speakers, or the whole room (for CDs: display, disc, case, amplifier and speakers, or room). Or drag the scene to look around; on a phone, pinch to zoom and move two fingers to pan, even on the record. If you are still holding the record, it leans against the wall so it does not block the view.
- To sit back and watch, press play at the bottom left. It goes from the sleeve to the needle drop by itself, then flips sides and changes discs in a set.

## Playing CDs

- Drag the case open to the left, drag the disc off its hub, then onto the spot where the player takes it; close in, it snaps into place. The player reads the disc and shows how many tracks it has and how long it is.
- Each player loads its own way. Nudge the drawer and it slides in by itself; press the lid down on the top loaders; the BeoSound 3000 takes the disc upright, behind glass doors that move on their own; on the MUJI player, press the disc onto the spindle and pull the cord down to play.
- Use the keys on the player to play, pause, skip and open it. To change discs, drag the disc out of the player and let go over the case; it goes back in by itself.
- Shuffle, repeat the disc or repeat one track from the track list. Where the real player has these keys, they work too: the CDP-101 and CD100 have repeat keys, and the SL-P1200 has number keys and a dial you turn to search. Tap the display to see the time left instead.
- With the case open, tap the booklet on the left to take it out and turn its pages.
- Jewel cases (slim, standard and multi-disc), digipaks, card sleeves, box sets, Japanese obi strips and the long snap-packs of 8 cm singles follow the listing for that edition. If the Cover Art Archive has scans of it, the back cover, disc and booklet are the real ones. If not, they are drawn from the listing.

The keyboard works too:

| Key | What it does |
| :-- | :-- |
| Space | Do the next step; while playing, lift or lower the needle |
| ← → | Previous or next song |
| ↑ ↓ | Volume |
| 1–9 | Play that song on this side; on a CD, press both digits for tracks from 10 up |
| S | Start or stop the platter |
| F | Flip the record |
| / | Start a search |

## What's in it

**Records.** You can search 4.39 million albums released on vinyl, in 8.6 million pressings, from the [monthly Discogs data release](https://data.discogs.com/). Search by artist, album, song title, label, style (City Pop, Shoegaze) or the catalog number on the sleeve (SHVL 804). Chinese artists can also be found by pinyin. You can put a label and an artist together (blue note coltrane), and add a year or decade to a genre, style or label (jazz 1959, city pop 80s, blue note 1960). Add “soundtrack” or “ost” to a film, series or game (blade runner ost) to see its soundtrack records first. Type the barcode from the back cover to go straight to the pressing you own, or on a phone tap the icon next to the search box and scan it with the camera; the picture never leaves the device (1.03 million pressings have a barcode on file). Pasting a Discogs link into the search box works too. Search for an artist and they show up at the top. Their page lists everything they released on vinyl, split into albums, singles & EPs and collaborations, sortable by year, with the people they worked with and similar artists below.

**Pressings.** Each album lists its pressings with year, country, label, catalog number, size, speed, color and sleeve. When there are many, you can look one up by catalog number, year, country or color. Colored, clear, marbled, splattered, picture, shaped and holographic discs are drawn from those notes, and on records cut from the inside out the needle starts at the inner edge and moves outward. Where the data says nothing, the page tells you instead of guessing.

**CDs.** There are also 3.63 million albums released on CD, in 5.47 million editions, searchable the same way. Your CD collection and history are kept apart from your vinyl.

**Sound.** Each song uses the first of these that is available:

1. Your own audio file, or a YouTube link you add.
2. The full song on YouTube, in a small video window beside the turntable. It asks before connecting the first time.
3. A 30-second preview from Apple Music.

"Full songs" on the home page also has 4,000 78s from before mid-1925. Their recordings come from the [Internet Archive](https://archive.org/details/georgeblood) and play in full without YouTube.

![Eight saved records on the wall above a turntable, amplifier and speakers](docs/wall.jpg)

**Scenes.** Seven places: a living room, a study, a gallery, a listening bar, a wine cellar, a tatami room and a house by the sea. Each has its own turntable, CD player, amplifier and speakers, all modeled on real ones, and you work the turntable and CD player with their own switches, knobs and tonearm. Daylight follows your local time, except in the bar, where it is always evening.

| Living room | Study | Gallery | Listening bar |
| :-: | :-: | :-: | :-: |
| ![Living room](src/ui/rooms/oak.webp) | ![Study](src/ui/rooms/walnut.webp) | ![Gallery](src/ui/rooms/white.webp) | ![Listening bar](src/ui/rooms/night.webp) |
| Rega Planar 3 | Thorens TD 124 II with an SME 3009 arm | B&O Beogram 4000 | Technics SL-1210MK2 |
| Rega Brio · DALI Oberon 1 | Quad 33 + 303 · Acoustic Research AR-3a | B&O Beomaster 1900 · BeoLab 8000 | McIntosh MA6900 · Yamaha NS-10M |

| Wine cellar | Tatami room | Seaside |
| :-: | :-: | :-: |
| ![Wine cellar](src/ui/rooms/brick.webp) | ![Tatami room](src/ui/rooms/tatami.webp) | ![Seaside](src/ui/rooms/pastel.webp) |
| Garrard 301 | Linn Sondek LP12 with an Ittok arm | Pro-Ject Debut EVO 2 |
| Marantz 2270 · JBL L100 Classic | Luxman SQ-N150 · Rogers LS3/5A | Pro-Ject MaiA S3 · KEF LS50 Meta |

For CDs, each scene has a CD player instead:

| Living room | Study | Gallery | Listening bar |
| :-: | :-: | :-: | :-: |
| ![Living room, CD](src/ui/rooms/cd-oak.webp) | ![Study, CD](src/ui/rooms/cd-walnut.webp) | ![Gallery, CD](src/ui/rooms/cd-white.webp) | ![Listening bar, CD](src/ui/rooms/cd-night.webp) |
| Rega Apollo | Philips CD100 | B&O BeoSound 3000 | Technics SL-P1200 |

| Wine cellar | Tatami room | Seaside |
| :-: | :-: | :-: |
| ![Wine cellar, CD](src/ui/rooms/cd-brick.webp) | ![Tatami room, CD](src/ui/rooms/cd-tatami.webp) | ![Seaside, CD](src/ui/rooms/cd-pastel.webp) |
| Sony CDP-101 | MUJI wall-mounted CD player | Sony D-50 |

The turntables work the way the real ones do. The Planar 3 has its switch under the front left corner and changes speed by moving the belt, which happens for you when you change records. The TD 124 starts when you turn its knob to a speed. The Beogram cues and drops its own arm when you press ON. The SL-1210 has START·STOP. The Garrard 301 has its switch on the left and its speed selector on the right. The LP12 and the Debut EVO 2 have a single switch, and the speed is set for you to match the record. The TD 124 and the Garrard 301 also play 78s; in the other scenes a Victor V gramophone takes over for those.

**Also.** The interface is in Chinese and English, fits phones, and can be installed as an app. There are no accounts: your shelf, history and added audio stay on your device. You can share your shelf as a link. If your collection is on Discogs, choose its exported CSV on the Collection page and the vinyl is matched pressing by pressing. With a Discogs token, sleeves and labels use that pressing's own photos; you can swap a wrong sleeve photo and crop out the background.

## Run it locally

You need Node.js 22.12 or a later 22 release, or Node.js 24.

```bash
npm install
```

```bash
npm run dev
```

Searching, browsing pressings and playing all work at this point. Search goes through MusicBrainz, though, and there is no search by song title, label, style or catalog number and no matched YouTube videos. To get everything the live site has, download the full data once (about 1.1 GB):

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
- **Your own server:** use `npm start`, a small server for static files.

The token is optional. Each visitor enters their own on the page and it stays in their browser. Never put one in the code or the build.

## Where things are

| Folder | Contents |
| :-- | :-- |
| `src/cd/` | The CD side: cases, discs, booklets, CD players, and the code that unpacks the CD data |
| `src/scene/` | 3D: records, sleeves, turntables, rooms, camera, and the full motion from sleeve to needle drop |
| `src/audio/` | Playback, converting needle position to song time, the YouTube window |
| `src/catalog/` | Search, pressings, reading vinyl colors from text, and each data source |
| `src/ui/` | React interface |
| `src/models/` | Models and baked lighting generated by the Blender scripts; not edited by hand |
| `tools/` | Scripts that generate the catalog, data packs, models and fonts |
| `tests/` | Unit and browser tests |

It is built with TypeScript, React, Three.js and Vite, with no backend and no database. What has been done, why, and what comes next is in [docs/ROADMAP.md](docs/ROADMAP.md) (in Chinese). Each script explains its own use at the top of the file, also in Chinese. The full data lives in [PlaVin-data](https://github.com/HarryChenn/PlaVin-data); the monthly update steps are in [docs/DATA.md](docs/DATA.md).

## Sources and rights

- Record data comes from the monthly Discogs data release (CC0) and [MusicBrainz](https://musicbrainz.org/).
- Covers load from Apple, the [Cover Art Archive](https://coverartarchive.org/) and Discogs when you open a page. Previews come from Apple, and full songs play in YouTube's own player. The repository contains no recordings and no real covers.
- The turntables were modeled from scratch to the published dimensions of the real ones. The first four and the gramophone were checked against photos, and so was the MUJI CD player. The last three turntables and the other six CD players were built from written descriptions only, so some details may be off. The wooden stand under the MUJI player is our own design. The model names only say which one each is based on. Rega, Thorens, SME, Bang & Olufsen, Technics, Garrard, Linn, Pro-Ject, Victor, Philips, Sony, MUJI, Acoustic Research, DALI, Quad, McIntosh, Yamaha, Marantz, JBL, Luxman, Rogers, KEF and other trademarks belong to their owners, who have no connection with this project. Badges are set in open-source typefaces (Besley and Jost), without the makers' logo artwork. The amplifiers and speakers were built from published dimensions and written descriptions, not photos, so faceplate details may be off. The rooms are original designs, the garden, sea and street outside the windows are painted by code, and the bottles carry no brand names. The record in the pictures here is fictional.
- Licenses for the fonts, libraries and pinyin data are in [licenses.txt](https://harrychenn.github.io/PlaVin/licenses.txt) on the site.
- This project is not affiliated with Discogs, MusicBrainz, Apple, YouTube or the Internet Archive.
- The repository has no open-source license yet. If you want to use the code elsewhere, please open an issue and ask first.
