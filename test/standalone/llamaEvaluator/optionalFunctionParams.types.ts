/* eslint-disable @typescript-eslint/no-unused-vars */
// This file is outside tsconfig.json's src include and is not a Vitest test.
// Check it with:
// npx tsc --noEmit --strict --module node16 --moduleResolution node16 --target es2022 --skipLibCheck --noUncheckedIndexedAccess --pretty false test/standalone/llamaEvaluator/optionalFunctionParams.types.ts
import {GbnfJsonSchemaToType} from "../../../src/index.js";

type Expect<T extends true> = T;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Equivalent<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

const literalSchema = {
    type: "object",
    properties: {
        foo: {type: "string"},
        bar: {type: "integer"}
    },
    allowOptionalProperties: true,
    required: ["foo"]
} as const;
type LiteralArgs = GbnfJsonSchemaToType<typeof literalSchema>;
export type _literalFoo = Expect<Equal<LiteralArgs["foo"], string>>;
export type _literalBar = Expect<Equal<LiteralArgs["bar"], number | undefined>>;

const allOptionalSchema = {
    type: "object",
    properties: {foo: {type: "string"}},
    allowOptionalProperties: true,
    required: []
} as const;
type AllOptionalArgs = GbnfJsonSchemaToType<typeof allOptionalSchema>;
export type _allOptionalFoo = Expect<Equal<AllOptionalArgs["foo"], string | undefined>>;

const nestedSchema = {
    type: "object",
    properties: {
        outer: {
            type: "object",
            properties: {inner: {type: "boolean"}},
            allowOptionalProperties: true,
            required: []
        }
    },
    allowOptionalProperties: true,
    required: ["outer"]
} as const;
type NestedArgs = GbnfJsonSchemaToType<typeof nestedSchema>;
export type _nestedOuter = Expect<Equivalent<NestedArgs["outer"], {inner?: boolean}>>;

const legacySchema = {
    type: "object",
    properties: {foo: {type: "string"}},
    required: []
} as const;
type LegacyArgs = GbnfJsonSchemaToType<typeof legacySchema>;
export type _legacyFoo = Expect<Equal<LegacyArgs["foo"], string>>;

const dynamicRequired: string[] = [];
const dynamicRequiredSchema = {
    type: "object",
    properties: {foo: {type: "string"}},
    allowOptionalProperties: true,
    required: dynamicRequired
} as const;
type DynamicRequiredArgs = GbnfJsonSchemaToType<typeof dynamicRequiredSchema>;
export type _dynamicFoo = Expect<Equal<DynamicRequiredArgs["foo"], string | undefined>>;

declare const enabled: boolean;
const uncertainFlagSchema = {
    type: "object",
    properties: {foo: {type: "string"}},
    allowOptionalProperties: enabled,
    required: []
} as const;
type UncertainFlagArgs = GbnfJsonSchemaToType<typeof uncertainFlagSchema>;
export type _uncertainFoo = Expect<Equal<UncertainFlagArgs["foo"], string | undefined>>;

declare const maybeRequired: readonly ["foo"] | readonly [];
const unionRequiredSchema = {
    type: "object",
    properties: {foo: {type: "string"}},
    allowOptionalProperties: true,
    required: maybeRequired
} as const;
type UnionRequiredArgs = GbnfJsonSchemaToType<typeof unionRequiredSchema>;
export type _unionFoo = Expect<Equal<UnionRequiredArgs["foo"], string | undefined>>;

const absentRequiredSchema = {
    type: "object",
    properties: {foo: {type: "string"}},
    allowOptionalProperties: true
} as const;
type AbsentRequiredArgs = GbnfJsonSchemaToType<typeof absentRequiredSchema>;
export type _absentFoo = Expect<Equal<AbsentRequiredArgs["foo"], string>>;

type OptionalRequiredListSchema = {
    readonly type: "object",
    readonly properties: {
        readonly foo: {readonly type: "string"},
        readonly bar: {readonly type: "string"}
    },
    readonly allowOptionalProperties: true,
    readonly required?: readonly ["foo"]
};
type OptionalRequiredListArgs = GbnfJsonSchemaToType<OptionalRequiredListSchema>;
export type _optionalRequiredBar = Expect<Equal<OptionalRequiredListArgs["bar"], string | undefined>>;

type UndefinedRequiredListSchema = {
    readonly type: "object",
    readonly properties: {
        readonly foo: {readonly type: "string"},
        readonly bar: {readonly type: "string"}
    },
    readonly allowOptionalProperties: true,
    readonly required: readonly ["foo"] | undefined
};
type UndefinedRequiredListArgs = GbnfJsonSchemaToType<UndefinedRequiredListSchema>;
export type _undefinedRequiredBar = Expect<Equal<UndefinedRequiredListArgs["bar"], string | undefined>>;

type ExplicitUndefinedRequiredSchema = {
    readonly type: "object",
    readonly properties: {readonly foo: {readonly type: "string"}},
    readonly allowOptionalProperties: true,
    readonly required: undefined
};
type ExplicitUndefinedRequiredArgs = GbnfJsonSchemaToType<ExplicitUndefinedRequiredSchema>;
export type _explicitUndefinedFoo = Expect<Equal<ExplicitUndefinedRequiredArgs["foo"], string>>;

const disabledOptionalRequiredSchema = {
    type: "object",
    properties: {
        foo: {type: "string"},
        bar: {type: "string"}
    },
    allowOptionalProperties: false,
    required: ["foo"]
} as const;
type DisabledOptionalRequiredArgs = GbnfJsonSchemaToType<typeof disabledOptionalRequiredSchema>;
export type _disabledBar = Expect<Equal<DisabledOptionalRequiredArgs["bar"], string>>;
