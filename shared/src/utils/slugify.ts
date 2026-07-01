/**
 * Convert a string into a filesystem-safe slug.
 * Lowercase, replace non-alphanumeric chars with hyphens, collapse runs.
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
