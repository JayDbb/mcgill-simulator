import { describe, expect, it } from "vitest";
import {
  clip,
  createAnnotator,
  escapeData,
  escapeProperty,
  inGithubActions,
  MAX_ERROR_ANNOTATIONS,
  MAX_MESSAGE_LENGTH,
  workflowCommand,
} from "../tools/gh-annotations.ts";

describe("workflow command escaping", () => {
  it("escapes %, CR and LF in data, % first so it is not escaped twice", () => {
    expect(escapeData("100% a\r\nb")).toBe("100%25 a%0D%0Ab");
  });

  it("also escapes : and , in properties", () => {
    expect(escapeProperty("a:b,c%\n")).toBe("a%3Ab%2Cc%25%0A");
  });

  it("formats a command with and without a title", () => {
    expect(workflowCommand("error", "draw calls 150 > 149", "smoke fail")).toBe("::error title=smoke fail::draw calls 150 > 149");
    expect(workflowCommand("notice", "x")).toBe("::notice::x");
  });

  it("cuts long messages and keeps each command on one line", () => {
    const line = workflowCommand("error", "x".repeat(5000) + "\nmore");
    expect(line.length).toBeLessThan(MAX_MESSAGE_LENGTH + 30);
    expect(line).not.toMatch(/[\r\n]/);
    expect(clip("abc", 3)).toBe("abc");
    expect(clip("abcd", 3)).toBe("ab…");
  });
});

describe("annotator", () => {
  it("does nothing when disabled and is enabled only by GITHUB_ACTIONS=true", () => {
    const lines: string[] = [];
    const a = createAnnotator(false, (l) => lines.push(l));
    a.error("x");
    a.notice("y");
    a.group("g");
    a.summary("1/3", 1, "route");
    expect(lines).toEqual([]);
    expect(inGithubActions({ GITHUB_ACTIONS: "true" })).toBe(true);
    expect(inGithubActions({})).toBe(false);
    expect(inGithubActions({ GITHUB_ACTIONS: "false" })).toBe(false);
  });

  it("caps error annotations and says in the summary how many were left out", () => {
    const lines: string[] = [];
    const a = createAnnotator(true, (l) => lines.push(l));
    for (let i = 0; i < MAX_ERROR_ANNOTATIONS + 3; i++) a.error(`bad ${i}`);
    a.summary("2/3", MAX_ERROR_ANNOTATIONS + 3, "pages, avatar");
    const errors = lines.filter((l) => l.startsWith("::error"));
    expect(errors).toHaveLength(MAX_ERROR_ANNOTATIONS + 1);
    expect(errors.at(-1)).toBe("::error title=smoke shard failed::shard 2/3 (pages, avatar): 11 problem(s); 3 more in the log");
  });

  it("reports a passing shard as a notice and wraps sections in groups", () => {
    const lines: string[] = [];
    const a = createAnnotator(true, (l) => lines.push(l));
    a.group("section route");
    a.endGroup();
    a.summary("1/3", 0, "route");
    expect(lines).toEqual(["::group::section route", "::endgroup::", "::notice title=smoke shard passed::shard 1/3 (route): passed"]);
  });
});
