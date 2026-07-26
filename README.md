# CalcLane

**Open-source Standard and Scientific calculator.**

CalcLane is a [Talocode](https://github.com/talocode) product: self-hostable, local-first, and built for real use — not a locked-in demo.

Inspired by the architecture of [Windows Calculator](https://github.com/microsoft/calculator) (engine separate from UI), rewritten as a zero-dependency browser app you can run yourself.

> **v0.1** — Standard + Scientific modes, history, memory, keyboard. No native installers yet.

---

## Principles (Talocode)

- **Open-source first** — MIT, run it yourself
- **Simple before complex** — no build step required
- **Useful before impressive** — keyboard, memory, history that stick
- **Local-first** — history stays in your browser (`localStorage`)

---

## Quick start

```bash
cd calclane
npm test          # engine tests (Node only, no install)
npm start         # static server on http://localhost:4173
```

Or open with any static file server that serves ES modules:

```bash
npx serve .
# or: python -m http.server 4173
```

Then open the printed URL and use **Standard** or **Scientific**.

---

## Features

| Area | Support |
|------|---------|
| **Standard** | Immediate evaluation (like Windows Standard mode) |
| **Scientific** | Operator precedence, parentheses, trig, log, powers |
| **Memory** | MC, MR, M+, M−, MS |
| **History** | Last 50 results, click to reuse, persisted locally |
| **Keyboard** | Digits, `+ − * /`, Enter, Esc, Backspace, `()` |

### Modes

- **Standard** — `2 + 3 × 4` evaluates left-to-right as operations are entered (`20`)
- **Scientific** — same expression respects precedence (`14`); supports `sin/cos/tan`, `log/ln`, `xʸ`, `n!`, `π`, `e`, DEG/RAD/GRAD

---

## Architecture

```
src/
  engine/     # pure model — no DOM (CalcEngine + math helpers)
  ui/         # view + input wiring
  main.js     # entry
  style.css
```

Same idea as Microsoft Calculator’s layers:

| Layer | CalcLane | Windows Calculator |
|-------|----------|--------------------|
| Model | `src/engine` | CalcManager / RatPack |
| View | `src/ui` + HTML/CSS | XAML UWP |
| Entry | `main.js` | App.xaml |

Commands go in; state comes out. The engine is unit-tested without a browser.

---

## Tests

```bash
npm test
# equivalent: node --test src/engine/engine.test.js
```

---

## Talocode ecosystem

Part of **[Talocode](https://github.com/talocode)** — open-source infrastructure for AI-native work.

| Project | What it is |
|---------|------------|
| [Codra](https://github.com/talocode/codra) | Local-first agentic coding |
| [Tera](https://github.com/talocode/tera) | AI learning companion |
| [Stacklane](https://github.com/talocode/stacklane) | Cloud control plane |
| [WorkLane](https://github.com/talocode/worklane) | Workflow engine |
| [InvoiceLane](https://github.com/talocode/invoicelane) | Invoice / receipt intelligence |
| **CalcLane** (this repo) | Open calculator |

More: [github.com/talocode](https://github.com/talocode) · [talocode.site](https://talocode.site) · [docs.talocode.site](https://docs.talocode.site)

---

## Roadmap (ideas)

- Programmer mode (hex / bin / bit ops)
- Unit converter
- Optional `@talocode/calclane` engine package for agents
- Hosted demo on Talocode Cloud (static; no lock-in)

---

## License

MIT

## Support

Open-source Talocode products are built for builders.

Sponsor: [https://github.com/sponsors/Abdulmuiz44](https://github.com/sponsors/Abdulmuiz44)
