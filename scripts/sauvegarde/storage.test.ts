import { describe, expect, it } from 'vitest'
// @ts-expect-error script Node en JavaScript, sans types
import { isFolder, listAll, safeJoin } from './storage.mjs'

describe('copie du Storage', () => {
  it('parcourt les dossiers et pagine par 1 000', async () => {
    const tree: Record<string, { name: string; id: string | null }[]> = {
      '': [{ name: 'hh-1', id: null }],
      'hh-1': [{ name: 'booking', id: null }, { name: 'note.txt', id: 'f0' }],
      'hh-1/booking': Array.from({ length: 1001 }, (_, i) => ({ name: `f${String(i).padStart(4, '0')}.pdf`, id: `x${i}` })),
    }
    const list = async (prefix: string, offset: number) => tree[prefix].slice(offset, offset + 1000)
    const paths: string[] = await listAll(list)
    expect(paths).toHaveLength(1002)
    expect(paths.at(-1)).toBe('hh-1/note.txt')
    expect(paths[0]).toBe('hh-1/booking/f0000.pdf')
  })

  it('reconnaît un dossier et refuse un chemin qui sort du dossier', () => {
    expect(isFolder({ name: 'a', id: null })).toBe(true)
    expect(isFolder({ name: 'a', id: '1' })).toBe(false)
    expect(safeJoin('/tmp/s', 'attachments', 'hh-1/a.pdf')).toBe('/tmp/s/attachments/hh-1/a.pdf')
    expect(() => safeJoin('/tmp/s', 'attachments', 'hh-1/../../etc/passwd')).toThrow()
  })
})
