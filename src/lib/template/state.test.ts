import { describe, expect, it } from 'vitest'

import { DESIGN_KINDS, applyKind, createDefaultDesign } from './state'

describe('switching kinds', () => {
  it('keeps the chosen background', () => {
    let d = createDefaultDesign()
    const spec = d.gradientSpec
    for (const { value } of [...DESIGN_KINDS, ...DESIGN_KINDS]) {
      d = applyKind(d, value)
      expect(d.gradientSpec).toEqual(spec)
    }
  })
})
