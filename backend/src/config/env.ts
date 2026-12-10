import { z } from "zod";

const mongoUri = z
  .string()
  .regex(/^mongodb(\+srv)?:\/\/.+/, "must start with mongodb:// or mongodb+srv://");

// Heuristic, not real entropy measurement. Generate with: openssl rand -base64 48
const secret = z
  .string()
  .min(32, "must be at least 32 characters")
  .refine((s) => new Set(s).size >= 12, "looks low-entropy (too many repeated characters)")
  .refine((s) => !/change.?me|secret|example|password/i.test(s), "looks like a placeholder");

// Single http(s) origin, normalized: no path, no trailing slash.
const origin = z.url({ protocol: /^https?$/ }).transform((u) => new URL(u).origin);

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]), // no default: fail closed
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: mongoUri,
    CLIENT_URL: origin,
    JWT_ACCESS_SECRET: secret,
    JWT_REFRESH_SECRET: secret,
    MONGO_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).optional(),
    // Hop count, never "true". ALB only = 1, CDN + ALB = 2, no proxy = 0.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
    // Must be below your orchestrator's kill deadline (k8s default grace: 30s).
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1_000).default(10_000),
    // Pause after failing readiness so the LB stops routing to us (~5000 on k8s).
    SHUTDOWN_DELAY_MS: z.coerce.number().int().min(0).default(0),
    JWT_ISSUER: z.string().min(1).default("clinic-api"),
    JWT_AUDIENCE: z.string().min(1).default("clinic-web"),
    ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
    REFRESH_TTL_SECONDS: z.coerce.number().int().min(3600).default(604_800),
  })
  .refine((e) => e.JWT_ACCESS_SECRET !== e.JWT_REFRESH_SECRET, {
    path: ["JWT_REFRESH_SECRET"],
    message: "must differ from JWT_ACCESS_SECRET",
  })
  .refine((e) => e.SHUTDOWN_DELAY_MS < e.SHUTDOWN_TIMEOUT_MS, {
    path: ["SHUTDOWN_DELAY_MS"],
    message: "must be less than SHUTDOWN_TIMEOUT_MS",
  })
  // and in the schema's refinements:
.refine((e) => e.REFRESH_TTL_SECONDS > e.ACCESS_TTL_SECONDS, {
  path: ["REFRESH_TTL_SECONDS"],
  message: "must be greater than ACCESS_TTL_SECONDS",
})
  .refine((e) => e.NODE_ENV !== "production" || e.CLIENT_URL.startsWith("https://"), {
    path: ["CLIENT_URL"],
    message: "must be https in production",
  });

export type Env = z.infer<typeof schema>;

/** Pure and testable: throws instead of exiting. */
export function parseEnv(source: NodeJS.ProcessEnv): Readonly<Env> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error("Invalid environment variables:\n" + z.prettifyError(result.error));
  }
  return Object.freeze(result.data);
}

// Only place that exits. console, not logger: logger imports env (circular).
function load(): Readonly<Env> {
  try {
    return parseEnv(process.env);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

export const env = load();