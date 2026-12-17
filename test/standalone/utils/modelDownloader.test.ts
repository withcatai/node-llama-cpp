import http from "node:http";
import os from "node:os";
import path from "node:path";
import {AddressInfo} from "node:net";
import fs from "fs-extra";
import {afterEach, beforeEach, describe, expect, test} from "vitest";
import {getFilenameForBinarySplitGgufPartUrls, resolveBinarySplitGgufPartUrls} from "../../../src/gguf/utils/resolveBinarySplitGgufPartUrls.js";
import {combineModelDownloaders, createModelDownloader} from "../../../src/utils/createModelDownloader.js";
import {resolveModelFile} from "../../../src/utils/resolveModelFile.js";


describe("utils", () => {
    describe("modelDownloader", () => {
        test("getFilenameForBinarySplitGgufPartUrls", async () => {
            const res = getFilenameForBinarySplitGgufPartUrls([
                "https://example.com/model.Q6_K.gguf.part1of2",
                "https://example.com/model.Q6_K.gguf.part2of2"
            ]);
            expect(res).to.eql("model.Q6_K.gguf");
        });

        test("getFilenameForBinarySplitGgufPartUrls with search params", async () => {
            const res = getFilenameForBinarySplitGgufPartUrls([
                "https://example.com/model.Q6_K.gguf.part1of2?hi=true",
                "https://example.com/model.Q6_K.gguf.part2of2?hello=hi"
            ]);
            expect(res).to.eql("model.Q6_K.gguf");
        });

        test("keeps an earlier .gguf directory when expanding part urls", async () => {
            const res = resolveBinarySplitGgufPartUrls("https://example.com/models/old.gguf/new.gguf.part1of2?hi=true");

            expect(res).to.eql([
                "https://example.com/models/old.gguf/new.gguf.part1of2?hi=true",
                "https://example.com/models/old.gguf/new.gguf.part2of2?hi=true"
            ]);
        });

        test("filename ignores an earlier .gguf directory", async () => {
            const res = getFilenameForBinarySplitGgufPartUrls([
                "https://example.com/models/old.gguf/new.gguf.part1of2"
            ]);

            expect(res).to.eql("new.gguf");
        });

        describe("aborting a download", () => {
            const fileSize = 1024 * 1024;
            const abortReason = new Error("aborted by the test");
            let server: http.Server;
            let modelUrl: string;
            let dirPath: string;
            let abortController: AbortController;

            beforeEach(async () => {
                const controller = new AbortController();
                let contentRequests = 0;

                abortController = controller;
                dirPath = await fs.mkdtemp(path.join(os.tmpdir(), "node-llama-cpp-test-"));
                server = http.createServer((req, res) => {
                    res.writeHead(200, {"Content-Length": fileSize});
                    if (req.method === "HEAD")
                        return void res.end();

                    // send only a part of the file and keep the connection open, so the download can only end by being aborted
                    res.write(Buffer.alloc(fileSize / 2));

                    // the first request only reads the file info
                    contentRequests++;
                    if (contentRequests === 2)
                        setTimeout(() => controller.abort(abortReason), 100);
                });
                await new Promise<void>((accept) => server.listen(0, "127.0.0.1", accept));
                modelUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/model.gguf`;
            });

            afterEach(async () => {
                server.closeAllConnections();
                await new Promise((accept) => server.close(accept));
                await fs.remove(dirPath);
            });

            test("createModelDownloader", async () => {
                const downloader = await createModelDownloader({modelUri: modelUrl, dirPath});

                await expect(downloader.download({signal: abortController.signal})).rejects.toBe(abortReason);
                expect(await fs.pathExists(downloader.entrypointFilePath)).to.eql(false);
            });

            test("combineModelDownloaders", async () => {
                const downloader = await combineModelDownloaders([
                    createModelDownloader({modelUri: modelUrl, dirPath})
                ]);

                await expect(downloader.download({signal: abortController.signal})).rejects.toBe(abortReason);
                expect(await fs.pathExists(downloader.entrypointFilePaths[0]!)).to.eql(false);
            });

            test("resolveModelFile", async () => {
                await expect(resolveModelFile(modelUrl, {
                    directory: dirPath,
                    cli: false,
                    signal: abortController.signal
                })).rejects.toBe(abortReason);
            });
        });
    });
});
