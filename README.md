# Ink Brawl

[![test](https://github.com/rachanabalot261/ink-brawl/actions/workflows/test.yml/badge.svg)](https://github.com/rachanabalot261/ink-brawl/actions/workflows/test.yml)

Ink Brawl is a stick-figure fighting game for Windows: the fight starts on a sheet of paper, and with F9 it breaks out
onto your real desktop.

![Two computer players fight on paper](docs/fight.gif)

- **Your windows are the arena.** On the desktop the fighters stand on the edges of the open windows. They ride along
  when you move a window and fall when you close it.
- **Words and icons join the fight.** The game finds them on the screen by their shape. Fighters stand on them, tear them
  off, throw them and cut them in two. This is only drawn on top: nothing happens to the real windows.
- **One player, two players, or watch.** The computer player has three levels.
- **Nine weapons and five kinds of energy**, from fists and a katana to a cannon and a tank.
- **Everything is made in code:** drawings, movement, weather, outfits and sounds. The game has no image or sound files and
  uses no game library.

![The fight on a test desktop](docs/desktop.png)

*This is a test desktop with invented windows and text. The words and icons that the game has found are marked in blue.*

## Run it

You need Windows 10 or 11, Git and [Node.js](https://nodejs.org) 22.12 or newer. The first start downloads Electron.

```
git clone https://github.com/rachanabalot261/ink-brawl.git
cd ink-brawl
npm install
npm start
```

Without Node.js: open the latest run of the
[workflow](https://github.com/rachanabalot261/ink-brawl/actions/workflows/test.yml). Under "Artifacts" it has a zip with the
finished game (GitHub asks you to log in for it). Unpack it and start `Ink Brawl.exe`. The program is not signed, so Windows
may show a warning first.

|                                         | Player 1      | Player 2   |
| --------------------------------------- | ------------- | ---------- |
| Move, jump, block                       | A D, W, S     | arrow keys |
| Attack, heavy attack                    | F, G          | , and .    |
| Energy: tap for a ball, hold for a beam | H             | /          |
| Next weapon                             | Q (or 1 to 9) | L          |
| Rope, dash                              | E, Space      | K, Enter   |
| Desktop: grab a word, throw it          | R             | J          |

F9 breaks out to the desktop. F9 or Esc goes back to the paper, and there Esc pauses. The mouse drags words, icons and
fighters. The button "Controls" in the menu shows all keys.

## How it works

```mermaid
flowchart LR
  helper["helper.ps1, a PowerShell process<br>rectangles of the open windows"] --> main
  main["main.js, helper.js: main process<br>window, F9 key"] --> world
  subgraph page ["Page, without access to Node.js"]
    grab["grab-worker.js<br>copies the picture of the screen"] --> live["live.js<br>words to stand on, tear off, throw"]
    finder["finder.js<br>finds words and icons"] --> live
    live --> world["world.js<br>arena and rules, 120 steps per second"]
    ai["ai.js<br>computer player"] --> world
    fighter["fighter.js, arsenal.js, hang.js<br>moves, weapons, energy"] --> world
    world --> game["game.js<br>clock, keys, menu, drawing"]
  end
```

**Windows.** `helper.ps1` is a small PowerShell script. It asks Windows for the rectangles of the open windows (Win32
functions `EnumWindows` and `DwmGetWindowAttribute`) and prints them as numbers when something changes. The top edges become
platforms. An edge behind another window does not count.

**Words.** `finder.js` gets the picture of the screen as an array of pixels:

1. The picture is divided into tiles of 32 x 32 pixels. The most common colour of a tile is its background.
2. An area of one colour that is smaller than 160 pixels is an icon or a button, not a background. Its tiles get the
   colour around it.
3. Pixels that differ from the background are ink. Ink that touches, or nearly touches, is joined into one shape (connected
   components with union-find).
4. Shapes with the size of a word or an icon are kept.

This is too much work for one frame, so the finder is a generator function: it pauses after every few rows, and the game
gives it 3.5 ms per frame.

**Computer player.** `ai.js` presses the same keys as a person. The level sets how often it decides (about every 0.42,
0.24 or 0.12 s), and how often it attacks and defends.

**What it sees.** The game takes a picture of the screen only while the fight is on the desktop. The picture stays in
memory; nothing is saved or sent. "Use my screen: off" in the menu switches this off, and then only the windows count. The
helper reads the position, size, type, state and process number of a window and the length of its title, but never the title
or what is in the window. It ends with the game.

## Tests and results

```
npm test            the rules, the computer player and the word finder, without a window
npm run test:app    opens the real game hidden, plays it with keys and mouse, and checks the window settings
npm run bench       measures the times below, also hidden and on the test desktop
```

`npm test` runs 59 tests. They load the same files as the game, but open no window. Some examples:

- In drawn test pictures the words and icons are found with their exact boxes (within one pixel when the screen scale is
  125 or 150 %).
- A jab takes 4 points and only when it reaches the other fighter; blocking lets 12 % through; a sword sends a bullet back.
- A fighter stands on a window, rides along when it moves, and falls when it closes.
- The same random seed gives the same fight twice.
- In 10,000 steps, on paper and on a desktop with moving windows, nobody leaves the arena and no number becomes NaN.
- The Hard computer player beats Easy in at least 9 of 12 rounds.

GitHub Actions runs `npm test` and `npm run test:app` on every push and makes the Windows version (`npm run package`).

Results of `npm run bench` for a page of 1920 x 1080, on a laptop (Intel Core i5-13500H, Windows 11, Electron 45.8.1) while
other programs kept more than half of the processor busy:

|                                                       | median  | 99 % are below |
| ----------------------------------------------------- | ------- | -------------- |
| word finder, its part of one frame                    | 4.3 ms  | 12.5 ms        |
| one frame of the game on paper, JavaScript only       | 4.2 ms  | 17.6 ms        |
| one frame of the game on the desktop, JavaScript only | 11.3 ms | 37.5 ms        |

A whole picture takes the finder 182 ms, spread over 37 frames (median). When the computer is busier, its part of a frame
stays about the same (5.0 ms in the busiest run) and it needs more frames instead (63). At 60 frames per second a frame has
16.7 ms, so on a busy computer some frames come late.

The pictures at the top come from the game too: `npm run pictures` records them, and `tools/make_pictures.py` puts them
together (needs Python with Pillow).

## Limits

- Windows only (tested on Windows 11), and only on the main screen.
- The finder sees shapes and reads no text. In large headlines the gaps between letters are wide, so a word falls apart
  into pieces.
- While the fight is on the desktop, screenshots and recordings do not show the game. It hides itself so that it does not
  find its own drawings. With "Use my screen: off" it does not need to hide.
- F9 belongs to the game while it runs.
- No gamepad, no network play.
- The tests never look at a real screen. The desktop mode is tested on an invented one.

## How it was made

Built in December 2026 with an AI assistant (Claude) as pair programmer.

## Licence

MIT, see [LICENSE](LICENSE). The zip also contains [Electron](https://github.com/electron/electron) (MIT) with its licence
files.
