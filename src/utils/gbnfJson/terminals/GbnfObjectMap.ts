import {GbnfTerminal} from "../GbnfTerminal.js";
import {GbnfGrammarGenerator} from "../GbnfGrammarGenerator.js";
import {GbnfJsonScopeState} from "../utils/GbnfJsonScopeState.js";
import {GbnfString} from "./GbnfString.js";
import {GbnfStringValue} from "./GbnfStringValue.js";
import {GbnfWhitespace} from "./GbnfWhitespace.js";
import {GbnfGrammar} from "./GbnfGrammar.js";
import {GbnfRepetition} from "./GbnfRepetition.js";
import {GbnfCommaWhitespace} from "./GbnfCommaWhitespace.js";


export class GbnfObjectMap extends GbnfTerminal {
    public readonly fields: Array<Readonly<{key: GbnfString | GbnfStringValue, value: GbnfTerminal, required: boolean}>>;
    public readonly additionalProperties?: GbnfTerminal;
    public readonly minProperties: number;
    public readonly maxProperties?: number;
    public readonly scopeState: GbnfJsonScopeState;

    public constructor({
        fields, additionalProperties, minProperties = 0, maxProperties,
        scopeState = new GbnfJsonScopeState()
    }: {
        fields: Array<Readonly<{key: GbnfString | GbnfStringValue, value: GbnfTerminal, required: boolean}>>,
        additionalProperties?: GbnfTerminal,
        minProperties?: number, maxProperties?: number,
        scopeState?: GbnfJsonScopeState
    }) {
        super();

        this.fields = fields;
        this.additionalProperties = additionalProperties;
        this.minProperties = Math.floor(minProperties);
        this.maxProperties = maxProperties == null ? undefined : Math.floor(maxProperties);
        this.scopeState = scopeState;

        const requiredCount = fields.filter((field) => field.required).length;
        if (this.minProperties < requiredCount)
            this.minProperties = requiredCount;

        if (this.maxProperties != null && this.maxProperties < this.minProperties)
            this.maxProperties = this.minProperties;
        else if (this.maxProperties != null && this.maxProperties < 0)
            this.maxProperties = 0;
    }

    public getGrammar(grammarGenerator: GbnfGrammarGenerator): string {
        const getWhitespaceRuleName = (newScope: boolean, newLine: "before" | "after" | false) => (
            newScope
                ? new GbnfWhitespace(this.scopeState.getForNewScope(), {newLine}).resolve(grammarGenerator)
                : new GbnfWhitespace(this.scopeState, {newLine}).resolve(grammarGenerator)
        );

        const getCommaWhitespaceRule = (newScope: boolean, newLine: "before" | "after" | false) => (
            newScope
                ? new GbnfCommaWhitespace(this.scopeState.getForNewScope(), {newLine})
                : new GbnfCommaWhitespace(this.scopeState, {newLine})
        );
        const getCommaWhitespaceRuleName = (newScope: boolean, newLine: "before" | "after" | false) => (
            getCommaWhitespaceRule(newScope, newLine).resolve(grammarGenerator)
        );

        if (this.fields.some((field) => !field.required)) {
            // Schema conversion rejects these combinations first. The terminal still
            // refuses them so a directly constructed optional object cannot ignore the bounds.
            const requiredCount = this.fields.filter((field) => field.required).length;
            if (this.additionalProperties != null || this.maxProperties != null || this.minProperties > requiredCount)
                throw new Error("Optional fields require a closed object without minProperties or maxProperties");

            const comma = getCommaWhitespaceRuleName(true, "before");
            const close = new GbnfGrammar([getWhitespaceRuleName(false, "before"), '"}"']).resolve(grammarGenerator);
            const resolveBalancedAlternatives = (parts: string[]) => {
                let current = parts;

                while (current.length > 1) {
                    const next: string[] = [];
                    for (let i = 0; i < current.length; i += 2) {
                        if (i + 1 === current.length)
                            next.push(current[i]!);
                        else
                            next.push(new GbnfGrammar([current[i]!, "|", current[i + 1]!]).resolve(grammarGenerator));
                    }
                    current = next;
                }

                return current[0]!;
            };

            // Build each suffix from the end. Optional runs use a balanced alternation
            // so skip branches do not form a native rule chain deeper than 256.
            // Each field still re-pairs the current suffix alternatives, so construction
            // work can grow quadratically over a long optional run. Only the final root
            // alternatives are emitted.
            let laterMembers: string[] = [];
            let laterCanClose = true;
            for (let i = this.fields.length - 1; i >= 0; i--) {
                const {key, value, required} = this.fields[i]!;
                const continuation = laterMembers.length === 0
                    ? close
                    : laterCanClose
                        ? resolveBalancedAlternatives([
                            close,
                            new GbnfGrammar([comma, resolveBalancedAlternatives(laterMembers)]).resolve(grammarGenerator)
                        ])
                        : new GbnfGrammar([comma, resolveBalancedAlternatives(laterMembers)]).resolve(grammarGenerator);
                const member = new GbnfGrammar([
                    key.getGrammar(grammarGenerator), '":"', "[ ]?", value.resolve(grammarGenerator), continuation
                ]).resolve(grammarGenerator);

                laterMembers = required ? [member] : [member, ...laterMembers];
                laterCanClose = required ? false : laterCanClose;
            }

            const suffixStart = laterMembers.length === 0
                ? close
                : laterCanClose
                    ? resolveBalancedAlternatives([...laterMembers, close])
                    : resolveBalancedAlternatives(laterMembers);

            return new GbnfGrammar(['"{"', getWhitespaceRuleName(true, "before"), suffixStart]).getGrammar();
        }

        const objectItemsGrammar: string[] = [];
        for (const {key, value} of this.fields) {
            if (objectItemsGrammar.length > 0)
                objectItemsGrammar.push(getCommaWhitespaceRuleName(true, "before"));

            objectItemsGrammar.push(
                new GbnfGrammar([
                    key.getGrammar(grammarGenerator), '":"', "[ ]?", value.resolve(grammarGenerator)
                ]).getGrammar()
            );
        }

        if (this.additionalProperties != null) {
            const additionalPropertiesGrammar = new GbnfGrammar([
                new GbnfString().resolve(grammarGenerator), '":"', "[ ]?", this.additionalProperties.resolve(grammarGenerator)
            ]);

            if (this.minProperties > this.fields.length) {
                if (objectItemsGrammar.length > 0)
                    objectItemsGrammar.push(getCommaWhitespaceRuleName(true, "before"));

                objectItemsGrammar.push(
                    new GbnfRepetition({
                        value: additionalPropertiesGrammar,
                        separator: getCommaWhitespaceRule(true, "before"),
                        minRepetitions: this.minProperties - this.fields.length,
                        maxRepetitions: this.maxProperties == null
                            ? undefined
                            : this.maxProperties - this.fields.length
                    }).getGrammar(grammarGenerator)
                );
            } else if (this.maxProperties == null || this.maxProperties > this.fields.length) {
                if (objectItemsGrammar.length === 0)
                    objectItemsGrammar.push(
                        new GbnfRepetition({
                            value: additionalPropertiesGrammar,
                            separator: getCommaWhitespaceRule(true, "before"),
                            maxRepetitions: this.maxProperties == null
                                ? undefined
                                : this.maxProperties - this.fields.length
                        }).getGrammar(grammarGenerator)
                    );
                else
                    objectItemsGrammar.push(
                        new GbnfRepetition({
                            value: new GbnfGrammar([
                                getCommaWhitespaceRuleName(true, "before"),
                                additionalPropertiesGrammar.resolve(grammarGenerator)
                            ], true),
                            maxRepetitions: this.maxProperties == null
                                ? undefined
                                : this.maxProperties - this.fields.length
                        }).getGrammar(grammarGenerator)
                    );
            }
        }

        return new GbnfGrammar([
            '"{"', getWhitespaceRuleName(true, "before"),
            new GbnfGrammar(objectItemsGrammar).getGrammar(),
            getWhitespaceRuleName(false, "before"), '"}"'
        ]).getGrammar();
    }
}
