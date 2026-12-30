// The same rule as the check of the profiles table
const USERNAME_PATTERN = /^[A-Z0-9_]{3,10}$/;

export const USERNAME_MAX = 10;

export const USERNAME_RULE = "De 3 a 10 letras, números o guiones bajos.";

export function isUsername(value: unknown): value is string {
  return typeof value === "string" && USERNAME_PATTERN.test(value);
}
