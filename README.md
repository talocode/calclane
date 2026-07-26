# CalcLane

**Open-source Standard and Scientific calculator.**

CalcLane is a [Talocode](https://github.com/talocode) product: self-hostable, local-first, and built for real use — not a locked-in demo.

Pure browser app: engine separate from UI, zero runtime dependencies, history stays on your machine.

> **v0.2** — Standard + Scientific modes, 2nd/inverse functions, history, memory, keyboard. No native installers yet.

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
| **Standard** | Immediate evaluation (`2 + 3 × 4` → `20`) |
| **Scientific** | Operator precedence, parentheses, trig, log, powers, roots |
| **2nd layer** | Inverse trig, cube/cbrt, y-root |
| **Memory** | MC, MR, M+, M−, MS |
| **History** | Last 50 results, click to reuse, persisted locally |
| **Keyboard** | Digits, `+ − * / ^`, Enter, Esc, Backspace, `()` |

### Modes

- **Standard** — `2 + 3 × 4` evaluates left-to-right as operations are entered (`20`)
- **Scientific** — same expression respects precedence (`14`); supports `sin/cos/tan`, inverse trig via **2nd**, `log/ln`, `xʸ`, `n!`, `π`, `e`, DEG/RAD/GRAD

---

## Architecture

```
src/
  engine/     # pure model — no DOM (CalcEngine + math helpers)
  ui/         # view + input wiring
  main.js     # entry
  style.css
```

| Layer | Role |
|-------|------|
| Model | `src/engine` — commands in, state out |
| View | `src/ui` + HTML/CSS |
| Entry | `main.js` |

The engine is unit-tested with Node’s built-in test runner (no browser required).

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
| [SearchLane](https://github.com/talocode/searchlane) | Search tooling |
| [DocuLane](https://github.com/talocode/doculane) | Office document CLI for agents |
| **[CalcLane](https://github.com/talocode/calclane)** (this repo) | Open calculator |

More: [github.com/talocode](https://github.com/talocode) · [talocode.site](https://talocode.site) · [docs.talocode.site](https://docs.talocode.site)

---

## Roadmap (ideas)

- Programmer mode (hex / bin / bit ops)
- Unit converter
- Optional `@talocode/calclane` engine package for agents
- Hosted static demo on Talocode Cloud (no lock-in)

---

## License

MIT © Talocode

## Support

Open-source Talocode products are built for builders.

Sponsor: [https://github.com/sponsors/Abdulmuiz44](https://github.com/sponsors/Abdulmuiz44)
