/** Safe math helpers for CalcLane engine. */

const MAX_FACT = 170

export function toRadians(value, unit) {
  switch (unit) {
    case 'deg':
      return (value * Math.PI) / 180
    case 'grad':
      return (value * Math.PI) / 200
    default:
      return value
  }
}

export function fromRadians(value, unit) {
  switch (unit) {
    case 'deg':
      return (value * 180) / Math.PI
    case 'grad':
      return (value * 200) / Math.PI
    default:
      return value
  }
}

export function factorial(n) {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    throw new Error('Invalid input')
  }
  if (n > MAX_FACT) {
    throw new Error('Overflow')
  }
  let result = 1
  for (let i = 2; i <= n; i++) {
    result *= i
  }
  return result
}

/**
 * Format a finite number for the display.
 * Uses scientific notation for very large/small magnitudes.
 */
export function formatNumber(n, fe = false) {
  if (!Number.isFinite(n)) {
    throw new Error('Overflow')
  }
  if (Object.is(n, -0)) {
    return '0'
  }
  if (fe) {
    return cleanExp(n.toExponential(10))
  }

  const abs = Math.abs(n)
  if (abs !== 0 && (abs >= 1e16 || abs < 1e-10)) {
    return cleanExp(n.toExponential(10))
  }

  let s = n.toPrecision(15)
  if (/e/i.test(s)) {
    return cleanExp(s)
  }
  if (s.includes('.')) {
    s = s.replace(/\.?0+$/, '')
  }
  return s === '-0' ? '0' : s
}

function cleanExp(s) {
  return s
    .replace(/(\.\d*?)0+e/i, '$1e')
    .replace(/\.e/i, 'e')
    .replace(/e\+/i, 'e')
}

export function parseDisplay(display) {
  if (typeof display !== 'string' || display.trim() === '') {
    throw new Error('Invalid input')
  }
  const n = Number(display)
  if (!Number.isFinite(n)) {
    throw new Error('Invalid input')
  }
  return n
}
