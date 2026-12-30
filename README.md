# froggy

Every Lúcio voice cut in flake's mashup ["You Broke it Down on the Wrong Beat"](https://www.youtube.com/watch?v=z7cMc0xTSzI), moved onto the beat and laid out on a timeline.

Play the retimed mix or the original, with or without the backing track, and click any cut to hear the game recording it came from. Each dot under the timeline is a syllable: green when it lands within 20 ms of a 16th note, rust when it doesn't. 39% of syllables were on the beat in the original, and 93% are now.

froggy is a static TypeScript site with no runtime dependencies. It talks to no server.

## How the audio was made

- **Backing.** The video uses glue70's "Casin" at its original speed, so the backing is the original track. Subtracting it from the video before running vocal separation left a much cleaner voice to work from.
- **Voice.** Each cut was matched against the game's recordings and rebuilt from them. A few pieces have no match and are separated from the video; they are grey on the timeline.
- **Timing.** Syllables were moved to the 104 BPM grid with Rubber Band, then lightly leveled.

## Usage

```bash
pnpm install
pnpm dev
```

`pnpm lint`, `pnpm test` and `pnpm build` run the checks. Every push to `main` deploys to GitHub Pages.

## Credits

Mashup by [flake](https://www.youtube.com/@flakeboi). ["Casin"](https://soundcloud.com/glue70/casin) by glue70. Lúcio is voiced by Jonny Cruz. The site was inspired by [Joelyeen's Deadlock Splicer](https://joelyeen-deadlock.pages.dev/). The audio was made with [Ultimate Vocal Remover](https://github.com/Anjok07/ultimatevocalremovergui) and [Rubber Band](https://breakfastquay.com/rubberband/).

This is a fan project, not affiliated with or endorsed by Blizzard Entertainment. Overwatch™ is a trademark of Blizzard Entertainment, Inc., in the U.S. and/or other countries. Lúcio, his voice lines and his emblem belong to Blizzard Entertainment.

The [Allo](src/fonts/Allo/OFL.txt) typeface is under the SIL Open Font License.
