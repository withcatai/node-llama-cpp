import {describe, expect, test} from "vitest";
import {GbnfNumber} from "../../../src/utils/gbnfJson/terminals/GbnfNumber.js";
import {getGbnfGrammarForGbnfJsonSchema} from "../../../src/utils/gbnfJson/getGbnfGrammarForGbnfJsonSchema.js";
import {validateObjectAgainstGbnfSchema} from "../../../src/utils/gbnfJson/utils/validateObjectAgainstGbnfSchema.js";

// Turns the number rules into a regular expression. They only use quoted literals,
// character classes, groups, alternation and quantifiers, which mean the same in both.
function numberRuleToRegExp(rule: string) {
    const source = rule
        .replaceAll(/"([^"]*)"/g, (_, literal: string) => literal.replaceAll(/[.+\-]/g, "\\$&"))
        .replaceAll(" ", "");

    return new RegExp("^(?:" + source + ")$");
}

describe("utils", () => {
    describe("GbnfNumber", () => {
        const integerRule = numberRuleToRegExp(new GbnfNumber({allowFractional: false}).getGrammar());
        const numberRule = numberRuleToRegExp(new GbnfNumber({allowFractional: true}).getGrammar());

        test("integer rule only matches text that parses to an integer", () => {
            for (const text of ["0", "7", "-42", "1234567890123456"])
                expect(integerRule.test(text), text).toBe(true);

            for (const text of ["1e-1", "5E-3", "1e400", "1.5", "01"])
                expect(integerRule.test(text), text).toBe(false);
        });

        test("every integer the rule matches passes the schema validation", () => {
            for (const text of ["0", "-0", "42", "-9007199254740991"]) {
                expect(integerRule.test(text), text).toBe(true);
                expect(validateObjectAgainstGbnfSchema(JSON.parse(text), {type: "integer"}), text).toBe(true);
            }

            // what the exponent used to allow
            expect(() => validateObjectAgainstGbnfSchema(JSON.parse("1e-1"), {type: "integer"})).toThrow();
            expect(() => validateObjectAgainstGbnfSchema(JSON.parse("1e400"), {type: "integer"})).toThrow();
        });

        test("number rule keeps fractions and exponents", () => {
            for (const text of ["0", "-1.5", "1e-1", "2.5E+10"])
                expect(numberRule.test(text), text).toBe(true);
        });

        test("integer schema grammar", () => {
            expect(getGbnfGrammarForGbnfJsonSchema({type: "integer"}).split("\n")).toContain(
                'integer-number-rule ::= "-"? ("0" | [1-9] [0-9]{0,15})'
            );
        });
    });
});
