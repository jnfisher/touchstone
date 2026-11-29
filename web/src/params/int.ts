/** A record, map or room number in an address: digits only, short enough to stay an exact integer. */
export const match = (param: string): boolean => /^\d{1,9}$/.test(param);
