import { describe, expect, it } from "vitest";
import { parseIosReleases, sideStoreInstallUrl } from "./iosRelease";

const rel = (tag: string, assets: { name: string; browser_download_url: string }[] = [{ name: "Pulse-unsigned.ipa", browser_download_url: `https://x/${tag}.ipa` }], extra = {}) => ({
  tag_name: tag,
  html_url: `https://github.com/r/releases/tag/${tag}`,
  prerelease: true,
  assets,
  ...extra,
});

describe("iPhone releases", () => {
  it("picks the newest iPhone build with an .ipa", () => {
    const r = parseIosReleases([rel("ios-build-12"), rel("v1.2.0"), rel("ios-build-15"), rel("ios-build-14")]);
    expect(r).toEqual({ build: 15, page: "https://github.com/r/releases/tag/ios-build-15", ipa: "https://x/ios-build-15.ipa" });
  });

  it("skips drafts, other tags and builds without the .ipa", () => {
    expect(parseIosReleases([rel("ios-build-20", [])])).toBeNull();
    expect(parseIosReleases([rel("ios-build-21", undefined, { draft: true })])).toBeNull();
    expect(parseIosReleases([rel("ios-build-x"), rel("android-1")])).toBeNull();
    expect(parseIosReleases(null)).toBeNull();
  });

  it("builds SideStore's install link", () => {
    expect(sideStoreInstallUrl("https://github.com/a/b/releases/download/ios-build-3/Pulse-unsigned.ipa")).toBe(
      "sidestore://install?url=https%3A%2F%2Fgithub.com%2Fa%2Fb%2Freleases%2Fdownload%2Fios-build-3%2FPulse-unsigned.ipa",
    );
  });
});
