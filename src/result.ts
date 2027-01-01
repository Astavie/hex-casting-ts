import type { Change } from './change'
import type { Environment } from './environment'
import type { Iota } from './iota'

export class CastResult {
  constructor(
    public readonly cast: Iota,
    public readonly diff: Change,
    public readonly sideEffects: readonly ((env: Environment) => void)[] = [],
    public readonly resolutionType: ResolvedPatternType = ResolvedPatternType.EVALUATED,
    public readonly sound: EvalSound = EvalSound.NORMAL_EXECUTE,
  ) { }
}

/**
 * Taken from:
 * https://github.com/FallingColors/HexMod/blob/7ac603d2ef1bf5fe295c321084f1258228ee4e77/Common/src/main/java/at/petrak/hexcasting/api/casting/eval/ResolvedPatternType.kt#L5
 */
export class ResolvedPatternType {
  private constructor(
    public readonly name: string,
    public readonly color: number,
    public readonly fadeColor: number,
    public readonly success: boolean,
  ) { }

  public static readonly UNRESOLVED = new ResolvedPatternType('UNRESOLVED', 0x7F7F7F, 0xCCCCCC, false)
  public static readonly EVALUATED = new ResolvedPatternType('EVALUATED', 0x7385DE, 0xFECBE6, true)
  public static readonly ESCAPED = new ResolvedPatternType('ESCAPED', 0xDDCC73, 0xFFFAE5, true)
  public static readonly SIMULATED = new ResolvedPatternType('SIMULATED', 0xED9D64, 0xFFECDE, true)
  public static readonly UNDONE = new ResolvedPatternType('UNDONE', 0xB26B6B, 0xCCA88E, true)
  public static readonly ERRORED = new ResolvedPatternType('ERRORED', 0xDE6262, 0xFFC7A0, false)
  public static readonly INVALID = new ResolvedPatternType('INVALID', 0xB26B6B, 0xCCA88E, false)
}

export enum CastSound {
  NORMAL,
  SPELL,
  HERMES,
  THOTH,
  FAILRUE,
}

/**
 * Taken from:
 * https://github.com/FallingColors/HexMod/blob/871f9387a3e1ccf0231a3e90c31e5d8472d46fde/Common/src/main/java/at/petrak/hexcasting/common/lib/hex/HexEvalSounds.java#L14
 */
export class EvalSound {
  private constructor(
    public readonly sound: CastSound | null,
    public readonly priority: number,
  ) { }

  public greaterOf(that: EvalSound): EvalSound {
    return (this.priority > that.priority) ? this : that
  }

  public static readonly NOTHING = new EvalSound(null, Number.MIN_SAFE_INTEGER)
  public static readonly NORMAL_EXECUTE = new EvalSound(CastSound.NORMAL, 0)
  public static readonly SPELL = new EvalSound(CastSound.SPELL, 1000)
  public static readonly HERMES = new EvalSound(CastSound.HERMES, 2000)
  public static readonly THOTH = new EvalSound(CastSound.THOTH, 2500)
  public static readonly MUTE = new EvalSound(null, 3000)
  public static readonly MISHASP = new EvalSound(CastSound.FAILRUE, 4000)
}
