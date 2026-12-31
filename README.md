# MLS chapter 1, taught interactively

![A robot hand reaching for a glass](media/stills/hero.webp)

**[Open the course](https://stardustmodulator.github.io/mls-chapter-1/)**

This is a free 3D course on the ideas in chapter 1 of *A Mathematical Introduction to Robotic Manipulation* by Richard M. Murray, Zexiang Li and S. Shankar Sastry (MLS for short). It starts from zero and is built around one question: how do you teach a machine to hold a glass?

- **Main path:** 16 short lessons that cover the whole chapter.
- **Go deeper:** 14 optional lessons that look ahead to chapters 2 to 9.
- **In every lesson:** guess first, move the thing yourself, see why it works, then answer from memory.
- **Also inside:** three short films made in Blender, spoken narration and spaced review.

Your progress is saved only in your own browser.

## Run it on your computer

Download this repository and open `docs/index.html`. It works offline.

To rebuild it from source:

```bash
npm install
npm run build
```

| Folder | What it holds |
| --- | --- |
| `docs/` | the finished site, which GitHub Pages serves |
| `src/` | lessons and the engine that runs them |
| `media/` | films, narration and pictures |
| `film/` | Blender scripts for the films |
| `tools/` | scripts for testing and narration |

## About the book

This is an unofficial study companion. It is not made or endorsed by the book's authors or publisher, and it does not contain the book. The explanations are written in new words, so read it alongside the original.

The course was built with Claude Code. The narration is a synthetic voice. Licences for the libraries and font are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
