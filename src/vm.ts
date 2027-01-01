import type { Change } from './change'
import type { Environment } from './environment'
import type { Iota, IotaType } from './iota'
import { arrayApply } from './change'
import { Boolean, List, Null } from './iota'
import { Mishap, MishapInvalidIota, MishapNotEnoughArgs } from './mishap'
import { CastResult, EvalSound, ResolvedPatternType } from './result'

export interface ContinuationFrame {
  evaluate: (vm: VM, env: Environment) => CastResult
  breakDownwards: (stack: readonly Iota[]) => Change | null
}

export const FinishFrame: ContinuationFrame = {
  evaluate(): CastResult {
    // Evaluating it does nothing; it's only a boundary condition.
    return new CastResult(Null, {}, [], ResolvedPatternType.EVALUATED, EvalSound.NOTHING)
  },
  breakDownwards(): Change {
    // Don't do anything else to the stack, just finish the halt statement.
    return {}
  },
}

export class HermesFrame implements ContinuationFrame {
  constructor(
    public readonly patterns: readonly Iota[],
    public readonly metacasting: boolean,
  ) { }

  evaluate(vm: VM, env: Environment): CastResult {
    // If there are patterns left...
    if (this.patterns.length > 0) {
      const [head, ...rest] = this.patterns

      let newCont: VM = vm
      const frame = new HermesFrame(rest, this.metacasting)
      if (rest.length > 0) {
        // ...enqueue the evaluation of the rest of the patterns...
        newCont = new VM(vm.stack, [...vm.frames, frame], vm.parenCount, vm.parenthesized, vm.escapeNext, vm.simulateNext)
      }

      // ...before evaluating the first one in the list.
      const result = newCont.execute(head, env)
      const newResult = new CastResult(
        result.cast,
        { ...result.diff },
        result.sideEffects,
        result.resolutionType,
        this.metacasting && result.sound !== EvalSound.MISHASP ? EvalSound.HERMES : result.sound,
      )

      if (rest.length > 0 && !newResult.diff.frames?.set) {
        newResult.diff.frames = newResult.diff.frames ?? {}
        newResult.diff.frames.push = [frame, ...newResult.diff.frames.push ?? []]
      }
      return newResult
    }
    else {
      // If there are no patterns (e.g. empty Hermes), just return OK.
      return new CastResult(List.EMPTY, {}, [], ResolvedPatternType.EVALUATED, EvalSound.HERMES)
    }
  }

  breakDownwards(): null {
    return null
  }
}

export class ThothFrame implements ContinuationFrame {
  constructor(
    public readonly data: readonly Iota[],
    public readonly code: readonly Iota[],
    public readonly contextStack: readonly Iota[],
    public readonly stashedStack: readonly Iota[],
    public readonly acc: readonly Iota[],
  ) { }

  evaluate(vm: VM): CastResult {
    // Save the stack to the accumulator. On the first iteration, the stack will be empty.
    const newAcc = [...this.acc, ...vm.stack]

    let newStack: readonly Iota[]
    let newCont: readonly ContinuationFrame[]

    // If we still have data to process...
    if (this.data.length > 0) {
      // Create a new stack composed of the context stack plus the next datum
      const [head, ...tail] = this.data
      newStack = [...this.contextStack, head]
      newCont = [
        // put the next Thoth object back on the stack for the next Thoth cycle,
        new ThothFrame(tail, this.code, this.contextStack, this.stashedStack, newAcc),
        // and prep the Thoth'd code block for evaluation.
        new HermesFrame(this.code, true),
      ]
    }
    else {
      // Else, restore the stashed stack, and dump our final list on top.
      newStack = [...this.stashedStack, new List(...newAcc)]
      newCont = []
    }

    const image2: Change = {
      // reset escapes so they don't carry over to other iterations or out of thoth
      special: 'reset',
      stack: {
        set: newStack,
      },
      frames: {
        push: newCont,
      },
    }
    return new CastResult(new List(...this.code), image2, [], ResolvedPatternType.EVALUATED, EvalSound.THOTH)
  }

  breakDownwards(stack: readonly Iota[]): Change {
    return {
      stack: {
        set: this.stashedStack,
        push: [new List(...this.acc, ...stack)],
      },
    }
  }
}

export interface ParenthesizedIota {
  iota: Iota
  escaped: boolean
}

export class VM {
  public static START: VM = new VM([], [], 0, [], false, false)

  constructor(
    public readonly stack: readonly Iota[],
    public readonly frames: readonly ContinuationFrame[],
    public readonly parenCount: number,
    public readonly parenthesized: readonly ParenthesizedIota[],
    public readonly escapeNext: boolean,
    public readonly simulateNext: boolean,
  ) { }

  get<const Types extends (IotaType<Iota> | null)[]>(...tys: Types): { [K in keyof Types]: Types[K] extends IotaType<infer I> ? I : Iota } {
    if (this.stack.length < tys.length) {
      throw new MishapNotEnoughArgs(tys.length, this.stack.length)
    }

    const result: Iota[] = []
    for (let i = 0; i < tys.length; i++) {
      const ty = tys[i]
      const iota = this.stack[this.stack.length - tys.length + i]
      if (ty !== null && iota.type !== ty) {
        throw new MishapInvalidIota(iota, tys.length - 1 - i, ty)
      }
      result.push(iota)
    }
    return result as any
  }

  apply(diff: Change): VM {
    const stack = diff.stack ? arrayApply(this.stack, diff.stack) : this.stack
    const frames = diff.frames ? arrayApply(this.frames, diff.frames) : this.frames
    const parenCount = diff.special === 'reset' ? 0 : this.parenCount + (diff.special === 'intro' ? 1 : 0) + (diff.special === 'retro' ? -1 : 0)
    const parenthesized = parenCount === 0 ? [] : diff.escape ? [...this.parenthesized, { iota: diff.escape, escaped: this.escapeNext }] : this.parenthesized
    const escapeNext = diff.special === 'consider'
    const simulateNext = diff.special === 'simulate'
    return new VM(stack, frames, parenCount, parenthesized, escapeNext, simulateNext)
  }

  step(env: Environment): CastResult | null {
    if (!this.frames.length) {
      return null
    }

    // pop frame and evaluate
    const frame = this.frames[this.frames.length - 1]
    const result = frame.evaluate(new VM(this.stack, this.frames.slice(0, this.frames.length - 1), this.parenCount, this.parenthesized, this.escapeNext, this.simulateNext), env)
    if (!result.diff.frames?.set) {
      result.diff.frames = result.diff.frames ?? {}
      result.diff.frames.pop = (result.diff.frames.pop ?? 0) + 1
    }
    return result
  }

  run(env: Environment, ...iotas: Iota[]): VM {
    let vm: VM = this.apply({ frames: { push: [new HermesFrame(iotas, false)] } })
    while (vm.frames.length) {
      const result = vm.step(env)!
      vm = vm.apply(result.diff)
      for (const effect of result.sideEffects) {
        effect(env)
      }
    }
    return vm
  }

  execute(iota: Iota, env: Environment): CastResult {
    if (this.escapeNext) {
      const change: Change = this.parenCount ? { escape: iota } : { stack: { push: [iota] } }
      return new CastResult(iota, change, [], ResolvedPatternType.ESCAPED, EvalSound.NORMAL_EXECUTE)
    }

    let result: CastResult
    try {
      if (this.parenCount) {
        result = iota.executeInParens(this, env)
      }
      else {
        result = iota.execute(this, env)
      }
    }
    catch (mishap) {
      if (!(mishap instanceof Mishap)) {
        throw mishap
      }
      // TODO: mishap stack manip, mishap sideeffect
      result = new CastResult(iota, {}, [], mishap.resolutionType, EvalSound.MISHASP)
    }

    if (this.simulateNext) {
      const pushed = new Boolean(result.resolutionType.success)
      return new CastResult(iota, { stack: { push: [pushed] } }, [], ResolvedPatternType.SIMULATED)
    }

    return result
  }
}
