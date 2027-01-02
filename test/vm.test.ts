import type { Entity, Environment } from '../src'
import { expect, it } from 'vitest'
import { CONTEMPLATION, FLOCKS_GAMBIT, FLOCKS_REFL, GEMINI_DECOMP, GEMINI_GAMBIT, HERMES_GAMBIT, INTEGRATION_DISTIL, Iota, IRIS_GAMBIT, JESTERS_GAMBIT, LENGTH_PURIF, NOVICES_GAMBIT, Pattern, Player, ROTATION_GAMBIT, SINGLES_PURIF, THOTHS_GAMBIT, VACANT_REFL, VM } from '../src'

const me = Player.new('Astavie')
const env: Environment = {
  get caster(): Entity {
    return me
  },
}

it('thoths', () => {
  const iotas = Pattern.list(0, [1, 2, 3], [HERMES_GAMBIT], THOTHS_GAMBIT(1))
  const end = VM.START.run(env, ...iotas)
  expect(end.stack).toEqual([[0, 1, 0, 2, 0, 3]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})

it('iterator with iris', () => {
  const iotas = Pattern.list(
    VACANT_REFL,
    [
      ROTATION_GAMBIT,
      GEMINI_GAMBIT,
      NOVICES_GAMBIT,
      VACANT_REFL,
    ],
    IRIS_GAMBIT,
    GEMINI_DECOMP,
    LENGTH_PURIF,
    INTEGRATION_DISTIL,
    JESTERS_GAMBIT,
    HERMES_GAMBIT,
  )
  expect(iotas.length).toEqual(13)
  const start = VM.START.apply({ stack: { push: [Iota.from(5)] } })
  const end = start.run(env, ...iotas)
  expect(end.stack).toEqual([[0, 1, 2, 3, 4]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})

it('iterator with just hermes', () => {
  const iotas = Pattern.list(
    VACANT_REFL,
    [
      GEMINI_DECOMP,
      LENGTH_PURIF,
      INTEGRATION_DISTIL,
      JESTERS_GAMBIT,
      HERMES_GAMBIT,
    ],
    ROTATION_GAMBIT,
    GEMINI_GAMBIT,
    VACANT_REFL,
    JESTERS_GAMBIT,
    HERMES_GAMBIT,
  )
  expect(iotas.length).toEqual(13)
  const start = VM.START.apply({ stack: { push: [Iota.from(5)] } })
  const end = start.run(env, ...iotas)
  expect(end.stack).toEqual([[0, 1, 2, 3, 4]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})

it('iterator with flocks (stack unsafe)', () => {
  const iotas = Pattern.list(
    CONTEMPLATION,
    FLOCKS_REFL,
    JESTERS_GAMBIT,
    GEMINI_GAMBIT,
    FLOCKS_REFL,
    FLOCKS_GAMBIT,
    HERMES_GAMBIT,
    FLOCKS_REFL,
    FLOCKS_GAMBIT,
  )
  expect(iotas.length).toEqual(9)
  const start = VM.START.apply({ stack: { push: [Iota.from(5)] } })
  const end = start.run(env, ...iotas)
  expect(end.stack).toEqual([[0, 1, 2, 3, 4]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})

it('gemini gambit to list (stack safe)', () => {
  const iotas = Pattern.list(
    SINGLES_PURIF,
    CONTEMPLATION,
    GEMINI_GAMBIT,
    THOTHS_GAMBIT(1),
  )
  expect(iotas.length).toEqual(4)
  const start = VM.START.apply({ stack: { push: [Iota.from(null), Iota.from(5)] } })
  const end = start.run(env, ...iotas)
  expect(end.stack).toEqual([[null, null, null, null, null]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})

it('iterator with double thoth\'s', () => {
  const iotas = Pattern.list(
    SINGLES_PURIF,
    CONTEMPLATION,
    FLOCKS_REFL,
    JESTERS_GAMBIT,
    CONTEMPLATION,
    GEMINI_GAMBIT,
    THOTHS_GAMBIT(1),
    SINGLES_PURIF,
    CONTEMPLATION,
    HERMES_GAMBIT,
    THOTHS_GAMBIT(0),
  )
  expect(iotas.length).toEqual(11)
  const start = VM.START.apply({ stack: { push: [Iota.from(5)] } })
  const end = start.run(env, ...iotas)
  expect(end.stack).toEqual([[0, 1, 2, 3, 4]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})

it('iterator with flocks (stack safe)', () => {
  const iotas = Pattern.list(
    SINGLES_PURIF,
    CONTEMPLATION,
    FLOCKS_REFL,
    JESTERS_GAMBIT,
    [
      GEMINI_GAMBIT,
      FLOCKS_REFL,
      FLOCKS_GAMBIT,
      HERMES_GAMBIT,
    ],
    THOTHS_GAMBIT(1),
  )
  expect(iotas.length).toEqual(11)
  const start = VM.START.apply({ stack: { push: [Iota.from(5)] } })
  const end = start.run(env, ...iotas)
  expect(end.stack).toEqual([[0, 1, 2, 3, 4]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})

it('iterator with flocks 2 (stack safe)', () => {
  const iotas = Pattern.list(
    [
      FLOCKS_REFL,
    ],
    [
      JESTERS_GAMBIT,
      GEMINI_GAMBIT,
      FLOCKS_REFL,
      FLOCKS_GAMBIT,
      HERMES_GAMBIT,
    ],
    THOTHS_GAMBIT(1),
  )
  expect(iotas.length).toEqual(11)
  const start = VM.START.apply({ stack: { push: [Iota.from(5)] } })
  const end = start.run(env, ...iotas)
  expect(end.stack).toEqual([[0, 1, 2, 3, 4]].map(Iota.from))
  expect(end.parenthesized).toEqual([])
})
