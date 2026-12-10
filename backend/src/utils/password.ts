import argon2 from "argon2";

// OWASP floor for argon2id: m=19 MiB, t=2, p=1. Benchmark on YOUR production hardware
// and raise memoryCost until one hash costs ~100-250 ms. Imported by register,
// change-password and the admin script, so parameters can't drift apart.
export const ARGON2_OPTIONS = {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
} as const;

export const hashPassword = (plain: string): Promise<string> =>
    argon2.hash(plain, ARGON2_OPTIONS);

/** Use after a successful login to upgrade old hashes without forcing resets. */
export const needsRehash = (hash: string): boolean =>
    argon2.needsRehash(hash, ARGON2_OPTIONS);