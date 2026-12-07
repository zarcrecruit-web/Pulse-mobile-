// The iPhone builds on GitHub, for the in-app update notice on iOS (src/state/update.ts). Each run of the iPhone build
// (.github/workflows/ios-unsigned.yml) publishes a pre-release tagged ios-build-<run number> holding Pulse-unsigned.ipa,
// and bakes that number into the app (EXPO_PUBLIC_IOS_BUILD). A later number is an update; SideStore installs it from
// the asset's URL and re-signs it on the phone (docs/runbooks/ios-sidestore.md). Pure, so it is tested in Node.

/** This app's build number, or 0 for a build made outside the iPhone workflow (no notice then). */
export const IOS_BUILD = Number(process.env.EXPO_PUBLIC_IOS_BUILD ?? 0) || 0;

/** The owner's repository: its releases list (pre-releases included, newest first). */
export const IOS_RELEASES_URL = "https://api.github.com/repos/zarcrecruit-web/Pulse-mobile-/releases?per_page=20";

export const IOS_TAG_PREFIX = "ios-build-";
export const IOS_ASSET = "Pulse-unsigned.ipa";

export type IosRelease = { build: number; page: string; ipa: string };

type GithubRelease = { tag_name?: unknown; html_url?: unknown; draft?: unknown; assets?: unknown };
type GithubAsset = { name?: unknown; browser_download_url?: unknown };

/** GitHub's releases list → the newest iPhone build that carries an .ipa, or null. */
export function parseIosReleases(json: unknown): IosRelease | null {
  let best: IosRelease | null = null;
  for (const r of Array.isArray(json) ? (json as GithubRelease[]) : []) {
    if (!r || r.draft === true || typeof r.tag_name !== "string" || typeof r.html_url !== "string") continue;
    if (!r.tag_name.startsWith(IOS_TAG_PREFIX)) continue;
    const digits = r.tag_name.slice(IOS_TAG_PREFIX.length);
    if (!/^\d+$/.test(digits)) continue;
    const build = Number(digits);
    const asset = (Array.isArray(r.assets) ? (r.assets as GithubAsset[]) : []).find((a) => a.name === IOS_ASSET && typeof a.browser_download_url === "string");
    if (!asset || (best && best.build >= build)) continue;
    best = { build, page: r.html_url, ipa: asset.browser_download_url as string };
  }
  return best;
}

/** SideStore's link that downloads an .ipa and installs it (docs.sidestore.io, URL schema). */
export const sideStoreInstallUrl = (ipa: string) => `sidestore://install?url=${encodeURIComponent(ipa)}`;
