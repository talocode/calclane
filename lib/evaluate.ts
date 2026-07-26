/**
 * Expression evaluator for agents and APIs.
 * Parses a math expression string and returns a numeric result.
 */

import { formatNumber } from './math.js'
import { CALCLANE_VERSION } from './version.js'

export type EvalMode = 'standard' | 'scientific'
export type EvalAngle = 'deg' | 'rad' | 'grad'

export interface EvaluateOptions {
  mode?: EvalMode
  angle?: EvalAngle
  fe?: boolean
}

export interface EvaluateResult {
  ok: boolean
  expression: string
  result: number
  display: string
  mode: EvalMode
  angle: EvalAngle
  engine: 'calclane'
  version: string
  error?: string
}

type Tok =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: string }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'fn'; value: string }
  | { kind: 'const'; value: 'pi' | 'e' }
  | { kind: 'comma' }

const FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'log',
  'ln',
  'sqrt',
  'cbrt',
  'abs',
  'floor',
  'ceil',
  'round',
  'exp',
  'fact',
  'factorial',
])

function toRadians(value: number, unit: EvalAngle): number {
  switch (unit) {
    case 'deg':
      return (value * Math.PI) / 180
    case 'grad':
      return (value * Math.PI) / 200
    default:
      return value
  }
}

function fromRadians(value: number, unit: EvalAngle): number {
  switch (unit) {
    case 'deg':
      return (value * 180) / Math.PI
    case 'grad':
      return (value * 200) / Math.PI
    default:
      return value
  }
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n) || n > 170) {
    throw new Error('Invalid factorial input')
  }
  let r = 1
  for (let i = 2; i <= n; i++) r *= i
  return r
}

function applyUnary(name: string, x: number, angle: EvalAngle): number {
  switch (name) {
    case 'sin':
      return Math.sin(toRadians(x, angle))
    case 'cos':
      return Math.cos(toRadians(x, angle))
    case 'tan': {
      const t = Math.tan(toRadians(x, angle))
      if (!Number.isFinite(t)) throw new Error('Invalid input')
      return t
    }
    case 'asin':
      if (x < -1 || x > 1) throw new Error('Invalid input')
      return fromRadians(Math.asin(x), angle)
    case 'acos':
      if (x < -1 || x > 1) throw new Error('Invalid input')
      return fromRadians(Math.acos(x), angle)
    case 'atan':
      return fromRadians(Math.atan(x), angle)
    case 'log':
      if (x <= 0) throw new Error('Invalid input')
      return Math.log10(x)
    case 'ln':
      if (x <= 0) throw new Error('Invalid input')
      return Math.log(x)
    case 'sqrt':
      if (x < 0) throw new Error('Invalid input')
      return Math.sqrt(x)
    case 'cbrt':
      return Math.cbrt(x)
    case 'abs':
      return Math.abs(x)
    case 'floor':
      return Math.floor(x)
    case 'ceil':
      return Math.ceil(x)
    case 'round':
      return Math.round(x)
    case 'exp':
      return Math.exp(x)
    case 'fact':
    case 'factorial':
      return factorial(x)
    default:
      throw new Error(`Unknown function: ${name}`)
  }
}

function applyBinary(op: string, a: number, b: number): number {
  switch (op) {
    case '+':
      return a + b
    case '-':
      return a - b
    case '*':
    case '×':
      return a * b
    case '/':
    case '÷':
      if (b === 0) throw new Error('Cannot divide by zero')
      return a / b
    case '%':
    case 'mod':
      if (b === 0) throw new Error('Cannot divide by zero')
      return a % b
    case '^':
    case '**': {
      const r = Math.pow(a, b)
      if (!Number.isFinite(r)) throw new Error('Overflow')
      return r
    }
    default:
      throw new Error(`Unknown operator: ${op}`)
  }
}

function tokenize(input: string): Tok[] {
  const s = input.replace(/\s+/g, '')
  const tokens: Tok[] = []
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (/[0-9.]/.test(c)) {
      let j = i + 1
      while (j < s.length && /[0-9.]/.test(s[j])) j++
      // scientific notation 1e-3
      if (j < s.length && (s[j] === 'e' || s[j] === 'E')) {
        j++
        if (j < s.length && (s[j] === '+' || s[j] === '-')) j++
        while (j < s.length && /[0-9]/.test(s[j])) j++
      }
      const raw = s.slice(i, j)
      const n = Number(raw)
      if (!Number.isFinite(n)) throw new Error(`Invalid number: ${raw}`)
      tokens.push({ kind: 'num', value: n })
      i = j
      continue
    }
    if (/[a-zA-Z_π]/.test(c) || c === 'π') {
      if (c === 'π') {
        tokens.push({ kind: 'const', value: 'pi' })
        i++
        continue
      }
      let j = i + 1
      while (j < s.length && /[a-zA-Z_0-9]/.test(s[j])) j++
      const name = s.slice(i, j).toLowerCase()
      if (name === 'pi' || name === 'π') tokens.push({ kind: 'const', value: 'pi' })
      else if (name === 'e') tokens.push({ kind: 'const', value: 'e' })
      else if (FUNCS.has(name)) tokens.push({ kind: 'fn', value: name })
      else if (name === 'mod') tokens.push({ kind: 'op', value: 'mod' })
      else throw new Error(`Unknown identifier: ${name}`)
      i = j
      continue
    }
    if (c === '(') {
      tokens.push({ kind: 'lparen' })
      i++
      continue
    }
    if (c === ')') {
      tokens.push({ kind: 'rparen' })
      i++
      continue
    }
    if (c === ',') {
      tokens.push({ kind: 'comma' })
      i++
      continue
    }
    if (c === '+' || c === '-' || c === '*' || c === '/' || c === '%' || c === '^' || c === '×' || c === '÷') {
      // ** power
      if (c === '*' && s[i + 1] === '*') {
        tokens.push({ kind: 'op', value: '^' })
        i += 2
        continue
      }
      tokens.push({ kind: 'op', value: c === '×' ? '*' : c === '÷' ? '/' : c })
      i++
      continue
    }
    if (c === '!') {
      // postfix factorial — rewrite as fact()
      tokens.push({ kind: 'op', value: '!' })
      i++
      continue
    }
    throw new Error(`Unexpected character: ${c}`)
  }
  return tokens
}

class Parser {
  private i = 0
  constructor(
    private tokens: Tok[],
    private mode: EvalMode,
    private angle: EvalAngle,
  ) {}

  parse(): number {
    const v = this.parseExpr()
    if (this.i < this.tokens.length) throw new Error('Unexpected trailing tokens')
    return v
  }

  private peek(): Tok | undefined {
    return this.tokens[this.i]
  }

  private take(): Tok {
    const t = this.tokens[this.i++]
    if (!t) throw new Error('Unexpected end of expression')
    return t
  }

  private parseExpr(): number {
    return this.mode === 'standard' ? this.parseLeftToRight() : this.parseAdd()
  }

  /** Standard mode: left-to-right, no precedence (except unary / parens / powers of functions). */
  private parseLeftToRight(): number {
    let left = this.parseUnary()
    while (this.peek()?.kind === 'op' && this.peek()!.kind === 'op') {
      const opTok = this.peek() as Extract<Tok, { kind: 'op' }>
      if (opTok.value === '!') break
      const op = (this.take() as Extract<Tok, { kind: 'op' }>).value
      if (op === '!') {
        left = factorial(left)
        continue
      }
      const right = this.parseUnary()
      left = applyBinary(op, left, right)
    }
    // trailing factorial
    while (this.peek()?.kind === 'op' && (this.peek() as Extract<Tok, { kind: 'op' }>).value === '!') {
      this.take()
      left = factorial(left)
    }
    return left
  }

  private parseAdd(): number {
    let left = this.parseMul()
    while (this.peek()?.kind === 'op') {
      const op = (this.peek() as Extract<Tok, { kind: 'op' }>).value
      if (op !== '+' && op !== '-') break
      this.take()
      const right = this.parseMul()
      left = applyBinary(op, left, right)
    }
    return left
  }

  private parseMul(): number {
    let left = this.parsePow()
    while (this.peek()?.kind === 'op') {
      const op = (this.peek() as Extract<Tok, { kind: 'op' }>).value
      if (op !== '*' && op !== '/' && op !== '%' && op !== 'mod') break
      this.take()
      const right = this.parsePow()
      left = applyBinary(op, left, right)
    }
    return left
  }

  private parsePow(): number {
    let left = this.parseUnary()
    // right-associative
    if (this.peek()?.kind === 'op' && (this.peek() as Extract<Tok, { kind: 'op' }>).value === '^') {
      this.take()
      const right = this.parsePow()
      left = applyBinary('^', left, right)
    }
    while (this.peek()?.kind === 'op' && (this.peek() as Extract<Tok, { kind: 'op' }>).value === '!') {
      this.take()
      left = factorial(left)
    }
    return left
  }

  private parseUnary(): number {
    const t = this.peek()
    if (t?.kind === 'op' && (t.value === '+' || t.value === '-')) {
      this.take()
      const v = this.parseUnary()
      return t.value === '-' ? -v : v
    }
    return this.parsePrimary()
  }

  private parsePrimary(): number {
    const t = this.take()
    if (t.kind === 'num') return t.value
    if (t.kind === 'const') return t.value === 'pi' ? Math.PI : Math.E
    if (t.kind === 'fn') {
      if (this.peek()?.kind !== 'lparen') throw new Error(`Expected ( after ${t.value}`)
      this.take()
      const arg = this.parseAdd()
      if (this.peek()?.kind !== 'rparen') throw new Error('Expected )')
      this.take()
      return applyUnary(t.value, arg, this.angle)
    }
    if (t.kind === 'lparen') {
      const v = this.mode === 'standard' ? this.parseLeftToRight() : this.parseAdd()
      if (this.peek()?.kind !== 'rparen') throw new Error('Expected )')
      this.take()
      return v
    }
    throw new Error('Expected number, constant, function, or (')
  }
}

export function evaluateExpression(expression: string, options: EvaluateOptions = {}): EvaluateResult {
  const mode: EvalMode = options.mode === 'standard' ? 'standard' : 'scientific'
  const angle: EvalAngle = options.angle === 'rad' || options.angle === 'grad' ? options.angle : 'deg'
  const expr = String(expression ?? '').trim()
  if (!expr) {
    return {
      ok: false,
      expression: expr,
      result: NaN,
      display: 'Invalid input',
      mode,
      angle,
      engine: 'calclane',
      version: CALCLANE_VERSION,
      error: 'expression is required',
    }
  }
  try {
    const tokens = tokenize(expr)
    const parser = new Parser(tokens, mode, angle)
    const result = parser.parse()
    if (!Number.isFinite(result)) throw new Error('Overflow')
    return {
      ok: true,
      expression: expr,
      result,
      display: formatNumber(result, Boolean(options.fe)),
      mode,
      angle,
      engine: 'calclane',
      version: CALCLANE_VERSION,
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Evaluation failed'
    return {
      ok: false,
      expression: expr,
      result: NaN,
      display: message,
      mode,
      angle,
      engine: 'calclane',
      version: CALCLANE_VERSION,
      error: message,
    }
  }
}
