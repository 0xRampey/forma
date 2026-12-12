// Per-cast random streams keep comparisons reproducible without patching Math.random.
let source = Math.random
export const random = () => source()
export function stream(seed) {
  const next = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  return fn => {
    const previous = source
    source = next
    try { return fn() } finally { source = previous }
  }
}
