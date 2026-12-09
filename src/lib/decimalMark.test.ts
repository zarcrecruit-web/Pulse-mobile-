import { afterEach, describe, expect, it } from "vitest";
import { decimalMark, markOf, setLocale } from "./locale";

describe("decimal mark", () => {
  afterEach(() => setLocale("en-US"));

  it("reads the mark between the digits", () => {
    expect(markOf("1.1")).toBe(".");
    expect(markOf("1,1")).toBe(",");
    expect(markOf("١٫١")).toBe(".");
    expect(markOf("garbage")).toBe(".");
  });

  it("follows the locale without formatToParts", () => {
    setLocale("en-US");
    expect(decimalMark()).toBe(".");
    setLocale("de-DE");
    expect(decimalMark()).toBe(",");
    setLocale("ru-RU");
    expect(decimalMark()).toBe(",");
  });
});
