// CODEPATH OJ — supported languages.
//
// Judge0 language ids, verified against the live public instance
// (https://ce.judge0.com/languages, 2026-12-02). NOTE: the ids are NOT
// what one might guess — Python 3 is 71 (68 is PHP!), JavaScript is 63,
// Go is 60, C# is 51. Judge0 has no separate C++17/20/23 entries: all
// three use id 54 (GCC) with `compiler_options` selecting the standard.
//
// `key` is the stable UI identifier; `id` is the Judge0 language_id
// sent to the judge. Only languages listed here are ever offered.

export interface OJLanguage {
  /** Stable key used by the UI and the /api/judge/run request. */
  key: string;
  /** Judge0 language_id. */
  id: number;
  name: string; // display name, e.g. "C++20 (GCC)"
  monaco: string; // Monaco editor language id
  extension: string;
  /** Extra compiler flags sent to Judge0 (e.g. '-std=c++20'). */
  compilerOptions?: string;
  /** Local fallback judge can execute this language on this host. */
  localSupported: boolean;
  /** Which local toolchain to use. */
  localKind: 'c' | 'cpp17' | 'cpp20' | 'cpp23' | 'python' | 'java' | 'js' | 'csharp' | 'go';
}

export const OJ_LANGUAGES: OJLanguage[] = [
  { key: 'c', id: 50, name: 'C (GCC 9)', monaco: 'c', extension: 'c', localSupported: true, localKind: 'c' },
  { key: 'cpp17', id: 54, name: 'C++17 (GCC 9)', monaco: 'cpp', extension: 'cpp', localSupported: true, localKind: 'cpp17' },
  // C++20/23 need GCC 13+, so they use the newer Judge0 entry 105
  // (GCC 14); older Judge0 instances lack it and the server falls back
  // to the local judge for these two (labelled 'local' in the UI).
  { key: 'cpp20', id: 105, name: 'C++20 (GCC 14)', monaco: 'cpp', extension: 'cpp', compilerOptions: '-std=c++20', localSupported: true, localKind: 'cpp20' },
  { key: 'cpp23', id: 105, name: 'C++23 (GCC 14)', monaco: 'cpp', extension: 'cpp', compilerOptions: '-std=c++23', localSupported: true, localKind: 'cpp23' },
  { key: 'python3', id: 71, name: 'Python 3', monaco: 'python', extension: 'py', localSupported: true, localKind: 'python' },
  { key: 'java', id: 62, name: 'Java (OpenJDK 13)', monaco: 'java', extension: 'java', localSupported: false, localKind: 'java' },
  { key: 'javascript', id: 63, name: 'JavaScript (Node.js 12)', monaco: 'javascript', extension: 'js', localSupported: true, localKind: 'js' },
  { key: 'csharp', id: 51, name: 'C# (Mono)', monaco: 'csharp', extension: 'cs', localSupported: false, localKind: 'csharp' },
  { key: 'go', id: 60, name: 'Go (1.13)', monaco: 'go', extension: 'go', localSupported: false, localKind: 'go' },
];

export const DEFAULT_LANGUAGE_KEY = 'cpp17';
export const DEFAULT_LANGUAGE_ID = 54; // C++17

export function getLanguage(id: number): OJLanguage | undefined {
  return OJ_LANGUAGES.find((l) => l.id === id);
}

export function getLanguageByKey(key: string): OJLanguage | undefined {
  return OJ_LANGUAGES.find((l) => l.key === key);
}

export function languageName(id: number): string {
  return getLanguage(id)?.name ?? `Language ${id}`;
}
