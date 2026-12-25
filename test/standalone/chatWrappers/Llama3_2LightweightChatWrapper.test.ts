import {describe, expect, test} from "vitest";
import {Llama3_2LightweightChatWrapper} from "../../../src/index.js";


describe("Llama3_2LightweightChatWrapper", () => {
    test("should zero-pad the day in the date lines", () => {
        // the model's chat template renders the date with `strftime_now("%d %b %Y")`
        const chatWrapper = new Llama3_2LightweightChatWrapper({
            todayDate: new Date("2024-07-05T00:00:00"),
            cuttingKnowledgeDate: new Date("2024-07-01T00:00:00Z")
        });
        const {contextText} = chatWrapper.generateContextState({
            chatHistory: [{type: "user", text: "Hi there!"}]
        });

        expect(contextText.toString()).toContain("Cutting Knowledge Date: 01 Jul 2024\nToday Date: 05 Jul 2024");
    });
});
