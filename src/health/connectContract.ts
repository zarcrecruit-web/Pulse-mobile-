// Type-level only: connect.ios.ts (Apple Health) must export everything connect.ts (Health Connect) does, with types
// that fit, because Metro swaps one for the other by platform and every importer is written against connect.ts.
type Android = typeof import("./connect");
type Ios = typeof import("./connect.ios");

/** `true` when they match; otherwise `never`, and the constant below fails tsc. */
export type ConnectContract = [keyof Android] extends [keyof Ios] ? (Ios extends Pick<Android, keyof Ios & keyof Android> ? true : never) : never;
export const connectContract: ConnectContract = true;
