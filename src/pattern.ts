import type { Change } from './change'
import type { Environment } from './eval'
import type { Iota } from './iota'
import type { Action } from './vm'
import { EvalSound, ResolvedPatternType } from './eval'
import { HexPattern } from './grid'
import { Boolean, Continuation, Double, IotaType, List, Null, Pattern, Vector3 } from './iota'
import { MishapInvalidPattern, MishapTooManyCloseParens } from './mishap'
import _numbers from './numbers_2000.json'
import { CastResult, FinishFrame, HermesFrame, ThothFrame } from './vm'

const numbers = _numbers as { [key: number]: string[] }

export const INTROSPECTION: Pattern = new Pattern('w qqq', 'Introspection', (vm) => {
  if (vm.parenCount === 0) {
    return new CastResult(INTROSPECTION, { special: 'intro' }, [], ResolvedPatternType.EVALUATED)
  }
  return new CastResult(INTROSPECTION, { special: 'intro', escape: INTROSPECTION }, [], ResolvedPatternType.ESCAPED)
}, true)
export const RETROSPECTION: Pattern = new Pattern('e eee', 'Retrospection', (vm) => {
  if (vm.parenCount === 0) {
    throw new MishapTooManyCloseParens()
  }
  if (vm.parenCount === 1) {
    return new CastResult(RETROSPECTION, { special: 'retro', stack: { push: [new List(...vm.parenthesized.map(p => p.iota))] } }, [], ResolvedPatternType.EVALUATED)
  }
  return new CastResult(RETROSPECTION, { special: 'retro', escape: RETROSPECTION }, [], ResolvedPatternType.ESCAPED)
}, true)
export const CONSIDERATION = new Pattern('w qqqaw', 'Consideration', { special: 'consider' }, true)

// abbreviations: refl, purif, distil, exal, decomp, disint, gambit
// (okay that last one wasn't an abbreviation but you get the idea)

export function refl(f: Iota | ((env: Environment) => Iota)): Action {
  if (typeof f === 'function') {
    return (_, env) => ({ stack: { push: [f(env)] } })
  }
  else {
    return { stack: { push: [f] } }
  }
}

export function action<const Types extends (IotaType<Iota> | null)[]>(tys: Types, f: (iotas: { [K in keyof Types]: Types[K] extends IotaType<infer I> ? I : Iota }, env: Environment) => Iota[]): Action {
  return (vm, env) => {
    const iotas = vm.get(...tys)
    return ({ stack: { pop: tys.length, push: f(iotas, env) } })
  }
}

export const MINDS_REFL = new Pattern('ne qaq', 'Mind\'s Reflection', refl(env => env.caster))

export function THOTHS_GAMBIT(context: number): Pattern {
  if (!Number.isInteger(context) || context < 0) {
    throw new Error(`unknown Thoth's Gambit pattern for ${context}`)
  }

  let patternString = 'e waaddw'
  for (let i = 0; i < context; i++) {
    if (i % 2 === 0) {
      patternString += 'da'
    }
    else {
      patternString += 'ad'
    }
  }

  const pattern: Pattern = new Pattern(patternString, 'Thoth\'s Gambit', (vm) => {
    const [iota, datums] = vm.get(null, IotaType.LIST)
    const instrs = iota instanceof List ? iota.values : [iota]

    const contextStack = vm.stack.slice(vm.stack.length - context - 2, vm.stack.length - 2)
    const stashedStack = vm.stack.slice(0, vm.stack.length - context - 2)

    let image2: Change

    // if the pattern list is empty, directly return the modified data list to avoid VM overhead
    // note that we still need to include a copy of the context stack before each datum
    if (instrs.length === 0) {
      const outList: Iota[] = []
      for (const datum of datums.values) {
        outList.push(...contextStack, datum)
      }
      image2 = {
        stack: { set: stashedStack, push: [new List(...outList)] },
      }
    }
    else {
      const frame = new ThothFrame(datums.values, instrs, contextStack, stashedStack, [])
      image2 = {
        stack: { set: [] },
        frames: { push: [frame] },
      }
    }

    return new CastResult(pattern, image2, [], ResolvedPatternType.EVALUATED, EvalSound.THOTH)
  })
  return pattern
}

export const HERMES_GAMBIT: Pattern = new Pattern('se deaqq', 'Hermes\' Gambit', (vm) => {
  const [iota] = vm.get(null)
  const instrs = iota instanceof List ? iota.values : [iota]

  const frame = new HermesFrame(instrs, true)
  const image2: Change = {
    stack: { pop: 1 },
    // install a break-boundary after eval
    frames: { push: iota instanceof List && vm.frames[vm.frames.length - 1] !== FinishFrame ? [FinishFrame, frame] : [frame] },
  }

  return new CastResult(HERMES_GAMBIT, image2, [], ResolvedPatternType.EVALUATED, EvalSound.HERMES)
})

export const IRIS_GAMBIT: Pattern = new Pattern('nw qwaqde', 'Iris\' Gambit', (vm, env) => {
  const result = vm.execute(HERMES_GAMBIT, env)
  result.diff.stack!.push = [new Continuation(vm.frames)]
  return result
})

// Constants

export function NUMERICAL_REFL(value: number): Pattern {
  if (!Number.isInteger(value) || value < -2000 || value > 2000) {
    throw new Error(`unknown Numerical Reflection pattern for ${value}`)
  }
  return new Pattern(numbers[value].join(), 'Numerical Reflection', refl(new Double(value)))
}

export const TRUE_REFL = new Pattern('se aqae', 'True Reflection', refl(new Boolean(true)))
export const FALSE_REFL = new Pattern('ne dedq', 'False Reflection', refl(new Boolean(false)))
export const NULLARY_REFL = new Pattern('e d', 'Nullary Reflection', refl(Null))

export const VECTOR_REFL_ZERO = new Pattern('nw qqqqq', 'Vector Reflection Zero', refl(Vector3.ZERO))
export const VECTOR_REFL_X = new Pattern('nw qqqqqea', 'Vector Reflection +X', refl(Vector3.X))
export const VECTOR_REFL_Y = new Pattern('nw qqqqqew', 'Vector Reflection +Y', refl(Vector3.Y))
export const VECTOR_REFL_Z = new Pattern('nw qqqqqed', 'Vector Reflection +Z', refl(Vector3.Z))
export const VECTOR_REFL_NEG_X = new Pattern('nw eeeeeqa', 'Vector Reflection -X', refl(Vector3.NEG_X))
export const VECTOR_REFL_NEG_Y = new Pattern('nw eeeeeqw', 'Vector Reflection -Y', refl(Vector3.NEG_Y))
export const VECTOR_REFL_NEG_Z = new Pattern('nw eeeeeqd', 'Vector Reflection -Z', refl(Vector3.NEG_Z))

export const CIRCLES_REFL = new Pattern('nw eawae', 'Circle\'s Reflection', refl(new Double(Math.PI * 2)))
export const ARCS_REFL = new Pattern('ne qdwdq', 'Arc\'s Reflection', refl(new Double(Math.PI)))
export const EULERS_REFL = new Pattern('e aaq', 'Euler\'s Reflection', refl(new Double(Math.E)))

// Mathematics

export const VECTOR_EXAL = new Pattern('e eqqqqq', 'Vector Exaltation', action(
  [IotaType.DOUBLE, IotaType.DOUBLE, IotaType.DOUBLE],
  ([x, y, z]) => [new Vector3(x.value, y.value, z.value)],
))

export const VECTOR_DISINT = new Pattern('e qeeeee', 'Vector Disintegration', action(
  [IotaType.VECTOR],
  ([{ x, y, z }]) => [new Double(x), new Double(y), new Double(z)],
))

export const ADDITIVE_DIST = new Pattern('ne waaw', 'Additive Distillation', action(
  [null, null],
  ([a, b]) => {
    // TODO: arithmetics
    if (a instanceof Double && b instanceof Double) {
      return [new Double(a.value + b.value)]
    }
    else if (a instanceof Vector3 && b instanceof Vector3) {
      return [new Vector3(a.x + b.x, a.y + b.y, a.z + b.z)]
    }
    else {
      throw new TypeError('unknown arithmetic')
    }
  },
))

// List Manipulation

export const VACANT_REFL = new Pattern('ne qqaeaae', 'Vacant Reflection', refl(List.EMPTY))
export const SINGLES_PURIF = new Pattern('e adeeed', 'Single\'s Purification', action([null], ([e]) => [new List(e)]))

export const FLOCKS_GAMBIT = new Pattern('sw ewdqdwe', 'Flock\'s Gambit', (vm) => {
  const [num] = vm.get(IotaType.DOUBLE)

  const types: null[] = Array.from({ length: num.value }, () => null)
  const values = vm.apply({ stack: { pop: 1 } }).get(...types)

  return { stack: { pop: num.value + 1, push: [new List(...values)] } }
})

export const FLOCKS_DISINT = new Pattern('nw qwaeawq', 'Flock\'s Disintegration', (vm) => {
  const [list] = vm.get(IotaType.LIST)
  return { stack: { pop: 1, push: list.values } }
})

// Stack Manipulation

// TODO: mishaps
export const JESTERS_GAMBIT = new Pattern('e aawdd', 'Jester\'s Gambit', { stack: { move: { from: 1, to: 0 } } })
export const ROTATION_GAMBIT = new Pattern('e aaeaa', 'Rotation Gambit', { stack: { move: { from: 2, to: 0 } } })
export const ROTATION_GAMBIT_II = new Pattern('ne ddqdd', 'Rotation Gambit II', { stack: { move: { from: 0, to: 2 } } })
export const GEMINI_DECOMP = new Pattern('e aadaa', 'Gemini Decomposition', { stack: { move: { from: 0, to: 0, copy: true } } })
export const PROSPECTORS_GAMBIT = new Pattern('e aaedd', 'Prospector\'s Gambit', { stack: { move: { from: 1, to: 0, copy: true } } })

export function INVALID(pattern: HexPattern | string): Pattern {
  if (typeof pattern === 'string') {
    pattern = HexPattern.parse(pattern)
  }
  return new Pattern(pattern, '???', () => { throw new MishapInvalidPattern(pattern) })
}
