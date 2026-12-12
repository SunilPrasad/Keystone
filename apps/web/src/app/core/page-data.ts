/**
 * How every page loads its data (CLAUDE.md "Code readability"): Angular `resource()` keyed on
 * what the data depends on (team, month …), with the value, the error as words, and a loading
 * flag ready for the template. Changing a key reloads; `reload()` loads again after a save.
 */
import { computed, resource, Signal } from '@angular/core';
import { errorText } from '../data/convert';

export interface PageData<T> {
  /** The loaded value; null while loading for the first time or after an error. */
  readonly value: Signal<T | null>;
  /** What went wrong, in words; null when all is well. */
  readonly error: Signal<string | null>;
  readonly isLoading: Signal<boolean>;
  reload(): void;
}

/**
 * @param key what the data depends on; return undefined to wait (for example, no team chosen yet).
 * @param load fetches the data for a key.
 */
export function pageData<K, T>(
  key: () => K | undefined,
  load: (key: K) => Promise<T>,
): PageData<T> {
  const ref = resource({ params: key, loader: ({ params }) => load(params) });
  return {
    value: computed(() => (ref.hasValue() ? (ref.value() as T) : null)),
    error: computed(() => (ref.error() ? errorText(ref.error()) : null)),
    isLoading: ref.isLoading,
    reload: () => void ref.reload(),
  };
}
