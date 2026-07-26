import { CalcEngine, type CalcCommand, type CalcMode, type AngleUnit } from './engine.js'
import { evaluateExpression, type EvaluateOptions, type EvaluateResult } from './evaluate.js'
import { CALCLANE_VERSION } from './version.js'

export const CALCLANE_CREDITS = {
  'calclane.evaluate': 1,
  'calclane.dispatch': 1,
} as const

export function getCalcLanePricing() {
  return {
    product: 'calclane',
    currency: 'credits',
    credits: { ...CALCLANE_CREDITS },
    note: 'Local SDK/CLI evaluation is free and offline. Hosted API meters credits per call.',
    version: CALCLANE_VERSION,
  }
}

export function getCalcLaneCapabilities() {
  return {
    product: 'calclane',
    version: CALCLANE_VERSION,
    modes: ['standard', 'scientific'],
    angles: ['deg', 'rad', 'grad'],
    features: [
      'expression-evaluate',
      'command-dispatch',
      'memory',
      'history',
      'trig',
      'logs',
      'powers',
      'roots',
      'factorial',
    ],
    endpoints: [
      'GET /v1/calclane/health',
      'GET /v1/calclane/pricing',
      'GET /v1/calclane/capabilities',
      'POST /v1/calclane/evaluate',
      'POST /v1/calclane/dispatch',
    ],
    local: {
      npm: '@talocode/calclane',
      pypi: 'talocode-calclane',
      cli: 'calclane',
      mcp: 'npx @talocode/calclane mcp',
    },
  }
}

export function runEvaluate(
  expression: string,
  options: EvaluateOptions = {},
): EvaluateResult {
  return evaluateExpression(expression, options)
}

export function runDispatch(input: {
  commands: CalcCommand[]
  mode?: CalcMode
  angle?: AngleUnit
}): {
  ok: boolean
  state: ReturnType<CalcEngine['getState']>
  engine: 'calclane'
  version: string
  error?: string
} {
  const engine = new CalcEngine()
  if (input.mode) engine.dispatch({ type: 'setMode', mode: input.mode })
  if (input.angle) engine.dispatch({ type: 'setAngle', unit: input.angle })
  if (!Array.isArray(input.commands) || input.commands.length === 0) {
    return {
      ok: false,
      state: engine.getState(),
      engine: 'calclane',
      version: CALCLANE_VERSION,
      error: 'commands array is required',
    }
  }
  let state = engine.getState()
  for (const cmd of input.commands) {
    state = engine.dispatch(cmd)
  }
  return {
    ok: !state.error,
    state,
    engine: 'calclane',
    version: CALCLANE_VERSION,
    error: state.error ?? undefined,
  }
}
