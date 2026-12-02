import { describe, expect, it } from "vitest";
import { consoleProblem, expectedFailures, isSwiftShaderStall, type ExpectedError } from "../tools/console-filter.ts";

// Renderer names and messages as headless Chrome reported them.
const SWIFTSHADER = "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)";
const HARDWARE = "ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)";
const STALL = "[.WebGL-0x3b64000f7200]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels";
const LAST_STALL = `${STALL} (this message will no longer repeat)`;

const BASE = "http://localhost:36203/";
const MAIN = `${BASE}assets/main-C-2VubWW.js`;
const STYLE = `${BASE}assets/style-C27cqgto.js`;
const NOT_FOUND = "Failed to load resource: the server responded with a status of 404 (Not Found)";
const CORRUPT = "u: World pack does not match its manifest. Rebuild with: npm run data:build\n" +
  `    at _ (${STYLE}:1:4142)\n    at async r7 (${MAIN}:5177:59435)`;
const NO_PACK = "u: Could not load data/pack/world.pack.gz (HTTP 404). Reload to try again.\n" +
  `    at f (${STYLE}:1:1935)\n    at async Promise.all (index 0)\n    at async r7 (${MAIN}:5177:59435)`;
const NO_PROPS = "u: Could not load data/props.json (HTTP 404). Reload to try again.\n" +
  `    at f (${STYLE}:1:1935)\n    at async ${STYLE}:1:3139`;

const warning = (text: string): { type: string; text: string; url: string } => ({ type: "warning", text, url: MAIN });
const error = (text: string, url = MAIN): { type: string; text: string; url: string } => ({ type: "error", text, url });

describe("the SwiftShader stall warning", () => {
  it("is ignored in both observed forms", () => {
    for (const text of [STALL, LAST_STALL]) {
      expect(isSwiftShaderStall("warning", text, SWIFTSHADER)).toBe(true);
      expect(consoleProblem({ type: "warning", text, url: BASE }, SWIFTSHADER)).toBeNull();
    }
  });

  it("is a problem on any other renderer", () => {
    for (const renderer of [HARDWARE, "WebKit WebGL", ""]) {
      expect(consoleProblem({ type: "warning", text: STALL, url: BASE }, renderer)).toBe(`console warning: ${STALL}`);
    }
  });

  it("is a problem as an error", () => {
    expect(consoleProblem(error(STALL), SWIFTSHADER)).toBe(`console error: ${STALL}`);
  });

  it.each([
    `app failed: ${STALL}`,
    `${STALL} and the context was lost`,
    `${STALL}\nTHREE.WebGLProgram: Shader Error`,
    `${LAST_STALL}.`,
    `${STALL}\n`,
    "GPU stall due to ReadPixels",
    STALL.replace("[.WebGL-0x3b64000f7200]", ""),
    STALL.replace("Performance", "Error"),
    STALL.replace("GL_CLOSE_PATH_NV, High", "GL_INVALID_OPERATION, High"),
    STALL.replace("ReadPixels", "TexImage"),
    "[.WebGL-0x3b64000f7200]GL_INVALID_OPERATION: glDrawElements: insufficient buffer size",
    "THREE.WebGLRenderer: Context Lost.",
  ])("does not cover another warning: %j", (text) => {
    expect(consoleProblem({ type: "warning", text, url: BASE }, SWIFTSHADER)).toBe(`console warning: ${text}`);
  });

  it("leaves other console message types alone", () => {
    expect(consoleProblem({ type: "log", text: "anything", url: BASE }, SWIFTSHADER)).toBeNull();
  });
});

describe("the expected errors of the broken pages", () => {
  const pages: [string, () => ExpectedError[], { type: string; text: string; url: string }[]][] = [
    ["corrupt pack", expectedFailures.corruptPack, [error(CORRUPT), ...[1, 2].map((worker) => warning(`Landmark worker ${worker}: World pack does not match its manifest. Rebuild with: npm run data:build; building those landmarks here.`))]],
    ["missing pack", () => expectedFailures.missingPack(BASE),
      [error(NOT_FOUND, `${BASE}data/pack/world.pack.gz`), error(NO_PACK)]],
    ["missing props", () => expectedFailures.missingProps(BASE),
      [error(NOT_FOUND, `${BASE}data/props.json`), error(NO_PROPS)]],
  ];

  it.each(pages)("%s: each is allowed once", (_, expected, messages) => {
    const allowed = expected();
    for (const message of messages) expect(consoleProblem(message, SWIFTSHADER, allowed)).toBeNull();
    for (const message of messages) expect(consoleProblem(message, SWIFTSHADER, allowed)).not.toBeNull();
  });

  it.each(pages)("%s: added text or a warning is a problem", (_, expected, messages) => {
    for (const message of messages) {
      for (const changed of [
        { ...message, text: `unexpected ${message.text}` },
        { ...message, text: `${message.text} and more` },
        { ...message, text: `${message.text}\nTypeError: x is undefined` },
        { ...message, text: `${message.text}\n    at TypeError: x is undefined ${MAIN}:1:2` },
        { ...message, type: message.type === "warning" ? "error" : "warning" },
      ]) {
        expect(consoleProblem(changed, SWIFTSHADER, expected())).not.toBeNull();
      }
    }
  });

  it("rejects other errors and other pages' errors", () => {
    expect(consoleProblem(error("TypeError: x is undefined"), SWIFTSHADER, expectedFailures.corruptPack())).not.toBeNull();
    expect(consoleProblem(error(NO_PROPS), SWIFTSHADER, expectedFailures.missingPack(BASE))).not.toBeNull();
    expect(consoleProblem(error(NO_PACK), SWIFTSHADER, expectedFailures.corruptPack())).not.toBeNull();
    expect(consoleProblem(error(CORRUPT), SWIFTSHADER)).not.toBeNull();
  });

  it("allows a 404 only for the file the test removed", () => {
    for (const url of [`${BASE}data/pack/manifest.json`, `${BASE}data/props.json?v=2`, MAIN, ""]) {
      expect(consoleProblem(error(NOT_FOUND, url), SWIFTSHADER, expectedFailures.missingProps(BASE))).not.toBeNull();
    }
    expect(consoleProblem(error(NOT_FOUND.replace("404 (Not Found)", "500 (Internal Server Error)"),
      `${BASE}data/props.json`), SWIFTSHADER, expectedFailures.missingProps(BASE))).not.toBeNull();
  });
});
