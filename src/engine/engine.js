/**
 * CalcLane calculation engine.
 * Pure model: commands in → state out. No DOM.
 *
 * Standard mode: immediate evaluation (2 + 3 × 4 → 20).
 * Scientific mode: operator precedence with parentheses (2 + 3 × 4 → 14).
 */

import {
  factorial,
  formatNumber,
  fromRadians,
  parseDisplay,
  toRadians,
} from './math.js'

const PREC = {
  '+': 1,
  '-': 1,
  '×': 2,
  '÷': 2,
  mod: 2,
  '^': 3,
  yroot: 3,
}

const RIGHT_ASSOC = new Set(['^', 'yroot'])

function applyBinary(op, a, b) {
  switch (op) {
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

function applyUnary(op, x, angle) {
  switch (op) {
    case '±':
      return -x
    case '√':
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
      const rad = toRadians(x, angle)
      // Near asymptotes of tan for common angle units
      const t = Math.tan(rad)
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
      return Math.exp(x)
    case 'fact':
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

/** Reduce operator stack while top op has precedence ≥ minPrec (left-assoc rules). */
function reduceStack(values, ops, minPrec = 0) {
  while (ops.length) {
    const top = ops[ops.length - 1]
    if (top === '(') break
    const p = PREC[top]
    if (p == null || p < minPrec) break
    if (p === minPrec && RIGHT_ASSOC.has(top)) break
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
  constructor() {
    this.mode = 'standard'
    this.angle = 'deg'
    this.display = '0'
    this.expression = ''
    this.error = null
    this.isOverwriting = true
    this.fe = false
    this.memory = null
    this.history = []
    this.openParens = 0
    this.second = false // inverse / 2nd function layer (scientific)

    // Working state
    this._acc = null
    this._pendingOp = null
    this._values = []
    this._ops = []
    this._lastEquals = null
    this._exprParts = []
  }

  getState() {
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

  dispatch(cmd) {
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
      this.error = e.message || 'Error'
      this.display = this.error
      this.isOverwriting = true
    }
    return this.getState()
  }

  _setMode(mode) {
    this.mode = mode
    this.second = false
    this._clearAll()
  }

  _clearAll() {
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

  _clearEntry() {
    this.display = '0'
    this.error = null
    this.isOverwriting = true
  }

  _loadValue(value, expression = '') {
    const n = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(n)) return
    this.error = null
    this._refreshDisplayFromNumber(n)
    this.expression = expression || ''
    this.isOverwriting = true
    this._lastEquals = null
  }

  _backspace() {
    if (this.isOverwriting || this.error) return
    if (this.display.length <= 1 || (this.display.length === 2 && this.display.startsWith('-'))) {
      this.display = '0'
      this.isOverwriting = true
      return
    }
    this.display = this.display.slice(0, -1)
  }

  _digit(d) {
    this.error = null
    if (this.isOverwriting) {
      this.display = d
      this.isOverwriting = false
    } else {
      if (this.display === '0' && d !== '0') {
        this.display = d
      } else if (this.display === '0' && d === '0') {
        this.display = '0'
      } else if (this.display.replace('-', '').replace('.', '').length < 16) {
        this.display += d
      }
    }
    this._lastEquals = null
  }

  _dot() {
    this.error = null
    if (this.isOverwriting) {
      this.display = '0.'
      this.isOverwriting = false
    } else if (!this.display.includes('.')) {
      this.display += '.'
    }
    this._lastEquals = null
  }

  _const(name) {
    const v = name === 'pi' ? Math.PI : Math.E
    this.display = formatNumber(v, this.fe)
    this.isOverwriting = true
    this._lastEquals = null
  }

  _currentValue() {
    return parseDisplay(this.display)
  }

  _refreshDisplayFromNumber(n) {
    this.display = formatNumber(n, this.fe)
  }

  _pushHistory(expression, result) {
    this.history.unshift({
      expression,
      result,
      timestamp: Date.now(),
    })
    if (this.history.length > 50) {
      this.history.length = 50
    }
  }

  _binary(op) {
    if (this.mode === 'standard') {
      this._binaryStandard(op)
    } else {
      this._binaryScientific(op)
    }
  }

  _binaryStandard(op) {
    const current = this._currentValue()
    if (this._pendingOp != null && this._acc != null && !this.isOverwriting) {
      const result = applyBinary(this._pendingOp, this._acc, current)
      this._acc = result
      this._refreshDisplayFromNumber(result)
    } else if (this._acc == null || this.isOverwriting) {
      this._acc = current
    } else {
      this._acc = current
    }
    this._pendingOp = op
    this.expression = `${formatNumber(this._acc, this.fe)} ${op}`
    this.isOverwriting = true
    this._lastEquals = null
  }

  _binaryScientific(op) {
    const current = this._currentValue()
    if (!this.isOverwriting || this._values.length === 0) {
      this._values.push(current)
      this._exprParts.push(formatNumber(current, this.fe))
    }

    // Reduce higher-precedence ops; equal precedence left-assoc except right-assoc powers
    while (
      this._ops.length &&
      this._ops[this._ops.length - 1] !== '(' &&
      (PREC[this._ops[this._ops.length - 1]] > PREC[op] ||
        (PREC[this._ops[this._ops.length - 1]] === PREC[op] && !RIGHT_ASSOC.has(op)))
    ) {
      const top = this._ops.pop()
      const b = this._values.pop()
      const a = this._values.pop()
      if (a === undefined || b === undefined) throw new Error('Invalid expression')
      this._values.push(applyBinary(top, a, b))
    }

    this._ops.push(op)
    this._exprParts.push(op)
    this.expression = this._exprParts.join(' ')
    if (this._values.length) {
      this._refreshDisplayFromNumber(this._values[this._values.length - 1])
    }
    this.isOverwriting = true
    this._lastEquals = null
  }

  _unary(op) {
    const current = this._currentValue()
    if (op === '±') {
      this._refreshDisplayFromNumber(-current)
      // Keep overwrite false if user was typing, so they can keep editing? Classic calcs overwrite after ±
      this.isOverwriting = true
      return
    }
    // Percent in standard: of pending LHS if binary pending
    if (op === '%' && this.mode === 'standard' && this._pendingOp && this._acc != null) {
      const pct = (this._acc * current) / 100
      this._refreshDisplayFromNumber(pct)
      this.isOverwriting = true
      return
    }
    const result = applyUnary(op, current, this.angle)
    const label = this._unaryLabel(op, current)
    this._refreshDisplayFromNumber(result)
    this.expression = label
    this.isOverwriting = true
    this._lastEquals = null
  }

  _unaryLabel(op, x) {
    const s = formatNumber(x, this.fe)
    const map = {
      '√': `√(${s})`,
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
      fact: `fact(${s})`,
      abs: `abs(${s})`,
      floor: `floor(${s})`,
      ceil: `ceil(${s})`,
      round: `round(${s})`,
    }
    return map[op] || `${op}(${s})`
  }

  _paren(which) {
    if (this.mode !== 'scientific') return
    if (which === '(') {
      if (!this.isOverwriting) {
        this._binaryScientific('×')
      }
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
      if (this._ops[this._ops.length - 1] === '(') {
        this._ops.pop()
      }
      this._exprParts.push(')')
      this.openParens--
      this.expression = this._exprParts.join(' ')
      if (this._values.length) {
        this._refreshDisplayFromNumber(this._values[this._values.length - 1])
      }
      this.isOverwriting = true
    }
  }

  _equals() {
    if (this.mode === 'standard') {
      this._equalsStandard()
    } else {
      this._equalsScientific()
    }
  }

  _equalsStandard() {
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

  _equalsScientific() {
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

  _memory(action) {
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
