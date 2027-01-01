import type { HexPattern } from './grid'
import type { Iota, IotaType } from './iota'
import { ResolvedPatternType } from './result'

export abstract class Mishap {
  get resolutionType(): ResolvedPatternType {
    return ResolvedPatternType.ERRORED
  }
}

export class MishapTooManyCloseParens extends Mishap {}
export class MishapNotEnoughArgs extends Mishap {
  constructor(
    public readonly required: number,
    public readonly found: number,
  ) { super() }
}
export class MishapInvalidIota extends Mishap {
  constructor(
    public readonly perpetrator: Iota,
    public readonly reverseIdx: number,
    public readonly expected: IotaType<Iota>,
  ) { super() }
}
export class MishapUnescapedValue extends Mishap {
  constructor(
    public readonly perpetrator: Iota,
  ) { super() }
}
export class MishapInvalidPattern extends Mishap {
  constructor(
    public readonly perpetrator: HexPattern,
  ) { super() }

  get resolutionType(): ResolvedPatternType {
    return ResolvedPatternType.INVALID
  }
}
