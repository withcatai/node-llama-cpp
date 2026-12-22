import {describe, expect, expectTypeOf, test} from "vitest";
import {
    ChatModelFunctionsDocumentationGenerator,
    GeneralChatWrapper,
    GbnfJsonSchemaToType,
    LlamaJsonSchemaGrammar
} from "../../../src/index.js";
import {FunctionCallParamsGrammar} from "../../../src/evaluator/LlamaChat/utils/FunctionCallParamsGrammar.js";
import {getTypeScriptTypeStringForGbnfJsonSchema} from "../../../src/utils/getTypeScriptTypeStringForGbnfJsonSchema.js";
import {validateObjectAgainstGbnfSchema} from "../../../src/utils/gbnfJson/utils/validateObjectAgainstGbnfSchema.js";
import {getTestLlama} from "../../utils/getTestLlama.js";


describe("optional function parameters", () => {
    test("optional function parameters preserve types and separators", async () => {
        const llama = await getTestLlama();
        const params = {
            type: "object",
            properties: {
                start: {type: "integer"},
                path: {type: "string"},
                options: {type: "object", properties: {raw: {type: "boolean"}}, allowOptionalProperties: true, required: []}
            },
            allowOptionalProperties: true,
            required: ["path"]
        } as const;
        type Args = GbnfJsonSchemaToType<typeof params>;
        expectTypeOf<Args["start"]>().toEqualTypeOf<number | undefined>();
        expectTypeOf<Args["path"]>().toEqualTypeOf<string>();
        expect(getTypeScriptTypeStringForGbnfJsonSchema(params)).toContain("start?: bigint");

        const grammar = new FunctionCallParamsGrammar(llama, {read: {params}}, new GeneralChatWrapper(), "read", params);
        const end = "\n".repeat(4);
        for (const args of [{path: "x"}, {start: 0, path: "x"}, {path: "x", options: {}}, {path: "x", options: {raw: false}}]) {
            const text = JSON.stringify(args) + end;
            expect(grammar._testText(text)).toBe(true);
            expect(grammar.parseParams(text).params).toEqual(args);
        }

        for (const args of [{}, {path: false}, {path: "x", options: {raw: 1}}, {start: null, path: "x"}, {path: "x", extra: 0}]) {
            const text = JSON.stringify(args) + end;
            expect(grammar._testText(text)).toBe(false);
            expect(() => grammar.parseParams(text)).toThrow();
        }

        for (const text of ['{,"path":"x"}', '{"path":"x",}', '{"path":"x","path":"y"}', '{"path":"x","start":1}'])
            expect(grammar._testText(text + end)).toBe(false);
    });

    test("every subset of five fields respects the required list", async () => {
        const llama = await getTestLlama();
        const wrapper = new GeneralChatWrapper();
        const keys = ["a", "b", "c", "d", "e"];
        const subset = (mask: number) => keys.filter((key, i) => (mask & (1 << i)) !== 0);
        const properties = Object.fromEntries(keys.map((key) => [key, {type: "boolean"} as const]));
        for (let mask = 0; mask < 32; mask++) {
            const required = subset(mask);
            const params = {type: "object", properties, allowOptionalProperties: true, required} as const;
            const grammar = new FunctionCallParamsGrammar(llama, {read: {params}}, wrapper, "read", params);
            for (let selected = 0; selected < 32; selected++) {
                const args = Object.fromEntries(subset(selected).map((key) => [key, false]));
                const text = JSON.stringify(args) + "\n".repeat(4);
                const valid = (mask & selected) === mask;
                expect(grammar._testText(text), `required=${required.join(",")} selected=${subset(selected).join(",")}`).toBe(valid);
                if (valid)
                    expect(grammar.parseParams(text).params).toEqual(args);
                else
                    expect(() => grammar.parseParams(text)).toThrow();
            }
        }
    });

    test("existing schemas keep all fields required unless explicitly opted in", async () => {
        const llama = await getTestLlama();
        const properties = {path: {type: "string"}, timeoutMs: {type: "integer"}} as const;
        const base = {type: "object", properties} as const;
        const end = "\n".repeat(4);
        for (const params of [
            base,
            {...base, required: ["path"]},
            {...base, required: []},
            {...base, required: ["unknown"]},
            {...base, allowOptionalProperties: false, required: []},
            {...base, allowOptionalProperties: true}
        ]) {
            const grammar = new FunctionCallParamsGrammar(llama, {read: {params}}, new GeneralChatWrapper(), "read", params);
            const missing = '{"path":"x"}' + end;
            expect(grammar._testText(missing)).toBe(false);
            expect(() => grammar.parseParams(missing)).toThrow();
            expect(grammar._testText('{"path":"x","timeoutMs":0}' + end)).toBe(true);
            expect(getTypeScriptTypeStringForGbnfJsonSchema(params)).not.toContain("timeoutMs?");
        }
    });

    test("unsupported optional schemas are rejected", async () => {
        const llama = await getTestLlama();
        const wrapper = new GeneralChatWrapper();
        const properties = {path: {type: "string"}, timeoutMs: {type: "integer"}} as const;

        for (const params of [
            {type: "object", properties, allowOptionalProperties: true, required: ["missing"]},
            {type: "object", properties, allowOptionalProperties: true, required: ["path"], additionalProperties: true},
            {type: "object", properties, allowOptionalProperties: true, required: ["path"], additionalProperties: {type: "string"}},
            {type: "object", properties, allowOptionalProperties: true, required: ["path"], minProperties: 1},
            {type: "object", properties, allowOptionalProperties: true, required: ["path"], maxProperties: 2}
        ]) {
            expect(() => new FunctionCallParamsGrammar(llama, {read: {params}}, wrapper, "read", params)).toThrow();
            expect(() => getTypeScriptTypeStringForGbnfJsonSchema(params)).toThrow();
            expect(() => validateObjectAgainstGbnfSchema({path: "x"}, params)).toThrow();
        }
    });

    test("object validation rejects arrays", async () => {
        const llama = await getTestLlama();
        const schema = {
            type: "object",
            properties: {foo: {type: "string"}, "0": {type: "string"}},
            allowOptionalProperties: true,
            required: []
        } as const;
        const nested = {
            type: "object",
            properties: {
                child: schema
            },
            allowOptionalProperties: true,
            required: []
        } as const;
        const grammar = new FunctionCallParamsGrammar(llama, {read: {params: schema}}, new GeneralChatWrapper(), "read", schema);
        const jsonGrammar = new LlamaJsonSchemaGrammar(llama, nested);
        const end = "\n".repeat(4);

        expect(grammar._testText("[]" + end)).toBe(false);
        expect(() => grammar.parseParams("[]" + end)).toThrow();
        expect(() => validateObjectAgainstGbnfSchema([], schema)).toThrow();
        expect(grammar.parseParams("{}" + end).params).toEqual({});
        expect(() => validateObjectAgainstGbnfSchema(["x"], schema)).toThrow();
        expect(() => jsonGrammar.parse("{\"child\":[]}" + end)).toThrow();
        expect(jsonGrammar.parse("{}" + end)).toEqual({});
        expect(() => validateObjectAgainstGbnfSchema([], {type: "array", items: {type: "string"}})).not.toThrow();
    });

    test("JSON schema grammar accepts optional objects, whitespace, and nullable values", async () => {
        const llama = await getTestLlama();
        const schema = {
            type: "object",
            properties: {
                name: {type: "string"},
                note: {oneOf: [{type: "string"}, {type: "null"}]},
                items: {
                    type: "array",
                    items: {
                        $ref: "#/$defs/item"
                    }
                }
            },
            allowOptionalProperties: true,
            required: ["name"],
            $defs: {
                item: {
                    type: "object",
                    properties: {
                        id: {type: "string"},
                        flag: {type: "boolean"}
                    },
                    allowOptionalProperties: true,
                    required: ["id"]
                }
            }
        } as const;
        const grammar = new LlamaJsonSchemaGrammar(llama, schema);
        const end = "\n".repeat(4);

        expect(grammar._testText('{"name":"a"}' + end)).toBe(true);
        expect(grammar.parse('{"name":"a"}' + end)).toEqual({name: "a"});
        expect(grammar._testText('{\n    "name": "a",\n    "note": null\n}' + end)).toBe(true);
        expect(grammar.parse('{\n    "name": "a",\n    "note": null\n}' + end)).toEqual({name: "a", note: null});
        expect(grammar._testText('{"name":"a","items":[{"id":"1"}]}' + end)).toBe(true);
        expect(grammar.parse('{"name":"a","items":[{"id":"1"}]}' + end)).toEqual({name: "a", items: [{id: "1"}]});
        expect(grammar._testText('{"name":"a","note":"x"}' + end)).toBe(true);
        expect(() => grammar.parse('{"name":"a","note":1}' + end)).toThrow();
        expect(grammar._testText('{"items":[{"id":"1"}]}' + end)).toBe(false);
    });

    test("fully required opted-in schemas keep legacy additionalProperties behavior", async () => {
        const llama = await getTestLlama();
        const schema = {
            type: "object",
            properties: {
                path: {type: "string"},
                timeoutMs: {type: "integer"}
            },
            allowOptionalProperties: true,
            required: ["path", "timeoutMs"],
            additionalProperties: false
        } as const;
        const grammar = new LlamaJsonSchemaGrammar(llama, schema);
        const end = "\n".repeat(4);

        expect(grammar.parse('{"path":"x","timeoutMs":1}' + end)).toEqual({path: "x", timeoutMs: 1});
        expect(() => grammar.parse('{"path":"x"}' + end)).toThrow();
        expect(() => grammar.parse('{"path":"x","timeoutMs":1,"extra":true}' + end)).toThrow();
    });

    test("wide optional objects construct and accept omitted fields", async () => {
        const llama = await getTestLlama();
        const properties = Object.fromEntries(Array.from({length: 300}, (_, index) => [`field${index}`, {type: "boolean"}]));
        const schema = {
            type: "object",
            properties,
            allowOptionalProperties: true,
            required: []
        };
        const grammar = await llama.createGrammarForJsonSchema(schema);
        const end = "\n".repeat(4);

        expect(grammar._testText("{}" + end)).toBe(true);
        expect(grammar.parse("{}" + end)).toEqual({});
        expect(grammar._testText('{"field0":true,"field299":false}' + end)).toBe(true);
        expect(grammar.parse('{"field0":true,"field299":false}' + end)).toEqual({field0: true, field299: false});
        expect(grammar._testText('{"field299":false,"field0":true}' + end)).toBe(false);
    });

    test("model-facing docs mark opted-in optional fields", () => {
        const params = {
            type: "object",
            properties: {
                path: {type: "string"},
                timeoutMs: {type: "integer"}
            },
            allowOptionalProperties: true,
            required: ["path"]
        } as const;
        const docs = new ChatModelFunctionsDocumentationGenerator({
            read: {
                description: "Read a file",
                params
            }
        });

        expect(docs.getTypeScriptFunctionSignatures()).toContain("timeoutMs?:");
        expect(docs.getTypeScriptFunctionSignatures()).toContain("path:");
        expect(docs.getLlama3_1FunctionSignatures()).toContain("\"allowOptionalProperties\": true");
        expect(docs.getLlama3_1FunctionSignatures()).toContain("\"required\": [\"path\"]");
    });
});
