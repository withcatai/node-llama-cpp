import {GbnfTerminal} from "../GbnfTerminal.js";
import {reservedRuleNames} from "./gbnfConsts.js";


export class GbnfNumber extends GbnfTerminal {
    public readonly allowFractional: boolean;

    public constructor({allowFractional = true}: {allowFractional: boolean}) {
        super();
        this.allowFractional = allowFractional;
    }

    public getGrammar(): string {
        const num = '"-"? ("0" | [1-9] [0-9]{0,15})';
        const exponent = ' ([eE] [-+]? ("0" | [1-9] [0-9]{0,15}))?';

        if (this.allowFractional)
            return num + ' ("." [0-9]{1,16})?' + exponent;

        // no exponent: `1e-1` is `0.1` and `1e400` is `Infinity`, neither of which is an integer,
        // so an exponent would let the model generate a value that fails the schema validation
        return num;
    }

    protected override getRuleName(): string {
        if (this.allowFractional)
            return reservedRuleNames.number.fractional;

        return reservedRuleNames.number.integer;
    }
}
