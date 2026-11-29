import {afterEach, describe, expect, test, vi} from "vitest";

describe("testBindingBinary", () => {
    afterEach(() => {
        vi.resetModules();
        vi.doUnmock("node:child_process");
        delete (process as {type?: string}).type;
        delete (process.versions as {electron?: string}).electron;
    });

    test("doesn't fork a test process inside an Electron utility process", async () => {
        const fork = vi.fn(() => {
            throw new Error("a test process must not be forked");
        });
        vi.doMock("node:child_process", () => ({fork}));
        vi.spyOn(console, "warn").mockImplementation(() => void 0);

        (process.versions as {electron?: string}).electron = "40.0.0";
        (process as {type?: string}).type = "utility";

        const {testBindingBinary} = await import("../../../src/bindings/utils/testBindingBinary.js");

        expect(await testBindingBinary("/does/not/exist.node", undefined, false)).toBe(true);
        expect(fork).not.toHaveBeenCalled();
    });
});
