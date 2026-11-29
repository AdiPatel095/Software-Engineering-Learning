// The few Node APIs the tests and tools use, declared here so the strict check needs no @types/node (the
// only dev dependency is TypeScript). Node runs the tests itself: `npm test`.

declare module 'node:assert/strict' {
  type Message = string | Error;
  interface Assert {
    (value: unknown, message?: Message): asserts value;
    ok(value: unknown, message?: Message): asserts value;
    equal<T>(actual: unknown, expected: T, message?: Message): asserts actual is T;
    notEqual(actual: unknown, expected: unknown, message?: Message): void;
    deepEqual<T>(actual: unknown, expected: T, message?: Message): asserts actual is T;
    notDeepEqual(actual: unknown, expected: unknown, message?: Message): void;
    match(value: string, pattern: RegExp, message?: Message): void;
    doesNotMatch(value: string, pattern: RegExp, message?: Message): void;
    throws(fn: () => unknown, expected?: unknown, message?: Message): void;
    doesNotThrow(fn: () => unknown, message?: Message): void;
    rejects(promise: Promise<unknown> | (() => Promise<unknown>), expected?: unknown, message?: Message): Promise<void>;
  }
  const assert: Assert;
  export default assert;
}

declare module 'node:test' {
  type Fn = (t: unknown) => void | Promise<void>;
  export function test(name: string, fn: Fn): Promise<void>;
  export function test(name: string, options: object, fn: Fn): Promise<void>;
  export function describe(name: string, fn: () => void | Promise<void>): Promise<void>;
  export function it(name: string, fn: Fn): Promise<void>;
}

declare module 'node:fs' {
  type Dirent = { name: string; isDirectory(): boolean; isFile(): boolean };
  export function existsSync(path: string): boolean;
  export function readdirSync(path: string): string[];
  export function readdirSync(path: string, options: { withFileTypes: true }): Dirent[];
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function writeFileSync(path: string, data: string): void;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
}

declare module 'node:path' {
  export function join(...parts: string[]): string;
}

declare const process: { env: Record<string, string | undefined>; argv: string[] };

interface ImportMeta {
  dirname: string;
  filename: string;
}
