/**
 * Filter chips worth showing (P5.8): drop options with a count of 0, which only
 * lead to an empty list, but always keep the active one and any without a count.
 */
export function nonEmptyOptions<T extends { value: string; count?: number }>(options: T[], isActive: (value: string) => boolean): T[] {
  return options.filter((o) => o.count == null || o.count > 0 || isActive(o.value));
}
