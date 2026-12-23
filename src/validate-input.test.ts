import { describe, it, expect } from 'bun:test'
import { validateInput, networkWatch } from './api-schema'

// Request bodies are checked item by item, however long a list is (virta #5841). tosijs-schema
// sampled lists of 194+ items through 1.15, so one wrong-typed entry in a long list was accepted.
describe('validateInput checks every item of a long list (#5841)', () => {
  const patterns = (n: number) => Array.from({ length: n }, (_, i) => `^https://example\\.com/${i}`)

  it('refuses a long list with one bad entry, wherever it is', () => {
    for (const at of [1, 100, 250, 498]) {
      const list: unknown[] = patterns(500)
      list[at] = 42
      const result = validateInput(networkWatch, { excludePatterns: list })
      expect(result.valid).toBe(false)
      expect(result.error).toContain('excludePatterns')
    }
  })

  it('control: the same long list, all strings, is accepted', () => {
    expect(validateInput(networkWatch, { excludePatterns: patterns(500) })).toEqual({ valid: true, error: undefined })
  })
})
