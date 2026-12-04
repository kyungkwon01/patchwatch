import { describe, expect, it } from 'vitest'
import { patchLabel, recentPatches } from './ddragon'

describe('recentPatches', () => {
  it('keeps real versions, newest first, and drops odd entries', () => {
    expect(recentPatches(['16.23.1', '16.22.1', 'lolpatch_7.20', '16.21.1'])).toEqual(['16.23.1', '16.22.1', '16.21.1'])
  })

  it('stops at the limit', () => {
    expect(recentPatches(['3.1.1', '2.1.1', '1.1.1'], 2)).toEqual(['3.1.1', '2.1.1'])
  })
})

describe('patchLabel', () => {
  it('drops the last number', () => {
    expect(patchLabel('16.23.1')).toBe('16.23')
  })
})
