import type { Change } from './change'
import type { Environment } from './environment'
import type { VM } from './vm'
import { HexPattern } from './grid'
import { Boolean, Continuation, Double, Iota, IotaType, List, Null, Vector3 } from './iota'
import { MishapInvalidPattern, MishapTooManyCloseParens } from './mishap'
import _numbers from './numbers_2000.json'
import { CastResult, EvalSound, ResolvedPatternType } from './result'
import { FinishFrame, HermesFrame, ThothFrame } from './vm'

const numbers = _numbers as { [key: number]: string[] }

// Pattern Iota

export type Action = (this: Pattern, vm: VM, env: Environment) => CastResult

export class Pattern extends Iota {
  public readonly pattern: HexPattern

  public constructor(
    pattern: HexPattern | string,
    public readonly name: string,
    public readonly execute: Action,
    executeInParens?: Action,
  ) {
    super()
    if (typeof pattern === 'string') {
      this.pattern = HexPattern.parse(pattern)
    }
    else {
      this.pattern = pattern
    }
    if (executeInParens) {
      this.executeInParens = executeInParens
    }
  }

  isTruthy(): boolean {
    return true
  }

  toleratesOther(that: Iota): boolean {
    return that instanceof Pattern && this.pattern.equals(that.pattern)
  }

  get color(): number {
    return 0xFFAA00
  }

  display(): (string | HexPattern | Iota)[] {
    return [this.pattern]
  }

  toString(): string {
    return this.pattern.toString()
  }

  get type(): IotaType<Pattern> {
    return IotaType.PATTERN
  }
}

// All patterns

export const INTROSPECTION = new Pattern('w qqq', 'Introspection', function (this) {
  return new CastResult(this, { special: 'intro' }, [], ResolvedPatternType.EVALUATED)
}, function (this) {
  return new CastResult(this, { special: 'intro', escape: this }, [], ResolvedPatternType.ESCAPED)
})
export const RETROSPECTION = new Pattern('e eee', 'Retrospection', () => {
  throw new MishapTooManyCloseParens()
}, function (this, vm) {
  if (vm.parenCount === 1) {
    return new CastResult(this, { special: 'retro', stack: { push: [new List(...vm.parenthesized.map(p => p.iota))] } }, [], ResolvedPatternType.EVALUATED)
  }
  else {
    return new CastResult(this, { special: 'retro', escape: this }, [], ResolvedPatternType.ESCAPED)
  }
})
export const CONTEMPLATION = new Pattern('se wdeee', 'Contemplation', function (this) {
  return new CastResult(this, { special: 'consider' })
})
export const CONSIDERATION = new Pattern('w qqqaw', 'Consideration', function (this) {
  return new CastResult(this, { special: 'consider' })
}, function (this) {
  return new CastResult(this, { special: 'consider' })
})

// abbreviations: refl, purif, distil, exal, decomp, disint, gambit
// (okay that last one wasn't an abbreviation but you get the idea)

export function refl(f: Iota | ((env: Environment, vm: VM) => Iota)): Action {
  if (typeof f === 'function') {
    return function (this, vm, env) { return new CastResult(this, { stack: { push: [f(env, vm)] } }) }
  }
  else {
    return function (this) { return new CastResult(this, { stack: { push: [f] } }) }
  }
}

export function action<const Types extends (IotaType<Iota> | null)[]>(tys: Types, f: (iotas: { [K in keyof Types]: Types[K] extends IotaType<infer I> ? I : Iota }, env: Environment) => readonly Iota[]): Action {
  return function (this, vm, env) {
    const iotas = vm.get(...tys)
    return new CastResult(this, { stack: { pop: tys.length, push: f(iotas, env) } })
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
  // FIXME: this now conflicts with simulateNext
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

export const SUBTRACTIVE_DIST = new Pattern('nw wddw', 'Subtractive Distillation', action(
  [null, null],
  ([a, b]) => {
    // TODO: arithmetics
    if (a instanceof Double && b instanceof Double) {
      return [new Double(a.value - b.value)]
    }
    else if (a instanceof Vector3 && b instanceof Vector3) {
      return [new Vector3(a.x - b.x, a.y - b.y, a.z - b.z)]
    }
    else {
      throw new TypeError(`unknown arithmetic ${a.type} - ${b.type}`)
    }
  },
))

// Booleans

export const AUGURS_PURIF = new Pattern('ne aw', 'Augur\'s Purification', action([null], ([i], env) => [new Boolean(i.isTruthy(env))]))
export const AUGURS_EXALT = new Pattern('se awdd', 'Augur\'s Exaltation', action([IotaType.BOOLEAN, null, null], ([c, t, f]) => [c.value ? t : f]))

// List Manipulation

export const VACANT_REFL = new Pattern('ne qqaeaae', 'Vacant Reflection', refl(List.EMPTY))
export const SINGLES_PURIF = new Pattern('e adeeed', 'Single\'s Purification', action([null], ([e]) => [new List(e)]))

export const FLOCKS_REFL = new Pattern('nw qwaeawqaeaqa', 'Flock\'s Reflection', refl((_, vm) => new Double(vm.stack.length)))

export const FLOCKS_GAMBIT = new Pattern('sw ewdqdwe', 'Flock\'s Gambit', function (this, vm) {
  const [num] = vm.get(IotaType.DOUBLE)

  const types: null[] = Array.from({ length: num.value }, () => null)
  const values = vm.apply({ stack: { pop: 1 } }).get(...types)

  return new CastResult(this, { stack: { pop: num.value + 1, push: [new List(...values)] } })
})

export const FLOCKS_DISINT = new Pattern('nw qwaeawq', 'Flock\'s Disintegration', action([IotaType.LIST], ([l]) => l.values))

// TODO: arithmetics
export const LENGTH_PURIF = new Pattern('ne wqaqw', 'Length Purification', action([IotaType.LIST], ([l]) => [new Double(l.values.length)]))

export const INTEGRATION_DISTIL = new Pattern('sw edqde', 'Integration Distillation', action([IotaType.LIST, null], ([l, e]) => [new List(...l.values, e)]))
export const SPEAKERS_DISTIL = new Pattern('se ddewedd', 'Speaker\'s Distillation', action([IotaType.LIST, null], ([l, e]) => [new List(e, ...l.values)]))
export const SPEAKERS_DECOMP = new Pattern('sw aaqwqaa', 'Speaker\'s Decomposition', action([IotaType.LIST], ([l]) => {
  // TODO: empty list mishap
  const [head, ...rest] = l.values
  return [new List(...rest), head]
}))

// Stack Manipulation

// TODO: proper bookkeeper's
export const NOVICES_GAMBIT = new Pattern('e a', 'Novice\'s Gambit', action([null], () => []))
// TODO: what if non-integer ?
export const GEMINI_GAMBIT = new Pattern('e aadaadaa', 'Gemini Gambit', action([null, IotaType.DOUBLE], ([e, n]) => Array.from({ length: n.value }, () => e)))

// TODO: mishaps
export const JESTERS_GAMBIT = new Pattern('e aawdd', 'Jester\'s Gambit', function (this) { return new CastResult(this, { stack: { move: { from: 1, to: 0 } } }) })
export const ROTATION_GAMBIT = new Pattern('e aaeaa', 'Rotation Gambit', function (this) { return new CastResult(this, { stack: { move: { from: 2, to: 0 } } }) })
export const ROTATION_GAMBIT_II = new Pattern('ne ddqdd', 'Rotation Gambit II', function (this) { return new CastResult(this, { stack: { move: { from: 0, to: 2 } } }) })
export const GEMINI_DECOMP = new Pattern('e aadaa', 'Gemini Decomposition', function (this) { return new CastResult(this, { stack: { move: { from: 0, to: 0, copy: true } } }) })
export const PROSPECTORS_GAMBIT = new Pattern('e aaedd', 'Prospector\'s Gambit', function (this) { return new CastResult(this, { stack: { move: { from: 1, to: 0, copy: true } } }) })

export function INVALID(pattern: HexPattern | string): Pattern {
  if (typeof pattern === 'string') {
    pattern = HexPattern.parse(pattern)
  }
  return new Pattern(pattern, '???', () => { throw new MishapInvalidPattern(pattern) })
}

// conversion method

export type PossiblePatterns = (Pattern | PossiblePatterns | Vector3 | boolean | number | null)[]

export namespace Pattern {
  export function list(...list: PossiblePatterns): Pattern[] {
    function patterns(list: PossiblePatterns, considerations = 1): Pattern[] {
      return list.flatMap((elem) => {
        if (elem === null) {
          return NULLARY_REFL
        }
        if (typeof elem === 'boolean') {
          return elem ? TRUE_REFL : FALSE_REFL
        }
        if (typeof elem === 'number') {
          if (elem === Math.PI * 2) {
            return CIRCLES_REFL
          }
          if (elem === Math.PI) {
            return ARCS_REFL
          }
          if (elem === Math.E) {
            return EULERS_REFL
          }
          return NUMERICAL_REFL(elem)
        }
        if (elem instanceof Vector3) {
          if (Iota.tolerates(elem, Vector3.ZERO)) {
            return VECTOR_REFL_ZERO
          }
          if (Iota.tolerates(elem, Vector3.X)) {
            return VECTOR_REFL_X
          }
          if (Iota.tolerates(elem, Vector3.Y)) {
            return VECTOR_REFL_Y
          }
          if (Iota.tolerates(elem, Vector3.Z)) {
            return VECTOR_REFL_Z
          }
          if (Iota.tolerates(elem, Vector3.NEG_X)) {
            return VECTOR_REFL_NEG_X
          }
          if (Iota.tolerates(elem, Vector3.NEG_Y)) {
            return VECTOR_REFL_NEG_Y
          }
          if (Iota.tolerates(elem, Vector3.NEG_Z)) {
            return VECTOR_REFL_NEG_Z
          }
          return patterns([elem.x, elem.y, elem.z, VECTOR_EXAL], considerations)
        }
        if (Array.isArray(elem)) {
          return [INTROSPECTION, ...patterns(elem, considerations * 2), RETROSPECTION]
        }
        if (Object.hasOwn(elem, 'executeInParens') && considerations > 1) {
          const escaped = Array.from({ length: considerations - 1 }).fill(CONSIDERATION) as Pattern[]
          escaped.push(elem)
          return escaped
        }
        return elem
      })
    }
    return patterns(list)
  }
}
