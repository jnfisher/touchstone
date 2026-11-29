import { isTool } from '$lib/tools';

export const match = (param: string): boolean => isTool(param);
