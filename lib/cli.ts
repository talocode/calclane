#!/usr/bin/env node
import { createCalcLaneClient } from './client.js'
import { CALCLANE_VERSION } from './version.js'

function usage(): never {
  console.error(`CalcLane ${CALCLANE_VERSION} — calculator engine for agents & developers

Usage:
  calclane eval "<expression>" [--mode scientific|standard] [--angle deg|rad|grad] [--remote]
  calclane health [--remote]
  calclane pricing [--remote]
  calclane capabilities [--remote]
  calclane mcp
  calclane --help

Environment:
  TALOCODE_API_KEY     Hosted API key (api.talocode.site)
  TALOCODE_BASE_URL    Default https://api.talocode.site

Examples:
  calclane eval "2 + 3 * 4"
  calclane eval "sin(90)" --angle deg
  calclane eval "2^10" --remote
`)
  process.exit(1)
}

function parseArgs(argv: string[]) {
  const out: Record<string, string | boolean> = {}
  const positionals: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--help' || a === '-h') out.help = true
    else if (a === '--remote') out.remote = true
    else if (a.startsWith('--')) {
      const key = a.slice(2)
      const val = argv[i + 1]
      if (val && !val.startsWith('--')) {
        out[key] = val
        i++
      } else out[key] = true
    } else positionals.push(a)
  }
  return { out, positionals }
}

async function main() {
  const { out, positionals } = parseArgs(process.argv.slice(2))
  if (out.help || positionals.length === 0) usage()

  const command = positionals[0]
  const client = createCalcLaneClient({
    preferLocal: !out.remote,
  })

  try {
    if (command === 'mcp') {
      const { startMcpServer } = await import('./mcp/server.js')
      await startMcpServer()
      return
    }

    if (command === 'eval' || command === 'evaluate') {
      const expression = positionals.slice(1).join(' ') || String(out.expression || out.e || '')
      if (!expression) throw new Error('expression required')
      const mode = (out.mode as string) === 'standard' ? 'standard' : 'scientific'
      const angle =
        out.angle === 'rad' || out.angle === 'grad' ? (out.angle as 'rad' | 'grad') : 'deg'
      const result = out.remote
        ? await client.evaluateRemote(expression, { mode, angle })
        : client.evaluateLocal(expression, { mode, angle })
      process.stdout.write(JSON.stringify(result, null, 2) + '\n')
      if (!result.ok) process.exit(2)
      return
    }

    if (command === 'health') {
      const result = out.remote ? await client.health() : await client.health()
      process.stdout.write(JSON.stringify(result, null, 2) + '\n')
      return
    }

    if (command === 'pricing') {
      process.stdout.write(JSON.stringify(await client.pricing(), null, 2) + '\n')
      return
    }

    if (command === 'capabilities') {
      process.stdout.write(JSON.stringify(await client.capabilities(), null, 2) + '\n')
      return
    }

    usage()
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }
}

main()
