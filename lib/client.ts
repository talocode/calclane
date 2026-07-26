import { runDispatch, runEvaluate, getCalcLanePricing, getCalcLaneCapabilities } from './api.js'
import type { EvaluateOptions, EvaluateResult } from './evaluate.js'
import type { CalcCommand, CalcMode, AngleUnit } from './engine.js'
import { CALCLANE_VERSION } from './version.js'

export class CalcLaneError extends Error {
  code?: string
  status?: number
  constructor(message: string, options?: { code?: string; status?: number }) {
    super(message)
    this.name = 'CalcLaneError'
    this.code = options?.code
    this.status = options?.status
  }
}

export interface CalcLaneClientOptions {
  apiKey?: string
  baseUrl?: string
  /**
   * When true (default), evaluate/dispatch run offline unless `remote: true` is passed.
   * Set false to always prefer hosted API when a key is present.
   */
  preferLocal?: boolean
  timeoutMs?: number
}

export class CalcLaneClient {
  private apiKey: string | undefined
  private baseUrl: string
  private preferLocal: boolean
  private timeoutMs: number

  constructor(options: CalcLaneClientOptions = {}) {
    this.apiKey = options.apiKey || process.env.TALOCODE_API_KEY
    this.baseUrl = (
      options.baseUrl ||
      process.env.TALOCODE_BASE_URL ||
      'https://api.talocode.site'
    ).replace(/\/+$/, '')
    this.preferLocal = options.preferLocal !== false
    this.timeoutMs = options.timeoutMs ?? 30_000
  }

  private resolvePath(path: string): string {
    if (
      this.baseUrl.endsWith('/calclane') &&
      (path === '/v1/calclane' || path.startsWith('/v1/calclane/'))
    ) {
      const rest = path.slice('/v1/calclane'.length) || '/health'
      return rest.startsWith('/') ? rest : `/${rest}`
    }
    return path
  }

  private shouldUseRemote(remoteFlag?: boolean): boolean {
    if (remoteFlag === true) return true
    if (remoteFlag === false) return false
    if (this.preferLocal) return false
    return Boolean(this.apiKey)
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`
      headers['X-Api-Key'] = this.apiKey
    }
    const url = `${this.baseUrl}${this.resolvePath(path)}`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string | { message?: string; code?: string }
          code?: string
        }
        const message =
          typeof data.error === 'string'
            ? data.error
            : data.error?.message || `Request failed (${response.status})`
        const code = typeof data.error === 'object' ? data.error?.code : data.code
        throw new CalcLaneError(message, { code, status: response.status })
      }
      return (await response.json()) as T
    } finally {
      clearTimeout(timer)
    }
  }

  /** Offline evaluate (no network, free). */
  evaluateLocal(expression: string, options: EvaluateOptions = {}): EvaluateResult {
    return runEvaluate(expression, options)
  }

  /**
   * Evaluate expression. Local by default; pass `{ remote: true }` for hosted API.
   */
  async evaluate(
    expression: string,
    options: EvaluateOptions & { remote?: boolean } = {},
  ): Promise<EvaluateResult & { usage?: unknown }> {
    if (this.shouldUseRemote(options.remote)) {
      return this.evaluateRemote(expression, options)
    }
    return runEvaluate(expression, options)
  }

  /** Hosted evaluate (requires TALOCODE_API_KEY). */
  evaluateRemote(expression: string, options: EvaluateOptions = {}) {
    if (!this.apiKey) {
      return Promise.reject(
        new CalcLaneError('TALOCODE_API_KEY required for hosted evaluate', {
          code: 'MISSING_API_KEY',
          status: 401,
        }),
      )
    }
    return this.request<EvaluateResult & { usage?: unknown }>('POST', '/v1/calclane/evaluate', {
      expression,
      mode: options.mode,
      angle: options.angle,
      fe: options.fe,
    })
  }

  dispatchLocal(input: { commands: CalcCommand[]; mode?: CalcMode; angle?: AngleUnit }) {
    return runDispatch(input)
  }

  async dispatch(
    input: { commands: CalcCommand[]; mode?: CalcMode; angle?: AngleUnit; remote?: boolean },
  ) {
    if (this.shouldUseRemote(input.remote)) {
      return this.dispatchRemote(input)
    }
    return runDispatch(input)
  }

  dispatchRemote(input: { commands: CalcCommand[]; mode?: CalcMode; angle?: AngleUnit }) {
    if (!this.apiKey) {
      return Promise.reject(
        new CalcLaneError('TALOCODE_API_KEY required for hosted dispatch', {
          code: 'MISSING_API_KEY',
          status: 401,
        }),
      )
    }
    return this.request('POST', '/v1/calclane/dispatch', {
      commands: input.commands,
      mode: input.mode,
      angle: input.angle,
    })
  }

  health(options: { remote?: boolean } = {}) {
    if (!this.shouldUseRemote(options.remote)) {
      return Promise.resolve({
        ok: true,
        service: 'calclane',
        version: CALCLANE_VERSION,
        mode: 'local' as const,
      })
    }
    return this.request<{ ok: boolean; service: string; version: string }>('GET', '/v1/calclane/health')
  }

  pricing(options: { remote?: boolean } = {}) {
    if (!this.shouldUseRemote(options.remote)) {
      return Promise.resolve(getCalcLanePricing())
    }
    return this.request<Record<string, unknown>>('GET', '/v1/calclane/pricing')
  }

  capabilities(options: { remote?: boolean } = {}) {
    if (!this.shouldUseRemote(options.remote)) {
      return Promise.resolve(getCalcLaneCapabilities())
    }
    return this.request<Record<string, unknown>>('GET', '/v1/calclane/capabilities')
  }
}

export function createCalcLaneClient(options?: CalcLaneClientOptions) {
  return new CalcLaneClient(options)
}
