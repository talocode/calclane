/**
 * CalcLane MCP server — stdio JSON-RPC tools for agents.
 * Tools run local engine by default (free). Use remote:true + TALOCODE_API_KEY for hosted.
 */

import { createCalcLaneClient } from '../client.js'
import { CALCLANE_VERSION } from '../version.js'
import type { CalcCommand } from '../engine.js'

const client = createCalcLaneClient({ preferLocal: true })

const tools = [
  {
    name: 'calclane_evaluate',
    description:
      'Evaluate a math expression (standard or scientific). Supports + - * / ^, parentheses, sin/cos/tan, log/ln, sqrt, fact, pi, e. Local free by default; set remote true for hosted API (1 credit).',
    inputSchema: {
      type: 'object',
      properties: {
        expression: { type: 'string', description: 'Math expression, e.g. "2 + 3 * 4" or "sin(90)"' },
        mode: { type: 'string', enum: ['standard', 'scientific'], description: 'Evaluation mode (default scientific)' },
        angle: { type: 'string', enum: ['deg', 'rad', 'grad'], description: 'Angle unit for trig (default deg)' },
        remote: { type: 'boolean', description: 'Use hosted Talocode API (requires TALOCODE_API_KEY)' },
      },
      required: ['expression'],
    },
  },
  {
    name: 'calclane_dispatch',
    description:
      'Run calculator engine commands (digit, binary, unary, equals, memory, etc.). For full calculator state machine.',
    inputSchema: {
      type: 'object',
      properties: {
        commands: {
          type: 'array',
          description: 'Array of engine commands',
          items: { type: 'object' },
        },
        mode: { type: 'string', enum: ['standard', 'scientific'] },
        angle: { type: 'string', enum: ['deg', 'rad', 'grad'] },
        remote: { type: 'boolean' },
      },
      required: ['commands'],
    },
  },
  {
    name: 'calclane_health',
    description: 'CalcLane health check (local or hosted).',
    inputSchema: {
      type: 'object',
      properties: {
        remote: { type: 'boolean' },
      },
    },
  },
  {
    name: 'calclane_pricing',
    description: 'Credit pricing for hosted CalcLane API.',
    inputSchema: {
      type: 'object',
      properties: {
        remote: { type: 'boolean' },
      },
    },
  },
  {
    name: 'calclane_capabilities',
    description: 'List CalcLane modes, features, and endpoints.',
    inputSchema: {
      type: 'object',
      properties: {
        remote: { type: 'boolean' },
      },
    },
  },
]

async function handleToolCall(name: string, args: Record<string, unknown>) {
  const remote = Boolean(args.remote)
  switch (name) {
    case 'calclane_evaluate': {
      const expression = String(args.expression ?? '')
      const mode = args.mode === 'standard' ? 'standard' : 'scientific'
      const angle =
        args.angle === 'rad' || args.angle === 'grad' ? (args.angle as 'rad' | 'grad') : 'deg'
      if (remote) return client.evaluateRemote(expression, { mode, angle })
      return client.evaluateLocal(expression, { mode, angle })
    }
    case 'calclane_dispatch': {
      const commands = args.commands as CalcCommand[]
      const mode = args.mode === 'standard' || args.mode === 'scientific' ? args.mode : undefined
      const angle =
        args.angle === 'deg' || args.angle === 'rad' || args.angle === 'grad'
          ? args.angle
          : undefined
      if (remote) return client.dispatchRemote({ commands, mode, angle })
      return client.dispatchLocal({ commands, mode, angle })
    }
    case 'calclane_health':
      return client.health()
    case 'calclane_pricing':
      return client.pricing()
    case 'calclane_capabilities':
      return client.capabilities()
    default:
      throw new Error(`Unknown tool: ${name}`)
  }
}

function send(msg: unknown) {
  process.stdout.write(JSON.stringify(msg) + '\n')
}

export async function startMcpServer() {
  // Minimal stdio MCP-compatible tool loop (list + call)
  process.stdin.setEncoding('utf8')
  let buffer = ''

  process.stderr.write(
    `CalcLane MCP v${CALCLANE_VERSION} ready (tools: ${tools.map((t) => t.name).join(', ')})\n`,
  )

  // Announce tools on start for simple agent hosts
  send({
    jsonrpc: '2.0',
    method: 'notifications/tools/list_changed',
    params: {},
  })

  process.stdin.on('data', async (chunk) => {
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      let msg: {
        jsonrpc?: string
        id?: string | number
        method?: string
        params?: Record<string, unknown>
      }
      try {
        msg = JSON.parse(trimmed)
      } catch {
        continue
      }

      if (msg.method === 'initialize') {
        send({
          jsonrpc: '2.0',
          id: msg.id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'calclane', version: CALCLANE_VERSION },
          },
        })
        continue
      }

      if (msg.method === 'tools/list' || msg.method === 'list_tools') {
        send({
          jsonrpc: '2.0',
          id: msg.id,
          result: { tools },
        })
        continue
      }

      if (msg.method === 'tools/call' || msg.method === 'call_tool') {
        const params = msg.params || {}
        const name = String(params.name || '')
        const args = (params.arguments || params.args || {}) as Record<string, unknown>
        try {
          const result = await handleToolCall(name, args)
          send({
            jsonrpc: '2.0',
            id: msg.id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
              structuredContent: result,
            },
          })
        } catch (e) {
          send({
            jsonrpc: '2.0',
            id: msg.id,
            error: {
              code: -32000,
              message: e instanceof Error ? e.message : String(e),
            },
          })
        }
        continue
      }

      if (msg.method === 'ping') {
        send({ jsonrpc: '2.0', id: msg.id, result: {} })
      }
    }
  })
}

export { tools, handleToolCall }

// CLI entry when run directly
const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('mcp/server.js') || process.argv[1].endsWith('mcp/server.ts'))

if (isMain) {
  startMcpServer()
}
