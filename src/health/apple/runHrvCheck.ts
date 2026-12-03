// The Apple HRV night summary exists on iOS only (runHrvCheck.ios.ts); Android's data check has nothing to add.
export async function appleHrvReport(_timeZone: string, _days = 14): Promise<string | null> {
  return null;
}
