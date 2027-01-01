import type { Iota } from './iota'
import type { ContinuationFrame } from './vm'

export interface Change {
  special?: 'consider' | 'intro' | 'retro' | 'reset' | 'simulate'
  escape?: Iota
  stack?: ArrayChange<Iota>
  frames?: ArrayChange<ContinuationFrame>
}

export interface ArrayChange<T> {
  // operations are applied in the order they are defined
  set?: readonly T[]
  pop?: number
  push?: readonly T[]
}

export function arrayChangeMap<T, U>(diff: ArrayChange<T>, f: (t: T) => U): ArrayChange<U> {
  return {
    set: diff.set?.map(f),
    pop: diff.pop,
    push: diff.push?.map(f),
  }
}

export function arrayApply<T>(arr: readonly T[], diff: ArrayChange<T>): readonly T[] {
  if (diff.set) {
    arr = diff.set
  }
  if (diff.pop) {
    arr = arr.toSpliced(arr.length - diff.pop, diff.pop)
  }
  if (diff.push) {
    arr = [...arr, ...diff.push]
  }
  return arr
}
