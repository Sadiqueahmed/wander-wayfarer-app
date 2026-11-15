/** The word you type to delete your account (P8.4); the server checks it too. */
export const CONFIRM_WORD = "DELETE";

/** Case and surrounding spaces don't matter: phone keyboards capitalise on their own. */
export const canConfirmDelete = (typed: string): boolean => typed.trim().toUpperCase() === CONFIRM_WORD;
