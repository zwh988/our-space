/**
 * Artwork lives as plain PNG files in public/art/ (see docs/ASSETS.md), so it can be
 * redrawn and swapped without touching code. Paths are relative to the site base.
 */
export function artUrl(path: string): string {
  return `${import.meta.env.BASE_URL}art/${path}`
}
