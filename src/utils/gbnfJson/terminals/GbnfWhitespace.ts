import {GbnfTerminal} from "../GbnfTerminal.js";
import {GbnfGrammarGenerator} from "../GbnfGrammarGenerator.js";
import {GbnfJsonScopeState} from "../utils/GbnfJsonScopeState.js";
import {reservedRuleNames} from "./gbnfConsts.js";
import {GbnfVerbatimText} from "./GbnfVerbatimText.js";


export class GbnfWhitespace extends GbnfTerminal {
    public readonly scopeState: GbnfJsonScopeState;
    public readonly newLine: "before" | "after" | false;

    public constructor(scopeState: GbnfJsonScopeState, {
        newLine = "before"
    }: {
        newLine?: "before" | "after" | false
    } = {}) {
        super();
        this.scopeState = scopeState;
        this.newLine = newLine;
    }

    public getGrammar(grammarGenerator: GbnfGrammarGenerator): string {
        return this._getGrammar(grammarGenerator);
    }

    protected override getGrammarFromResolve(grammarGenerator: GbnfGrammarGenerator): string {
        return this._getGrammar(grammarGenerator, false);
    }

    private _getGrammar(grammarGenerator: GbnfGrammarGenerator, wrap: boolean = true): string {
        const {allowNewLines, scopePadSpaces} = this.scopeState.settings;
        if (!allowNewLines || this.newLine === false)
            return "[ ]?";

        const values: string[] = [];
        if (this.newLine === "before")
            values.push("[\\n]");

        const nestingScope = this.scopeState.currentNestingScope;
        if (nestingScope !== 0) {
            const allowTwoSpaces = grammarGenerator.allowTwoSpaceIndentation && scopePadSpaces === 4;
            const spaces = verbatimTextRepetition(" ", nestingScope * (allowTwoSpaces ? 2 : scopePadSpaces));

            values.push(or([
                // Share the two-space prefix with the four-space alternative.
                allowTwoSpaces ? spaces + " (" + spaces + ")?" : spaces,
                verbatimTextRepetition("\t", nestingScope)
            ]));
        }

        if (this.newLine === "after")
            values.push("[\\n]");

        return or([values.join(" "), "[ ]?"], wrap);
    }

    protected override getRuleName(): string {
        return reservedRuleNames.whitespace({
            newLine: this.scopeState.settings.allowNewLines
                ? this.newLine
                : false,
            scopeSpaces: this.scopeState.settings.scopePadSpaces,
            nestingScope: this.scopeState.currentNestingScope
        });
    }
}

function or(definitions: string[], wrap: boolean = true) {
    if (!wrap)
        return definitions.join(" | ");

    return "(" + definitions.join(" | ") + ")";
}

function verbatimTextRepetition(text: string, count: number) {
    const textRepetitionGrammar = new GbnfVerbatimText(text.repeat(count)).getGrammar();

    if (count <= 1)
        return textRepetitionGrammar;

    const textRepetitionGrammarWithRepetition = new GbnfVerbatimText(text).getGrammar() + "{" + count + "}";
    if (textRepetitionGrammarWithRepetition.length < textRepetitionGrammar.length)
        return textRepetitionGrammarWithRepetition;

    return textRepetitionGrammar;
}
