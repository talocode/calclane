/**
 * CalcLane calculation engine.
 * Pure model: commands in → state out. No DOM.
 */

import {
  factorial,
  formatNumber,
  fromRadians,
  parseDisplay,
  toRadians,
} from './math.js'

const PREC: Record<string, number> = {
  '+': 1,
  '-': 1,
  '×': 2,
  '÷': 2,
  '*': 2,
  '/': 2,
  mod: 2,
  '^': 3,
  yroot: 3,
}

const RIGHT_ASSOC = new Set(['^', 'yroot'])

export type CalcMode = 'standard' | 'scientific'
export type AngleUnit = 'deg' | 'rad' | 'grad'

export type CalcCommand =
  | { type: 'digit'; value: string }
  | { type: 'dot' }
  | { type: 'binary'; op: string }
  | { type: 'unary'; op: string }
  | { type: 'equals' }
  | { type: 'clear' }
  | { type: 'clearEntry' }
  | { type: 'backspace' }
  | { type: 'paren'; which: '(' | ')' }
  | { type: 'const'; name: 'pi' | 'e' }
  | { type: 'toggleFE' }
  | { type: 'toggleSecond' }
  | { type: 'setAngle'; unit: AngleUnit }
  | { type: 'memory'; action: 'MS' | 'MR' | 'MC' | 'M+' | 'M-' }
  | { type: 'setMode'; mode: CalcMode }
  | { type: 'loadValue'; value: string | number; expression?: string }

export interface CalcState {
  mode: CalcMode
  angle: AngleUnit
  display: string
  expression: string
  error: string | null
  isOverwriting: boolean
  fe: boolean
  memory: number | null
  history: { expression: string; result: string; timestamp: number }[]
  openParens: number
  second: boolean
}

function normOp(op: string): string {
  if (op === '*') return '×'
  if (op === '/') return '÷'
  return op
}

function applyBinary(op: string, a: number, b: number): number {
  switch (normOp(op)) {
    case '+':
      return a + b
    case '-':
      return a - b
    case '×':
      return a * b
    case '÷':
      if (b === 0) throw new Error('Cannot divide by zero')
      return a / b
    case 'mod':
      if (b === 0) throw new Error('Cannot divide by zero')
      return a % b
    case '^': {
      const r = Math.pow(a, b)
      if (!Number.isFinite(r)) throw new Error('Overflow')
      return r
    }
    case 'yroot':
      if (b === 0) throw new Error('Invalid input')
      if (a < 0 && !Number.isInteger(b)) throw new Error('Invalid input')
      {
        const r = Math.pow(a, 1 / b)
        if (!Number.isFinite(r)) throw new Error('Overflow')
        return r
      }
    default:
      throw new Error('Unknown operator')
  }
}

function applyUnary(op: string, x: number, angle: string): number {
  switch (op) {
    case '±':
    case 'neg':
      return -x
    case '√':
    case 'sqrt':
      if (x < 0) throw new Error('Invalid input')
      return Math.sqrt(x)
    case 'cbrt':
      return Math.cbrt(x)
    case 'sqr':
      return x * x
    case 'cube':
      return x * x * x
    case '1/x':
      if (x === 0) throw new Error('Cannot divide by zero')
      return 1 / x
    case '%':
      return x / 100
    case 'sin':
      return Math.sin(toRadians(x, angle))
    case 'cos':
      return Math.cos(toRadians(x, angle))
    case 'tan': {
      const t = Math.tan(toRadians(x, angle))
      if (!Number.isFinite(t)) throw new Error('Invalid input')
      return t
    }
    case 'asin': {
      if (x < -1 || x > 1) throw new Error('Invalid input')
      return fromRadians(Math.asin(x), angle)
    }
    case 'acos': {
      if (x < -1 || x > 1) throw new Error('Invalid input')
      return fromRadians(Math.acos(x), angle)
    }
    case 'atan':
      return fromRadians(Math.atan(x), angle)
    case 'log':
      if (x <= 0) throw new Error('Invalid input')
      return Math.log10(x)
    case 'ln':
      if (x <= 0) throw new Error('Invalid input')
      return Math.log(x)
    case '10^x':
      return Math.pow(10, x)
    case 'e^x':
    case 'exp':
      return Math.exp(x)
    case 'fact':
    case 'factorial':
      return factorial(x)
    case 'abs':
      return Math.abs(x)
    case 'floor':
      return Math.floor(x)
    case 'ceil':
      return Math.ceil(x)
    case 'round':
      return Math.round(x)
    default:
      throw new Error('Unknown function')
  }
}

function reduceStack(values: number[], ops: string[], minPrec = 0): void {
  while (ops.length) {
    const top = ops[ops.length - 1]
    if (top === '(') break
    const p = PREC[normOp(top)]
    if (p == null || p < minPrec) break
    if (p === minPrec && RIGHT_ASSOC.has(normOp(top))) break
    ops.pop()
    const b = values.pop()
    const a = values.pop()
    if (a === undefined || b === undefined) {
      throw new Error('Invalid expression')
    }
    values.push(applyBinary(top, a, b))
  }
}

export class CalcEngine {
  mode: CalcMode = 'standard'
  angle: AngleUnit = 'deg'
  display = '0'
  expression = ''
  error: string | null = null
  isOverwriting = true
  fe = false
  memory: number | null = null
  history: { expression: string; result: string; timestamp: number }[] = []
  openParens = 0
  second = false

  private _acc: number | null = null
  private _pendingOp: string | null = null
  private _values: number[] = []
  private _ops: string[] = []
  private _lastEquals: { op: string; rhs: number } | null = null
  private _exprParts: string[] = []

  getState(): CalcState {
    return {
      mode: this.mode,
      angle: this.angle,
      display: this.display,
      expression: this.expression,
      error: this.error,
      isOverwriting: this.isOverwriting,
      fe: this.fe,
      memory: this.memory,
      history: this.history.slice(),
      openParens: this.openParens,
      second: this.second,
    }
  }

  dispatch(cmd: CalcCommand): CalcState {
    try {
      if (this.error && cmd.type !== 'clear' && cmd.type !== 'clearEntry') {
        if (cmd.type === 'digit' || cmd.type === 'dot' || cmd.type === 'const') {
          this._clearAll()
        } else if (cmd.type !== 'memory') {
          return this.getState()
        }
      }

      switch (cmd.type) {
        case 'digit':
          this._digit(cmd.value)
          break
        case 'dot':
          this._dot()
          break
        case 'binary':
          this._binary(cmd.op)
          break
        case 'unary':
          this._unary(cmd.op)
          break
        case 'equals':
          this._equals()
          break
        case 'clear':
          this._clearAll()
          break
        case 'clearEntry':
          this._clearEntry()
          break
        case 'backspace':
          this._backspace()
          break
        case 'paren':
          this._paren(cmd.which)
          break
        case 'const':
          this._const(cmd.name)
          break
        case 'toggleFE':
          this.fe = !this.fe
          if (!this.error) {
            this._refreshDisplayFromNumber(parseDisplay(this.display))
          }
          break
        case 'toggleSecond':
          this.second = !this.second
          break
        case 'setAngle':
          this.angle = cmd.unit
          break
        case 'memory':
          this._memory(cmd.action)
          break
        case 'setMode':
          this._setMode(cmd.mode)
          break
        case 'loadValue':
          this._loadValue(cmd.value, cmd.expression)
          break
        default:
          break
      }
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Error'
      this.display = this.error
      this.isOverwriting = true
    }
    return this.getState()
  }

  private _setMode(mode: CalcMode) {
    this.mode = mode
    this.second = false
    this._clearAll()
  }

  private _clearAll() {
    this.display = '0'
    this.expression = ''
    this.error = null
    this.isOverwriting = true
    this.openParens = 0
    this._acc = null
    this._pendingOp = null
    this._values = []
    this._ops = []
    this._lastEquals = null
    this._exprParts = []
  }

  private _clearEntry() {
    this.display = '0'
    this.error = null
    this.isOverwriting = true
  }

  private _loadValue(value: string | number, expression = '') {
    const n = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(n)) return
    this.error = null
    this._refreshDisplayFromNumber(n)
    this.expression = expression || ''
    this.isOverwriting = true
    this._lastEquals = null
  }

  private _backspace() {
    if (this.isOverwriting || this.error) return
    if (this.display.length <= 1 || (this.display.length === 2 && this.display.startsWith('-'))) {
      this.display = '0'
      this.isOverwriting = true
      return
    }
    this.display = this.display.slice(0, -1)
  }

  private _digit(d: string) {
    this.error = null
    if (this.isOverwriting) {
      this.display = d
      this.isOverwriting = false
    } else if (this.display === '0' && d !== '0') {
      this.display = d
    } else if (this.display === '0' && d === '0') {
      this.display = '0'
    } else if (this.display.replace('-', '').replace('.', '').length < 16) {
      this.display += d
    }
    this._lastEquals = null
  }

  private _dot() {
    this.error = null
    if (this.isOverwriting) {
      this.display = '0.'
      this.isOverwriting = false
    } else if (!this.display.includes('.')) {
      this.display += '.'
    }
    this._lastEquals = null
  }

  private _const(name: 'pi' | 'e') {
    const v = name === 'pi' ? Math.PI : Math.E
    this.display = formatNumber(v, this.fe)
    this.isOverwriting = true
    this._lastEquals = null
  }

  private _currentValue() {
    return parseDisplay(this.display)
  }

  private _refreshDisplayFromNumber(n: number) {
    this.display = formatNumber(n, this.fe)
  }

  private _pushHistory(expression: string, result: string) {
    this.history.unshift({ expression, result, timestamp: Date.now() })
    if (this.history.length > 50) this.history.length = 50
  }

  private _binary(op: string) {
    if (this.mode === 'standard') this._binaryStandard(op)
    else this._binaryScientific(op)
  }

  private _binaryStandard(op: string) {
    const current = this._currentValue()
    if (this._pendingOp != null && this._acc != null && !this.isOverwriting) {
      const result = applyBinary(this._pendingOp, this._acc, current)
      this._acc = result
      this._refreshDisplayFromNumber(result)
    } else {
      this._acc = current
    }
    this._pendingOp = normOp(op)
    this.expression = `${formatNumber(this._acc, this.fe)} ${this._pendingOp}`
    this.isOverwriting = true
    this._lastEquals = null
  }

  private _binaryScientific(op: string) {
    const current = this._currentValue()
    const nop = normOp(op)
    if (!this.isOverwriting || this._values.length === 0) {
      this._values.push(current)
      this._exprParts.push(formatNumber(current, this.fe))
    }

    while (
      this._ops.length &&
      this._ops[this._ops.length - 1] !== '(' &&
      (PREC[normOp(this._ops[this._ops.length - 1])] > PREC[nop] ||
        (PREC[normOp(this._ops[this._ops.length - 1])] === PREC[nop] && !RIGHT_ASSOC.has(nop)))
    ) {
      const top = this._ops.pop()!
      const b = this._values.pop()
      const a = this._values.pop()
      if (a === undefined || b === undefined) throw new Error('Invalid expression')
      this._values.push(applyBinary(top, a, b))
    }

    this._ops.push(nop)
    this._exprParts.push(nop)
    this.expression = this._exprParts.join(' ')
    if (this._values.length) {
      this._refreshDisplayFromNumber(this._values[this._values.length - 1])
    }
    this.isOverwriting = true
    this._lastEquals = null
  }

  private _unary(op: string) {
    const current = this._currentValue()
    if (op === '±' || op === 'neg') {
      this._refreshDisplayFromNumber(-current)
      this.isOverwriting = true
      return
    }
    if (op === '%' && this.mode === 'standard' && this._pendingOp && this._acc != null) {
      const pct = (this._acc * current) / 100
      this._refreshDisplayFromNumber(pct)
      this.isOverwriting = true
      return
    }
    const result = applyUnary(op, current, this.angle)
    this._refreshDisplayFromNumber(result)
    this.expression = this._unaryLabel(op, current)
    this.isOverwriting = true
    this._lastEquals = null
  }

  private _unaryLabel(op: string, x: number) {
    const s = formatNumber(x, this.fe)
    const map: Record<string, string> = {
      '√': `√(${s})`,
      sqrt: `√(${s})`,
      cbrt: `∛(${s})`,
      sqr: `sqr(${s})`,
      cube: `cube(${s})`,
      '1/x': `1/(${s})`,
      '%': `${s}%`,
      sin: `sin(${s})`,
      cos: `cos(${s})`,
      tan: `tan(${s})`,
      asin: `asin(${s})`,
      acos: `acos(${s})`,
      atan: `atan(${s})`,
      log: `log(${s})`,
      ln: `ln(${s})`,
      '10^x': `10^(${s})`,
      'e^x': `e^(${s})`,
      exp: `e^(${s})`,
      fact: `fact(${s})`,
      factorial: `fact(${s})`,
      abs: `abs(${s})`,
      floor: `floor(${s})`,
      ceil: `ceil(${s})`,
      round: `round(${s})`,
    }
    return map[op] || `${op}(${s})`
  }

  private _paren(which: '(' | ')') {
    if (this.mode !== 'scientific') return
    if (which === '(') {
      if (!this.isOverwriting) this._binaryScientific('×')
      this._ops.push('(')
      this._exprParts.push('(')
      this.openParens++
      this.expression = this._exprParts.join(' ')
      this.isOverwriting = true
    } else {
      if (this.openParens <= 0) return
      if (!this.isOverwriting) {
        this._values.push(this._currentValue())
        this._exprParts.push(formatNumber(this._currentValue(), this.fe))
      }
      reduceStack(this._values, this._ops, 0)
      if (this._ops[this._ops.length - 1] === '(') this._ops.pop()
      this._exprParts.push(')')
      this.openParens--
      this.expression = this._exprParts.join(' ')
      if (this._values.length) {
        this._refreshDisplayFromNumber(this._values[this._values.length - 1])
      }
      this.isOverwriting = true
    }
  }

  private _equals() {
    if (this.mode === 'standard') this._equalsStandard()
    else this._equalsScientific()
  }

  private _equalsStandard() {
    const current = this._currentValue()
    if (this._pendingOp != null && this._acc != null) {
      const op = this._pendingOp
      const lhs = this._acc
      const rhs = this.isOverwriting && this._lastEquals ? this._lastEquals.rhs : current
      const result = applyBinary(op, lhs, rhs)
      const expr = `${formatNumber(lhs, this.fe)} ${op} ${formatNumber(rhs, this.fe)} =`
      this._pushHistory(expr, formatNumber(result, this.fe))
      this.expression = expr
      this._refreshDisplayFromNumber(result)
      this._acc = result
      this._pendingOp = null
      this._lastEquals = { op, rhs }
      this.isOverwriting = true
    } else if (this._lastEquals && this._acc != null) {
      const { op, rhs } = this._lastEquals
      const lhs = this._acc
      const result = applyBinary(op, lhs, rhs)
      const expr = `${formatNumber(lhs, this.fe)} ${op} ${formatNumber(rhs, this.fe)} =`
      this._pushHistory(expr, formatNumber(result, this.fe))
      this.expression = expr
      this._refreshDisplayFromNumber(result)
      this._acc = result
      this.isOverwriting = true
    } else {
      this.expression = `${formatNumber(current, this.fe)} =`
      this._acc = current
      this.isOverwriting = true
    }
  }

  private _equalsScientific() {
    if (!this.isOverwriting || this._values.length === 0) {
      this._values.push(this._currentValue())
      this._exprParts.push(formatNumber(this._currentValue(), this.fe))
    }
    while (this.openParens > 0) {
      reduceStack(this._values, this._ops, 0)
      if (this._ops[this._ops.length - 1] === '(') this._ops.pop()
      this.openParens--
      this._exprParts.push(')')
    }
    reduceStack(this._values, this._ops, 0)
    if (this._values.length !== 1 || this._ops.length > 0) {
      throw new Error('Invalid expression')
    }
    const result = this._values[0]
    if (!Number.isFinite(result)) throw new Error('Overflow')
    const expr = `${this._exprParts.join(' ')} =`
    this._pushHistory(expr, formatNumber(result, this.fe))
    this.expression = expr
    this._refreshDisplayFromNumber(result)
    this._values = []
    this._ops = []
    this._exprParts = []
    this.openParens = 0
    this.isOverwriting = true
    this._acc = result
  }

  private _memory(action: 'MS' | 'MR' | 'MC' | 'M+' | 'M-') {
    const current = this.error ? 0 : this._currentValue()
    switch (action) {
      case 'MS':
        this.memory = current
        this.isOverwriting = true
        break
      case 'MR':
        if (this.memory != null) {
          this._refreshDisplayFromNumber(this.memory)
          this.isOverwriting = true
          this.error = null
        }
        break
      case 'MC':
        this.memory = null
        break
      case 'M+':
        this.memory = (this.memory ?? 0) + current
        this.isOverwriting = true
        break
      case 'M-':
        this.memory = (this.memory ?? 0) - current
        this.isOverwriting = true
        break
    }
  }
}

export { applyBinary, applyUnary }
