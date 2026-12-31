import {GbnfJsonSchema} from "./types.js";
import {getGbnfJsonTerminalForGbnfJsonSchema} from "./utils/getGbnfJsonTerminalForGbnfJsonSchema.js";
import {GbnfGrammarGenerator} from "./GbnfGrammarGenerator.js";
import {GbnfJsonScopeState} from "./utils/GbnfJsonScopeState.js";


export function getGbnfGrammarForGbnfJsonSchema(schema: Readonly<GbnfJsonSchema>, {
    allowNewLines = true,
    scopePadSpaces
}: {
    allowNewLines?: boolean,
    scopePadSpaces?: number
} = {}): string {
    const grammarGenerator = new GbnfGrammarGenerator({allowTwoSpaceIndentation: scopePadSpaces === undefined});
    const scopeState = new GbnfJsonScopeState({allowNewLines, scopePadSpaces: scopePadSpaces ?? 4});
    const rootTerminal = getGbnfJsonTerminalForGbnfJsonSchema(schema, grammarGenerator, scopeState);
    const rootGrammar = rootTerminal.resolve(grammarGenerator, true);

    return grammarGenerator.generateGbnfFile(rootGrammar + ` "${"\\n".repeat(4)}"` + " [\\n]*");
}
