import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateExpression,
  runDispatch,
  CalcEngine,
  getCalcLanePricing,
  getCalcLaneCapabilities,
} from '../lib/index.js'

describe('evaluateExpression scientific', () => {
  it('precedence 2+3*4 = 14', () => {
    const r = evaluateExpression('2+3*4')
    assert.equal(r.ok, true)
    assert.equal(r.result, 14)
  })

  it('parentheses (2+3)*4 = 20', () => {
    const r = evaluateExpression('(2+3)*4')
    assert.equal(r.result, 20)
  })

  it('power 2^10 = 1024', () => {
    const r = evaluateExpression('2^10')
    assert.equal(r.result, 1024)
  })

  it('right-assoc 2^3^2 = 512', () => {
    const r = evaluateExpression('2^3^2')
    assert.equal(r.result, 512)
  })

  it('sin(90) deg = 1', () => {
    const r = evaluateExpression('sin(90)', { angle: 'deg' })
    assert.equal(r.result, 1)
  })

  it('sqrt and fact', () => {
    assert.equal(evaluateExpression('sqrt(9)').result, 3)
    assert.equal(evaluateExpression('fact(5)').result, 120)
    assert.equal(evaluateExpression('5!').result, 120)
  })

  it('pi constant', () => {
    const r = evaluateExpression('pi')
    assert.ok(r.result > 3.14 && r.result < 3.15)
  })

  it('rejects empty', () => {
    assert.equal(evaluateExpression('').ok, false)
  })
})

describe('evaluateExpression standard', () => {
  it('left-to-right 2+3*4 = 20', () => {
    const r = evaluateExpression('2+3*4', { mode: 'standard' })
    assert.equal(r.result, 20)
  })
})

describe('dispatch', () => {
  it('runs digit binary equals', () => {
    const r = runDispatch({
      mode: 'standard',
      commands: [
        { type: 'digit', value: '2' },
        { type: 'binary', op: '+' },
        { type: 'digit', value: '3' },
        { type: 'equals' },
      ],
    })
    assert.equal(r.ok, true)
    assert.equal(r.state.display, '5')
  })
})

describe('CalcEngine', () => {
  it('scientific precedence', () => {
    const e = new CalcEngine()
    e.dispatch({ type: 'setMode', mode: 'scientific' })
    e.dispatch({ type: 'digit', value: '2' })
    e.dispatch({ type: 'binary', op: '+' })
    e.dispatch({ type: 'digit', value: '3' })
    e.dispatch({ type: 'binary', op: '×' })
    e.dispatch({ type: 'digit', value: '4' })
    const s = e.dispatch({ type: 'equals' })
    assert.equal(s.display, '14')
  })
})

describe('meta', () => {
  it('pricing and capabilities', () => {
    assert.equal(getCalcLanePricing().product, 'calclane')
    assert.equal(getCalcLanePricing().credits['calclane.evaluate'], 1)
    assert.ok(getCalcLaneCapabilities().endpoints.some((x) => x.includes('evaluate')))
  })
})
