/** The first part of a sheet's address: the Sandbox's, or a realm character's (`/character/realm/<id>`). */
export const match = (param: string): boolean => param === 'sandbox' || param === 'realm';
