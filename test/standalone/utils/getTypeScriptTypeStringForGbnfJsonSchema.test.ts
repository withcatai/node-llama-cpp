import {describe, expect, test} from "vitest";
import {getTypeScriptTypeStringForGbnfJsonSchema} from "../../../src/utils/getTypeScriptTypeStringForGbnfJsonSchema.js";


describe("getTypeScriptTypeStringForGbnfJsonSchema", () => {
    test("reference in a property", () => {
        expect(getTypeScriptTypeStringForGbnfJsonSchema({
            type: "object",
            properties: {
                home: {$ref: "#/$defs/address"}
            },
            $defs: {
                address: {
                    type: "object",
                    properties: {
                        city: {type: "string"}
                    }
                }
            }
        })).toMatchInlineSnapshot('"{home: /* Type: address */ {city: string}}"');
    });

    test("reference in additionalProperties", () => {
        expect(getTypeScriptTypeStringForGbnfJsonSchema({
            type: "object",
            additionalProperties: {$ref: "#/$defs/address"},
            $defs: {
                address: {
                    type: "object",
                    properties: {
                        city: {type: "string"}
                    }
                }
            }
        })).toMatchInlineSnapshot('"{[key: string]: /* Type: address */ {city: string}}"');
    });

    test("reference nested inside additionalProperties", () => {
        expect(getTypeScriptTypeStringForGbnfJsonSchema({
            type: "object",
            properties: {
                name: {type: "string"}
            },
            additionalProperties: {
                type: "array",
                items: {$ref: "#/$defs/unit"}
            },
            $defs: {
                unit: {enum: ["celsius", "fahrenheit"]}
            }
        })).toMatchInlineSnapshot('"{name: string} & {[key: string]: (/* Type: unit */ "celsius" | "fahrenheit")[]}"');
    });

    test("references in prefixItems", () => {
        expect(getTypeScriptTypeStringForGbnfJsonSchema({
            type: "array",
            prefixItems: [
                {$ref: "#/$defs/unit"},
                {type: "number"}
            ],
            items: {$ref: "#/$defs/address"},
            $defs: {
                unit: {enum: ["celsius", "fahrenheit"]},
                address: {
                    type: "object",
                    properties: {
                        city: {type: "string"}
                    }
                }
            }
        })).toMatchInlineSnapshot('"[/* Type: unit */ "celsius" | "fahrenheit", number, ...(/* Type: address */ {city: string})[]]"');
    });

    test("recursive references in additionalProperties and prefixItems", () => {
        expect(getTypeScriptTypeStringForGbnfJsonSchema({
            $ref: "#/$defs/tree",
            $defs: {
                tree: {
                    type: "object",
                    additionalProperties: {$ref: "#/$defs/tree"}
                }
            }
        })).toMatchInlineSnapshot('"/* Type: tree */ {[key: string]: /* tree type */ any}"');

        expect(getTypeScriptTypeStringForGbnfJsonSchema({
            $ref: "#/$defs/pair",
            $defs: {
                pair: {
                    type: "array",
                    prefixItems: [{type: "string"}, {oneOf: [{type: "null"}, {$ref: "#/$defs/pair"}]}],
                    maxItems: 2
                }
            }
        })).toMatchInlineSnapshot('"/* Type: pair */ [string, null | /* pair type */ any]"');
    });
});
