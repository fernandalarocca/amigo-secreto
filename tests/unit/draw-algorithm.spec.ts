import { describe, expect, it } from 'vitest'
import {
  assertDrawInvariants,
  checkDrawFeasibility,
  generateSecretSantaDraw,
  type DrawRestrictionEdge,
} from '../../server/utils/draw-algorithm'

function makeIds(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `p-${i + 1}`)
}

describe('Algoritmo de sorteio de Amigo Secreto', () => {
  it('realiza sorteio válido com exatamente 3 participantes', () => {
    const ids = makeIds(3)
    const pairs = generateSecretSantaDraw(ids, [])
    assertDrawInvariants(ids, [], pairs)
    expect(pairs).toHaveLength(3)
  })

  it('realiza sorteio válido com quantidade par (8) e ímpar (7) de participantes', () => {
    for (const count of [7, 8]) {
      const ids = makeIds(count)
      const pairs = generateSecretSantaDraw(ids, [])
      assertDrawInvariants(ids, [], pairs)
    }
  })

  it('realiza sorteio válido e rápido com grande quantidade de participantes (200)', () => {
    const ids = makeIds(200)
    const restrictions: DrawRestrictionEdge[] = []
    for (let i = 0; i < 100; i += 2) {
      restrictions.push({ giverId: ids[i]!, receiverId: ids[i + 1]! })
      restrictions.push({ giverId: ids[i + 1]!, receiverId: ids[i]! })
    }
    const start = performance.now()
    const pairs = generateSecretSantaDraw(ids, restrictions)
    const elapsedMs = performance.now() - start

    assertDrawInvariants(ids, restrictions, pairs)
    expect(elapsedMs).toBeLessThan(1500)
  })

  it('respeita restrições individuais e recíprocas rigorosamente', () => {
    const ids = ['ana', 'bruno', 'carla', 'daniel']
    const restrictions: DrawRestrictionEdge[] = [
      { giverId: 'ana', receiverId: 'bruno' }, // individual
      { giverId: 'carla', receiverId: 'daniel' }, // recíproca
      { giverId: 'daniel', receiverId: 'carla' },
    ]

    for (let round = 0; round < 50; round++) {
      const pairs = generateSecretSantaDraw(ids, restrictions)
      assertDrawInvariants(ids, restrictions, pairs)
      expect(pairs.find((p) => p.participantId === 'ana')?.drawnParticipantId).not.toBe('bruno')
      expect(pairs.find((p) => p.participantId === 'carla')?.drawnParticipantId).not.toBe('daniel')
      expect(pairs.find((p) => p.participantId === 'daniel')?.drawnParticipantId).not.toBe('carla')
    }
  })

  it('detecta combinações impossíveis sem entrar em loop infinito', () => {
    // 3 pessoas onde A não tira B e A não tira C -> A não tem ninguém!
    const ids3 = ['A', 'B', 'C']
    const impossible1: DrawRestrictionEdge[] = [
      { giverId: 'A', receiverId: 'B' },
      { giverId: 'A', receiverId: 'C' },
    ]
    const check1 = checkDrawFeasibility(ids3, impossible1)
    expect(check1.feasible).toBe(false)
    expect(() => generateSecretSantaDraw(ids3, impossible1)).toThrow()

    // 4 pessoas onde A, B e C só podem tirar D (violação do Teorema de Hall)
    const ids4 = ['A', 'B', 'C', 'D']
    const impossibleHall: DrawRestrictionEdge[] = [
      { giverId: 'A', receiverId: 'B' },
      { giverId: 'A', receiverId: 'C' },
      { giverId: 'B', receiverId: 'A' },
      { giverId: 'B', receiverId: 'C' },
      { giverId: 'C', receiverId: 'A' },
      { giverId: 'C', receiverId: 'B' },
    ]
    const check2 = checkDrawFeasibility(ids4, impossibleHall)
    expect(check2.feasible).toBe(false)
    expect(() => generateSecretSantaDraw(ids4, impossibleHall)).toThrow()
  })

  it('mantém todas as invariantes em 300 execuções repetidas com tamanhos variados e restrições', () => {
    const sizes = [3, 4, 5, 6, 9, 15, 25]
    for (let iter = 0; iter < 300; iter++) {
      const size = sizes[iter % sizes.length]!
      const ids = makeIds(size)
      const restrictions: DrawRestrictionEdge[] = []
      if (size >= 4) {
        restrictions.push({ giverId: ids[0]!, receiverId: ids[1]! })
        restrictions.push({ giverId: ids[1]!, receiverId: ids[0]! })
      }
      if (size >= 6) {
        restrictions.push({ giverId: ids[2]!, receiverId: ids[3]! })
      }

      const pairs = generateSecretSantaDraw(ids, restrictions)
      assertDrawInvariants(ids, restrictions, pairs)
    }
  })
})
