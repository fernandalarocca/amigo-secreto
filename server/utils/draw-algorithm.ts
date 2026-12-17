import { randomInt } from 'node:crypto'
import type { DrawPair } from '../../shared/types/domain'

export interface DrawRestrictionEdge {
  giverId: string
  receiverId: string
}

export interface DrawFeasibilityResult {
  feasible: boolean
  reason?: string
}

/**
 * Embaralha um array no local usando Fisher-Yates com aleatoriedade criptograficamente segura (crypto.randomInt).
 */
export function cryptoShuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1)
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr
}

function buildGraph(participantIds: string[], restrictions: DrawRestrictionEdge[]) {
  const n = participantIds.length
  const idToIndex = new Map<string, number>()
  participantIds.forEach((id, idx) => idToIndex.set(id, idx))

  const blocked = Array.from({ length: n }, () => new Set<number>())
  for (let i = 0; i < n; i++) {
    blocked[i]!.add(i) // Proíbe sortear a si mesmo
  }

  for (const r of restrictions) {
    const g = idToIndex.get(r.giverId)
    const rec = idToIndex.get(r.receiverId)
    if (g !== undefined && rec !== undefined) {
      blocked[g]!.add(rec)
    }
  }

  const adj: number[][] = Array.from({ length: n }, (_, i) => {
    const neighbors: number[] = []
    for (let j = 0; j < n; j++) {
      if (!blocked[i]!.has(j)) {
        neighbors.push(j)
      }
    }
    return cryptoShuffle(neighbors)
  })

  return { n, adj, blocked }
}

/**
 * Algoritmo de Hopcroft-Karp para encontrar emparelhamento máximo em grafo bipartido.
 * Complexidade: O(E * sqrt(V)). Garante detecção exata de combinações impossíveis.
 */
function hopcroftKarp(n: number, adj: number[][]): { matchSize: number; pairU: Int32Array; pairV: Int32Array } {
  const pairU = new Int32Array(n).fill(-1)
  const pairV = new Int32Array(n).fill(-1)
  const dist = new Int32Array(n)
  const INF = 1e9

  const queue = new Int32Array(n)

  function bfs(): boolean {
    let head = 0
    let tail = 0
    let foundAugmenting = false

    for (let u = 0; u < n; u++) {
      if (pairU[u] === -1) {
        dist[u] = 0
        queue[tail++] = u
      } else {
        dist[u] = INF
      }
    }

    while (head < tail) {
      const u = queue[head++]!
      for (const v of adj[u]!) {
        const nextU = pairV[v]!
        if (nextU === -1) {
          foundAugmenting = true
        } else if (dist[nextU] === INF) {
          dist[nextU] = dist[u]! + 1
          queue[tail++] = nextU
        }
      }
    }

    return foundAugmenting
  }

  function dfs(u: number): boolean {
    for (const v of adj[u]!) {
      const nextU = pairV[v]!
      if (nextU === -1 || (dist[nextU] === dist[u]! + 1 && dfs(nextU))) {
        pairU[u] = v
        pairV[v] = u
        return true
      }
    }
    dist[u] = INF
    return false
  }

  let matchSize = 0
  while (bfs()) {
    for (let u = 0; u < n; u++) {
      if (pairU[u] === -1 && dfs(u)) {
        matchSize++
      }
    }
  }

  return { matchSize, pairU, pairV }
}

/**
 * Verifica se existe ao menos uma combinação válida para o sorteio considerando todas as restrições.
 */
export function checkDrawFeasibility(
  participantIds: string[],
  restrictions: DrawRestrictionEdge[],
): DrawFeasibilityResult {
  const uniqueIds = new Set(participantIds)
  if (uniqueIds.size !== participantIds.length) {
    return { feasible: false, reason: 'Existem participantes duplicados na lista.' }
  }
  if (participantIds.length < 3) {
    return { feasible: false, reason: 'São necessários pelo menos 3 participantes para o sorteio.' }
  }

  const { n, adj } = buildGraph(participantIds, restrictions)

  for (let i = 0; i < n; i++) {
    if (adj[i]!.length === 0) {
      return {
        feasible: false,
        reason: 'Um ou mais participantes ficaram sem nenhuma opção disponível devido às restrições.',
      }
    }
  }

  const { matchSize } = hopcroftKarp(n, adj)
  if (matchSize < n) {
    return {
      feasible: false,
      reason:
        'As restrições cadastradas tornam o sorteio matematicamente impossível (não existe combinação em que todos tirem e sejam tirados).',
    }
  }

  return { feasible: true }
}

/**
 * Valida rigorosamente todas as invariantes obrigatórias do resultado do sorteio.
 */
export function assertDrawInvariants(
  participantIds: string[],
  restrictions: DrawRestrictionEdge[],
  pairs: DrawPair[],
): void {
  const expectedSet = new Set(participantIds)
  if (uniqueCount(participantIds) !== participantIds.length) {
    throw new Error('Lista de participantes contém IDs duplicados.')
  }
  if (participantIds.length < 3) {
    throw new Error('São necessários pelo menos 3 participantes.')
  }
  if (pairs.length !== participantIds.length) {
    throw new Error('Nem todos os participantes receberam um resultado.')
  }

  const restrictedSet = new Set(restrictions.map((r) => `${r.giverId}::${r.receiverId}`))
  const givers = new Set<string>()
  const receivers = new Set<string>()

  for (const pair of pairs) {
    if (!expectedSet.has(pair.participantId) || !expectedSet.has(pair.drawnParticipantId)) {
      throw new Error('O resultado contém participante fora do evento.')
    }
    if (pair.participantId === pair.drawnParticipantId) {
      throw new Error('Violação de invariante: participante tirou a si mesmo.')
    }
    if (restrictedSet.has(`${pair.participantId}::${pair.drawnParticipantId}`)) {
      throw new Error('Violação de invariante: restrição de sorteio desrespeitada.')
    }
    if (givers.has(pair.participantId)) {
      throw new Error('Violação de invariante: participante sorteou mais de uma pessoa.')
    }
    if (receivers.has(pair.drawnParticipantId)) {
      throw new Error('Violação de invariante: participante foi sorteado mais de uma vez.')
    }
    givers.add(pair.participantId)
    receivers.add(pair.drawnParticipantId)
  }

  if (givers.size !== participantIds.length || receivers.size !== participantIds.length) {
    throw new Error('Violação de invariante: cobertura incompleta de participantes.')
  }
}

function uniqueCount(arr: string[]): number {
  return new Set(arr).size
}

/**
 * Executa o sorteio justo, criptograficamente aleatório e garantidamente completo
 * utilizando emparelhamento perfeito em grafo bipartido com caminho aumentante e permutação aleatória.
 */
export function generateSecretSantaDraw(
  participantIds: string[],
  restrictions: DrawRestrictionEdge[],
): DrawPair[] {
  const uniqueIds = new Set(participantIds)
  if (uniqueIds.size !== participantIds.length) {
    throw new Error('IDs de participantes duplicados.')
  }
  if (participantIds.length < 3) {
    throw new Error('São necessários pelo menos 3 participantes.')
  }

  const { n, adj, blocked } = buildGraph(participantIds, restrictions)
  const { matchSize, pairU, pairV } = hopcroftKarp(n, adj)

  if (matchSize < n) {
    throw new Error(
      'Não foi possível realizar o sorteio: as restrições atuais não possuem nenhuma combinação válida.',
    )
  }

  // Agora fixamos cada participante em ordem aleatória mantendo um emparelhamento perfeito válido
  // no subgrafo restante via verificação de caminho aumentante (Teorema de Berge).
  const fixedU = new Uint8Array(n)
  const fixedV = new Uint8Array(n)
  const finalMatch = new Int32Array(n).fill(-1)

  const order = cryptoShuffle(Array.from({ length: n }, (_, idx) => idx))

  function tryFixChoice(u: number, v: number): boolean {
    if (pairU[u] === v) {
      fixedU[u] = 1
      fixedV[v] = 1
      finalMatch[u] = v
      return true
    }

    const v0 = pairU[u]!
    const u0 = pairV[v]!

    // Tenta encontrar caminho aumentante de u0 até v0 no subgrafo não-fixado excluindo u e v
    const visitedV = new Uint8Array(n)
    const parentU = new Int32Array(n).fill(-1)
    const parentV = new Int32Array(n).fill(-1)
    const queue: number[] = [u0]
    let found = false

    while (queue.length > 0 && !found) {
      const currU = queue.shift()!
      for (const candV of adj[currU]!) {
        if (candV === v || fixedV[candV] || visitedV[candV]) continue
        visitedV[candV] = 1
        parentV[candV] = currU

        if (candV === v0) {
          found = true
          break
        }

        const nextU = pairV[candV]!
        if (nextU !== -1 && nextU !== u && !fixedU[nextU]) {
          parentU[nextU] = candV
          queue.push(nextU)
        }
      }
    }

    if (!found) {
      return false
    }

    // Inverte o caminho aumentante para restaurar o emparelhamento perfeito no restante
    let currV = v0
    while (currV !== -1) {
      const currU = parentV[currV]!
      const prevV = parentU[currU]!
      pairU[currU] = currV
      pairV[currV] = currU
      currV = prevV
    }

    pairU[u] = v
    pairV[v] = u
    fixedU[u] = 1
    fixedV[v] = 1
    finalMatch[u] = v
    return true
  }

  for (const u of order) {
    const candidates = cryptoShuffle(adj[u]!)
    let chosen = false
    for (const v of candidates) {
      if (fixedV[v]) continue
      if (tryFixChoice(u, v)) {
        chosen = true
        break
      }
    }
    if (!chosen) {
      throw new Error('Falha inesperada ao construir emparelhamento válido.')
    }
  }

  // Mistura adicional criptográfica via trocas 2-opt válidas preservando restrições
  const swapRounds = n * 3
  for (let r = 0; r < swapRounds; r++) {
    const u1 = randomInt(0, n)
    const u2 = randomInt(0, n)
    if (u1 === u2) continue
    const v1 = finalMatch[u1]!
    const v2 = finalMatch[u2]!
    if (!blocked[u1]!.has(v2) && !blocked[u2]!.has(v1)) {
      finalMatch[u1] = v2
      finalMatch[u2] = v1
    }
  }

  const pairs: DrawPair[] = participantIds.map((id, idx) => ({
    participantId: id,
    drawnParticipantId: participantIds[finalMatch[idx]!]!,
  }))

  assertDrawInvariants(participantIds, restrictions, pairs)
  return pairs
}
