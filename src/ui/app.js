import { CalcEngine } from '../engine/engine.js'

const HISTORY_KEY = 'calclane.history.v1'

export class CalcApp {
  constructor(root) {
    this.root = root
    this.engine = new CalcEngine()
    this._loadHistory()
    this._renderShell()
    this._bind()
    this._paint()
  }

  _loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY)
      if (raw) {
        const items = JSON.parse(raw)
        if (Array.isArray(items)) {
          this.engine.history = items.slice(0, 50)
        }
      }
    } catch {
      /* ignore */
    }
  }

  _saveHistory() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(this.engine.history.slice(0, 50)))
    } catch {
      /* ignore */
    }
  }

  _renderShell() {
    this.root.innerHTML = `
      <div class="app">
        <header class="topbar">
          <div class="brand">
            <span class="brand-mark" aria-hidden="true"></span>
            <div>
              <h1>CalcLane</h1>
              <p class="tagline">Open calculator by Talocode</p>
            </div>
          </div>
          <div class="mode-tabs" role="tablist" aria-label="Calculator mode">
            <button type="button" class="tab" data-mode="standard" role="tab">Standard</button>
            <button type="button" class="tab" data-mode="scientific" role="tab">Scientific</button>
          </div>
        </header>

        <main class="layout">
          <section class="calc-panel" aria-label="Calculator">
            <div class="display-card">
              <div class="expression" id="expression" aria-live="polite"></div>
              <div class="result" id="display" aria-live="assertive">0</div>
              <div class="meta-row">
                <span id="mem-badge" class="badge hidden">M</span>
                <span id="angle-badge" class="badge angle hidden">DEG</span>
                <span id="fe-badge" class="badge hidden">F-E</span>
              </div>
            </div>

            <div id="sci-toolbar" class="sci-toolbar hidden"></div>
            <div id="keypad" class="keypad"></div>
          </section>

          <aside class="side-panel" aria-label="History and memory">
            <div class="side-header">
              <h2>History</h2>
              <button type="button" class="text-btn" id="clear-history">Clear</button>
            </div>
            <ul id="history-list" class="history-list"></ul>
            <p class="hint">Keyboard: digits, + − * /, Enter, Esc, Backspace</p>
          </aside>
        </main>

        <footer class="footer">
          <span>MIT · Self-hostable · <a href="https://github.com/talocode" target="_blank" rel="noreferrer">Talocode</a></span>
        </footer>
      </div>
    `
  }

  _bind() {
    this.root.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.dispatch({ type: 'setMode', mode: btn.dataset.mode })
        this._paint()
      })
    })

    this.root.querySelector('#clear-history').addEventListener('click', () => {
      this.engine.history = []
      this._saveHistory()
      this._paint()
    })

    this.root.querySelector('#keypad').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cmd]')
      if (!btn) return
      this._run(JSON.parse(btn.dataset.cmd))
    })

    this.root.querySelector('#sci-toolbar').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cmd]')
      if (!btn) return
      this._run(JSON.parse(btn.dataset.cmd))
    })

    this.root.querySelector('#history-list').addEventListener('click', (e) => {
      const item = e.target.closest('[data-result]')
      if (!item) return
      this.engine.display = item.dataset.result
      this.engine.isOverwriting = true
      this.engine.error = null
      this.engine.expression = item.dataset.expression || ''
      this._paint()
    })

    window.addEventListener('keydown', (e) => this._onKey(e))
  }

  _run(cmd) {
    const beforeLen = this.engine.history.length
    this.engine.dispatch(cmd)
    if (this.engine.history.length !== beforeLen) {
      this._saveHistory()
    }
    this._paint()
  }

  _onKey(e) {
    if (e.target.matches('input, textarea')) return
    const map = {
      Enter: { type: 'equals' },
      '=': { type: 'equals' },
      Escape: { type: 'clear' },
      Backspace: { type: 'backspace' },
      Delete: { type: 'clearEntry' },
      '+': { type: 'binary', op: '+' },
      '-': { type: 'binary', op: '-' },
      '*': { type: 'binary', op: '×' },
      '/': { type: 'binary', op: '÷' },
      '%': { type: 'unary', op: '%' },
      '.': { type: 'dot' },
      ',': { type: 'dot' },
      '(': { type: 'paren', which: '(' },
      ')': { type: 'paren', which: ')' },
    }
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault()
      this._run({ type: 'digit', value: e.key })
      return
    }
    if (map[e.key]) {
      e.preventDefault()
      this._run(map[e.key])
    }
  }

  _cmdAttr(cmd) {
    return JSON.stringify(cmd).replace(/"/g, '&quot;')
  }

  _btn(label, cmd, className = '') {
    return `<button type="button" class="key ${className}" data-cmd="${this._cmdAttr(cmd)}">${label}</button>`
  }

  _buildKeypad(mode) {
    const mem = [
      this._btn('MC', { type: 'memory', action: 'MC' }, 'fn'),
      this._btn('MR', { type: 'memory', action: 'MR' }, 'fn'),
      this._btn('M+', { type: 'memory', action: 'M+' }, 'fn'),
      this._btn('M−', { type: 'memory', action: 'M-' }, 'fn'),
      this._btn('MS', { type: 'memory', action: 'MS' }, 'fn'),
    ].join('')

    const top = [
      this._btn('%', { type: 'unary', op: '%' }, 'fn'),
      this._btn('CE', { type: 'clearEntry' }, 'fn'),
      this._btn('C', { type: 'clear' }, 'fn'),
      this._btn('⌫', { type: 'backspace' }, 'fn'),
    ].join('')

    const ops = [
      this._btn('1/x', { type: 'unary', op: '1/x' }, 'fn'),
      this._btn('x²', { type: 'unary', op: 'sqr' }, 'fn'),
      this._btn('√', { type: 'unary', op: '√' }, 'fn'),
      this._btn('÷', { type: 'binary', op: '÷' }, 'op'),
      this._btn('7', { type: 'digit', value: '7' }),
      this._btn('8', { type: 'digit', value: '8' }),
      this._btn('9', { type: 'digit', value: '9' }),
      this._btn('×', { type: 'binary', op: '×' }, 'op'),
      this._btn('4', { type: 'digit', value: '4' }),
      this._btn('5', { type: 'digit', value: '5' }),
      this._btn('6', { type: 'digit', value: '6' }),
      this._btn('−', { type: 'binary', op: '-' }, 'op'),
      this._btn('1', { type: 'digit', value: '1' }),
      this._btn('2', { type: 'digit', value: '2' }),
      this._btn('3', { type: 'digit', value: '3' }),
      this._btn('+', { type: 'binary', op: '+' }, 'op'),
      this._btn('±', { type: 'unary', op: '±' }, 'fn'),
      this._btn('0', { type: 'digit', value: '0' }),
      this._btn('.', { type: 'dot' }),
      this._btn('=', { type: 'equals' }, 'eq'),
    ].join('')

    return `<div class="mem-row">${mem}</div><div class="grid4">${top}${ops}</div>`
  }

  _buildSciToolbar() {
    const angle = this.engine.angle
    const angleBtns = ['deg', 'rad', 'grad']
      .map(
        (u) =>
          `<button type="button" class="chip ${angle === u ? 'active' : ''}" data-cmd="${this._cmdAttr({ type: 'setAngle', unit: u })}">${u.toUpperCase()}</button>`,
      )
      .join('')

    const keys = [
      this._btn('sin', { type: 'unary', op: 'sin' }, 'sci'),
      this._btn('cos', { type: 'unary', op: 'cos' }, 'sci'),
      this._btn('tan', { type: 'unary', op: 'tan' }, 'sci'),
      this._btn('log', { type: 'unary', op: 'log' }, 'sci'),
      this._btn('ln', { type: 'unary', op: 'ln' }, 'sci'),
      this._btn('xʸ', { type: 'binary', op: '^' }, 'sci'),
      this._btn('10ˣ', { type: 'unary', op: '10^x' }, 'sci'),
      this._btn('eˣ', { type: 'unary', op: 'e^x' }, 'sci'),
      this._btn('n!', { type: 'unary', op: 'fact' }, 'sci'),
      this._btn('π', { type: 'const', name: 'pi' }, 'sci'),
      this._btn('e', { type: 'const', name: 'e' }, 'sci'),
      this._btn('|x|', { type: 'unary', op: 'abs' }, 'sci'),
      this._btn('(', { type: 'paren', which: '(' }, 'sci'),
      this._btn(')', { type: 'paren', which: ')' }, 'sci'),
      this._btn('mod', { type: 'binary', op: 'mod' }, 'sci'),
      this._btn('F-E', { type: 'toggleFE' }, 'sci'),
    ].join('')

    return `<div class="angle-row">${angleBtns}</div><div class="sci-grid">${keys}</div>`
  }

  _paint() {
    const s = this.engine.getState()
    this.root.querySelector('#display').textContent = s.display
    this.root.querySelector('#expression').textContent = s.expression
    this.root.querySelector('#display').classList.toggle('error', Boolean(s.error))

    this.root.querySelector('#mem-badge').classList.toggle('hidden', s.memory == null)
    const angleBadge = this.root.querySelector('#angle-badge')
    angleBadge.classList.toggle('hidden', s.mode !== 'scientific')
    angleBadge.textContent = s.angle.toUpperCase()
    this.root.querySelector('#fe-badge').classList.toggle('hidden', !s.fe)

    this.root.querySelectorAll('.tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.mode === s.mode)
      tab.setAttribute('aria-selected', tab.dataset.mode === s.mode ? 'true' : 'false')
    })

    const sci = this.root.querySelector('#sci-toolbar')
    sci.classList.toggle('hidden', s.mode !== 'scientific')
    if (s.mode === 'scientific') {
      sci.innerHTML = this._buildSciToolbar()
    }

    this.root.querySelector('#keypad').innerHTML = this._buildKeypad(s.mode)

    const list = this.root.querySelector('#history-list')
    if (!s.history.length) {
      list.innerHTML = `<li class="empty">Calculations you run will show up here.</li>`
    } else {
      list.innerHTML = s.history
        .map(
          (h) => `
        <li class="history-item" data-result="${h.result}" data-expression="${h.expression.replace(/"/g, '&quot;')}" tabindex="0">
          <div class="h-expr">${h.expression}</div>
          <div class="h-res">${h.result}</div>
        </li>`,
        )
        .join('')
    }
  }
}
