/**
 * Node built-in test runner (no deps).
 * Run: node --test src/engine/engine.test.js
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { CalcEngine } from './engine.js'
import { formatNumber, factorial } from './math.js'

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
})

describe('factorial', () => {
  it('computes small factorials', () => {
    assert.equal(factorial(5), 120)
  })
  it('rejects negatives', () => {
    assert.throws(() => factorial(-1))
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

  it('sqrt of 9 is 3', () => {
    const e = new CalcEngine()
    const s = press(
      e,
      { type: 'digit', value: '9' },
      { type: 'unary', op: '√' },
    )
    assert.equal(s.display, '3')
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
})
