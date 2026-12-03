import { readFileSync } from "fs";
import path from "path";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const imageSize = require("../tools/image-size-compat/index.cjs");

describe("patched image parser with the Metro API", () => {
  const filename = path.join(__dirname, "../src/img/monkey-transparent.png");
  it("reads image dimensions from the filename used by Metro", () => {
    expect(imageSize(filename)).toMatchObject({ width: 1254, height: 1254, type: "png" });
  });
  it("supports bytes and the old asynchronous API", async () => {
    expect(imageSize(readFileSync(filename))).toEqual(imageSize(filename));
    const result = await new Promise((resolve, reject) => imageSize(filename, (error: unknown, size: unknown) => error ? reject(error) : resolve(size)));
    expect(result).toEqual(imageSize(filename));
  });
  it("rejects malformed data and propagates file errors", () => {
    expect(() => imageSize(Buffer.from([0, 1, 2, 3]))).toThrow();
    expect(() => imageSize(path.join(__dirname, "missing-image.png"))).toThrow();
  });
});
