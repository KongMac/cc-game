export const KNOWN_ACCOUNT_STORAGE_PREFIXES: readonly string[];
export function keyMatchesAccount(key: string, accountId: string): boolean;
export function validUsername(id: string): boolean;
export function validPassword(passcode: string): boolean;
