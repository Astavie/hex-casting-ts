import type { Environment } from './environment'
import type { HexPattern } from './grid'
import type { Pattern } from './pattern'
import type { ContinuationFrame, VM } from './vm'
import { MishapUnescapedValue } from './mishap'
import { CastResult, EvalSound, ResolvedPatternType } from './result'

export type PossibleIota = Iota | PossibleIota[] | boolean | number | string | null | undefined

export abstract class Iota {
  abstract isTruthy(env: Environment): boolean
  abstract toleratesOther(that: Iota): boolean

  abstract toString(): string
  display(): (string | HexPattern | Iota)[] {
    return [this.toString()]
  }

  abstract type: IotaType<Iota>
  abstract color: number

  // eslint-disable-next-line unused-imports/no-unused-vars
  execute(vm: VM, env: Environment): CastResult {
    throw new MishapUnescapedValue(this)
  }

  // eslint-disable-next-line unused-imports/no-unused-vars
  executeInParens(vm: VM, env: Environment): CastResult {
    return new CastResult(this, { escape: this }, [], ResolvedPatternType.ESCAPED, EvalSound.NORMAL_EXECUTE)
  }

  public static tolerates(a: Iota, b: Iota): boolean {
    return a.toleratesOther(b) || b.toleratesOther(a)
  }
}

export type IotaTypeType = IotaType<IotaTypeType>

export class IotaType<T extends Iota> extends Iota {
  constructor(public readonly name: string, _?: T) { super() }

  isTruthy(): boolean {
    return true
  }

  toleratesOther(that: Iota): boolean {
    return this === that
  }

  get color(): number {
    return 0x553355
  }

  toString(): string {
    return this.name
  }

  get type(): IotaTypeType {
    return IotaType.IOTA_TYPE
  }

  public static readonly NULL: IotaType<Iota> = new IotaType('Null')
  public static readonly DOUBLE: IotaType<Double> = new IotaType('Double')
  public static readonly BOOLEAN: IotaType<Boolean> = new IotaType('Boolean')
  public static readonly ENTITY: IotaType<Entity> = new IotaType('Entity')
  public static readonly LIST: IotaType<List> = new IotaType('List')
  public static readonly PATTERN: IotaType<Pattern> = new IotaType('Pattern')
  public static readonly GARBAGE: IotaType<Iota> = new IotaType('Garbage')
  public static readonly VECTOR: IotaType<Vector3> = new IotaType('Vector')
  public static readonly JUMP: IotaType<Continuation> = new IotaType('Jump')
  public static readonly STRING: IotaType<String> = new IotaType('String')
  public static readonly IOTA_TYPE: IotaTypeType = new IotaType('Iota Type')
  public static readonly ENTITY_TYPE: IotaType<EntityType> = new IotaType('Entity Type')
}

export class Continuation extends Iota {
  constructor(public readonly cont: readonly ContinuationFrame[]) { super() }

  isTruthy(): boolean {
    return true
  }

  toleratesOther(that: Iota): boolean {
    // TODO: check for equality within ContinuationFrame
    return that instanceof Continuation
      && this.cont.length === that.cont.length
      && this.cont.every((a, i) => a === that.cont[i])
  }

  get color(): number {
    return 0xCC0000
  }

  display(): string[] {
    return ['[', 'Jump', ']']
  }

  toString(): string {
    return '[Jump]'
  }

  execute(): CastResult {
    return new CastResult(this, { frames: { set: this.cont } }, [], ResolvedPatternType.EVALUATED, EvalSound.HERMES)
  }

  get type(): IotaType<Continuation> {
    return IotaType.JUMP
  }
}

export class Boolean extends Iota {
  constructor(public readonly value: boolean) { super() }

  isTruthy(): boolean {
    return this.value
  }

  toleratesOther(that: Iota): boolean {
    const BooleanIota = Boolean
    return that instanceof BooleanIota && this.value === that.value
  }

  get color(): number {
    return this.value ? 0x00AA00 : 0xAA0000
  }

  toString(): string {
    return this.value ? 'True' : 'False'
  }

  get type(): IotaType<Boolean> {
    return IotaType.BOOLEAN
  }
}

function displayNumber(num: number): string {
  return num.toLocaleString('en-us', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export class Double extends Iota {
  public static readonly TOLERANCE: number = 0.0001

  constructor(public readonly value: number) { super() }

  isTruthy(): boolean {
    return this.value !== 0
  }

  toleratesOther(that: Iota): boolean {
    return that instanceof Double && Math.abs(this.value - that.value) < Double.TOLERANCE
  }

  get color(): number {
    return 0x55FF55
  }

  toString(): string {
    return displayNumber(this.value)
  }

  get type(): IotaType<Double> {
    return IotaType.DOUBLE
  }
}

export class String extends Iota {
  constructor(public readonly value: string) { super() }

  isTruthy(): boolean {
    return this.value.length !== 0
  }

  toleratesOther(that: Iota): boolean {
    const StringIota = String
    return that instanceof StringIota && this.value === that.value
  }

  get color(): number {
    return 0xFF55FF
  }

  toString(): string {
    return `"${this.value}"`
  }

  get type(): IotaType<String> {
    return IotaType.STRING
  }
}

export class Vector3 extends Iota {
  public static ZERO: Vector3 = new Vector3(0, 0, 0)
  public static X: Vector3 = new Vector3(1, 0, 0)
  public static Y: Vector3 = new Vector3(0, 1, 0)
  public static Z: Vector3 = new Vector3(0, 0, 1)
  public static NEG_X: Vector3 = new Vector3(-1, 0, 0)
  public static NEG_Y: Vector3 = new Vector3(0, -1, 0)
  public static NEG_Z: Vector3 = new Vector3(0, 0, -1)

  constructor(
    public readonly x: number,
    public readonly y: number,
    public readonly z: number,
  ) { super() };

  isTruthy(): boolean {
    return this.x !== 0 && this.y !== 0 && this.z !== 0
  }

  toleratesOther(that: Iota): boolean {
    if (that instanceof Vector3) {
      const dx = that.x - this.x
      const dy = that.y - this.y
      const dz = that.z - this.z
      return Math.sqrt(dx * dx + dy * dy + dz * dz) < Double.TOLERANCE
    }
    else {
      return false
    }
  }

  get color(): number {
    return 0xFF3030
  }

  toString(): string {
    return `(${displayNumber(this.x)}, ${displayNumber(this.y)}, ${displayNumber(this.z)})`
  }

  display(): string[] {
    return ['(', displayNumber(this.x), ', ', displayNumber(this.y), ', ', displayNumber(this.z), ')']
  }

  get type(): IotaType<Vector3> {
    return IotaType.VECTOR
  }
}

export interface BaseEntityProps {
  eyePosition: Vector3
  standingPosition: Vector3
  lookDirection: Vector3
  height: number
  speed: Vector3
}

export type EntityProps = Partial<Record<(string & {}), any> & BaseEntityProps>

export class EntityType extends Iota {
  constructor(
    public readonly name: string,
    public readonly properties: Readonly<EntityProps> = {},
  ) { super() }

  new(name?: string, properties?: EntityProps): Entity {
    return new Entity(this, name, properties)
  }

  isTruthy(): boolean {
    return true
  }

  toleratesOther(that: Iota): boolean {
    return this === that
  }

  get color(): number {
    return 0x555FF
  }

  toString(): string {
    return `${this.name} Type`
  }

  get type(): IotaType<EntityType> {
    return IotaType.ENTITY_TYPE
  }
}

export class Entity extends Iota {
  constructor(
    public readonly entity_type: EntityType,
    public name: string = entity_type.name,
    public properties: EntityProps = {},
  ) {
    super()
    this.properties = { ...entity_type.properties, ...this.properties }
  }

  isTruthy(): boolean {
    return true
  }

  toleratesOther(that: Iota): boolean {
    return this === that
  }

  get color(): number {
    return 0x55FFFF
  }

  toString(): string {
    return this.name
  }

  get type(): IotaType<Entity> {
    return IotaType.ENTITY
  }
}

export class List extends Iota {
  public static EMPTY: List = new List()

  public readonly values: readonly Iota[]

  constructor(...values: readonly Iota[]) {
    super()
    this.values = values
  }

  isTruthy(): boolean {
    return this.values.length !== 0
  }

  toleratesOther(that: Iota): boolean {
    return that instanceof List
      && this.values.length === that.values.length
      && this.values.every((a, i) => a.toleratesOther(that.values[i]))
  }

  get color(): number {
    return 0xAA00AA
  }

  display(): (string | HexPattern | Iota)[] {
    const withCommas = this.values.flatMap((left, i) => {
      if (i + 1 < this.values.length && !(left.type === IotaType.PATTERN && this.values[i + 1].type === IotaType.PATTERN)) {
        return [left, ', ']
      }
      return left
    })
    return ['[', ...withCommas, ']']
  }

  toString(): string {
    return this.display().join('')
  }

  get type(): IotaType<List> {
    return IotaType.LIST
  }
}

export const Garbage = new class extends Iota {
  isTruthy(): boolean {
    return false
  }

  toleratesOther(that: Iota): boolean {
    return that === Garbage
  }

  get color(): number {
    return 0x505050
  }

  toString(): string {
    return 'GARBAGE'
  }

  get type(): IotaType<Iota> {
    return IotaType.GARBAGE
  }
}()

export const Null = new class extends Iota {
  isTruthy(): boolean {
    return false
  }

  toleratesOther(that: Iota): boolean {
    return that === Null
  }

  get color(): number {
    return 0xAAAAAA
  }

  toString(): string {
    return 'NULL'
  }

  get type(): IotaType<Iota> {
    return IotaType.NULL
  }
}()

export const Player = new EntityType('Player', { height: 1.8 })

// conversion method

export namespace Iota {
  export function from(iota: PossibleIota): Iota {
    if (iota === null) {
      return Null
    }
    if (iota === undefined) {
      return Garbage
    }
    if (typeof iota === 'boolean') {
      return new Boolean(iota)
    }
    if (typeof iota === 'number') {
      return new Double(iota)
    }
    if (typeof iota === 'string') {
      return new String(iota)
    }
    if (Array.isArray(iota)) {
      return new List(...iota.map(Iota.from))
    }
    return iota
  }
}
