/**
 * Node built-in test runner (no deps).
 * Run: node --test src/engine/engine.test.js
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { CalcEngine } from './engine.js'
import { formatNumber, factorial, parseDisplay } from './math.js'

function press(engine, ...cmds) {
  let state
  for (const c of cmds) {
    state = engine.dispatch(c)
  }
  return state
}

describe('formatNumber', () => {
  it('trims float noise', () => {
    assert.equal(formatNumber(0.1 + 0.2), '0.3')
  })

  it('uses scientific notation for tiny values', () => {
    const s = formatNumber(1e-12)
    assert.match(s, /e-12/i)
  })
})

describe('parseDisplay', () => {
  it('parses valid numbers', () => {
    assert.equal(parseDisplay('42.5'), 42.5)
  })

  it('rejects empty and non-numeric', () => {
    assert.throws(() => parseDisplay(''))
    assert.throws(() => parseDisplay('abc'))
  })
})

describe('factorial', () => {
  it('computes small factorials', () => {
    assert.equal(factorial(5), 120)
  })
  it('rejects negatives', () => {
    assert.throws(() => factorial(-1))
  })
  it('rejects non-integers', () => {
    assert.throws(() => factorial(3.5))
  })
})

describe('standard mode', () => {
  it('adds 2 + 3 = 5', () => {
    const e = new CalcEngine()
    const s = press(
      e,
      { type: 'digit', value: '2' },
      { type: 'binary', op: '+' },
      { type: 'digit', value: '3' },
      { type: 'equals' },
    )
    assert.equal(s.display, '5')
  })

  it('immediate evaluation: 2 + 3 × 4 → 20', () => {
    const e = new CalcEngine()
    const s = press(
      e,
      { type: 'digit', value: '2' },
      { type: 'binary', op: '+' },
      { type: 'digit', value: '3' },
      { type: 'binary', op: '×' },
      { type: 'digit', value: '4' },
      { type: 'equals' },
    )
    assert.equal(s.display, '20')
  })

  it('divides and handles divide by zero', () => {
    const e = new CalcEngine()
    const s = press(
      e,
      { type: 'digit', value: '8' },
      { type: 'binary', op: '÷' },
      { type: 'digit', value: '0' },
      { type: 'equals' },
    )
    assert.equal(s.error, 'Cannot divide by zero')
  })

  it('supports memory', () => {
    const e = new CalcEngine()
    press(e, { type: 'digit', value: '7' }, { type: 'memory', action: 'MS' })
    press(e, { type: 'clear' })
    const s = press(e, { type: 'memory', action: 'MR' })
    assert.equal(s.display, '7')
    assert.equal(s.memory, 7)
  })

  it('memory M+ and MC', () => {
    const e = new CalcEngine()
    press(e, { type: 'digit', value: '5' }, { type: 'memory', action: 'MS' })
    press(e, { type: 'digit', value: '3' }, { type: 'memory', action: 'M+' })
    let s = press(e, { type: 'memory', action: 'MR' })
    assert.equal(s.display, '8')
    s = press(e, { type: 'memory', action: 'MC' })
    assert.equal(s.memory, null)
  })

  it('sqrt of 9 is 3', () => {
    const e = new CalcEngine()
    const s = press(e, { type: 'digit', value: '9' }, { type: 'unary', op: '√' })
    assert.equal(s.display, '3')
  })

  it('percent of pending: 200 + 10% = 220', () => {
    const e = new CalcEngine()
    const s = press(
      e,
      { type: 'digit', value: '2' },
      { type: 'digit', value: '0' },
      { type: 'digit', value: '0' },
      { type: 'binary', op: '+' },
      { type: 'digit', value: '1' },
      { type: 'digit', value: '0' },
      { type: 'unary', op: '%' },
      { type: 'equals' },
    )
    assert.equal(s.display, '220')
  })

  it('repeated equals reuses last rhs', () => {
    const e = new CalcEngine()
    press(
      e,
      { type: 'digit', value: '5' },
      { type: 'binary', op: '+' },
      { type: 'digit', value: '2' },
      { type: 'equals' },
    )
    const s = press(e, { type: 'equals' })
    assert.equal(s.display, '9')
  })

  it('clear resets error state', () => {
    const e = new CalcEngine()
    press(
      e,
      { type: 'digit', value: '1' },
      { type: 'binary', op: '÷' },
      { type: 'digit', value: '0' },
      { type: 'equals' },
    )
    const s = press(e, { type: 'clear' })
    assert.equal(s.error, null)
    assert.equal(s.display, '0')
  })

  it('loadValue sets display', () => {
    const e = new CalcEngine()
    const s = press(e, { type: 'loadValue', value: '3.14', expression: 'π ≈' })
    assert.equal(s.display, '3.14')
    assert.equal(s.expression, 'π ≈')
  })
})

describe('scientific mode', () => {
  it('respects precedence: 2 + 3 × 4 = 14', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(
      e,
      { type: 'digit', value: '2' },
      { type: 'binary', op: '+' },
      { type: 'digit', value: '3' },
      { type: 'binary', op: '×' },
      { type: 'digit', value: '4' },
      { type: 'equals' },
    )
    assert.equal(s.display, '14')
  })

  it('handles parentheses: (2 + 3) × 4 = 20', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(
      e,
      { type: 'paren', which: '(' },
      { type: 'digit', value: '2' },
      { type: 'binary', op: '+' },
      { type: 'digit', value: '3' },
      { type: 'paren', which: ')' },
      { type: 'binary', op: '×' },
      { type: 'digit', value: '4' },
      { type: 'equals' },
    )
    assert.equal(s.display, '20')
  })

  it('computes power 2 ^ 10 = 1024', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(
      e,
      { type: 'digit', value: '2' },
      { type: 'binary', op: '^' },
      { type: 'digit', value: '1' },
      { type: 'digit', value: '0' },
      { type: 'equals' },
    )
    assert.equal(s.display, '1024')
  })

  it('right-associative powers: 2 ^ 3 ^ 2 = 512', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(
      e,
      { type: 'digit', value: '2' },
      { type: 'binary', op: '^' },
      { type: 'digit', value: '3' },
      { type: 'binary', op: '^' },
      { type: 'digit', value: '2' },
      { type: 'equals' },
    )
    assert.equal(s.display, '512')
  })

  it('sin 90 deg = 1', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    press(e, { type: 'setAngle', unit: 'deg' })
    const s = press(
      e,
      { type: 'digit', value: '9' },
      { type: 'digit', value: '0' },
      { type: 'unary', op: 'sin' },
    )
    assert.equal(s.display, '1')
  })

  it('asin 1 deg = 90', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    press(e, { type: 'setAngle', unit: 'deg' })
    const s = press(e, { type: 'digit', value: '1' }, { type: 'unary', op: 'asin' })
    assert.equal(s.display, '90')
  })

  it('factorial 6 = 720', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(e, { type: 'digit', value: '6' }, { type: 'unary', op: 'fact' })
    assert.equal(s.display, '720')
  })

  it('mod 17 mod 5 = 2', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(
      e,
      { type: 'digit', value: '1' },
      { type: 'digit', value: '7' },
      { type: 'binary', op: 'mod' },
      { type: 'digit', value: '5' },
      { type: 'equals' },
    )
    assert.equal(s.display, '2')
  })

  it('yroot: 8 yroot 3 = 2', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(
      e,
      { type: 'digit', value: '8' },
      { type: 'binary', op: 'yroot' },
      { type: 'digit', value: '3' },
      { type: 'equals' },
    )
    assert.equal(s.display, '2')
  })

  it('cbrt of 27 is 3', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(
      e,
      { type: 'digit', value: '2' },
      { type: 'digit', value: '7' },
      { type: 'unary', op: 'cbrt' },
    )
    assert.equal(s.display, '3')
  })

  it('toggleSecond flips second flag', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    let s = press(e, { type: 'toggleSecond' })
    assert.equal(s.second, true)
    s = press(e, { type: 'toggleSecond' })
    assert.equal(s.second, false)
  })

  it('pi constant is approx 3.14159', () => {
    const e = new CalcEngine()
    press(e, { type: 'setMode', mode: 'scientific' })
    const s = press(e, { type: 'const', name: 'pi' })
    assert.ok(Number(s.display) > 3.14 && Number(s.display) < 3.15)
  })
})
