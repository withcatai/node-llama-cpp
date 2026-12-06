import {afterEach, beforeEach, describe, expect, test, vi} from "vitest";

type ElectronProcess = NodeJS.Process & {
    type?: string,
    _linkedBinding?: (name: string) => {isRunAsNodeEnabled?: () => boolean}
};

describe("testBindingBinary", () => {
    const electronProcess = process as ElectronProcess;
    const originalLinkedBinding = electronProcess._linkedBinding;
    const forkError = new Error("forked a test process");
    const fork = vi.fn(() => {
        throw forkError;
    });

    beforeEach(() => {
        vi.doMock("node:child_process", () => ({fork}));
    });

    afterEach(() => {
        vi.resetModules();
        vi.doUnmock("node:child_process");
        vi.restoreAllMocks();
        fork.mockClear();
        delete electronProcess.type;
        electronProcess._linkedBinding = originalLinkedBinding;
        delete (process.versions as {electron?: string}).electron;
    });

    function mockElectronUtilityProcess(runAsNodeEnabled: boolean) {
        (process.versions as {electron?: string}).electron = "40.0.0";
        electronProcess.type = "utility";
        electronProcess._linkedBinding = (name) => (
            name === "electron_common_features"
                ? {isRunAsNodeEnabled: () => runAsNodeEnabled}
                : {}
        );
    }

    async function runTest() {
        const {testBindingBinary} = await import("../../../src/bindings/utils/testBindingBinary.js");
        return testBindingBinary("/does/not/exist.node", undefined, false);
    }

    test("skips the test with a warning in an Electron utility process with the RunAsNode fuse disabled", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => void 0);
        mockElectronUtilityProcess(false);

        expect(await runTest()).toBe(true);
        expect(fork).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledOnce();
    });

    test("runs the test in an Electron utility process with the RunAsNode fuse enabled", async () => {
        mockElectronUtilityProcess(true);

        await expect(runTest()).rejects.toBe(forkError);
        expect(fork).toHaveBeenCalledOnce();
    });

    test("runs the test in Node.js", async () => {
        await expect(runTest()).rejects.toBe(forkError);
        expect(fork).toHaveBeenCalledOnce();
    });
});
