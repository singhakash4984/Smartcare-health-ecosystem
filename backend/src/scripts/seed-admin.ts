import { z } from "zod";
import { connectDB, disconnectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { UserModel } from "../modules/users/user.model.js";
import { logger } from "../utils/logger.js";
import { hashPassword } from "../utils/password.js";

// CI and operators branch on these. 0 must mean "an admin with this email exists".
const EXIT = { OK: 0, FAILED: 1, EMAIL_TAKEN_BY_NON_ADMIN: 2 } as const;

const schema = z
    .object({
        ADMIN_NAME: z.string().trim().min(2).max(100).default("Admin"),
        ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
        ADMIN_PASSWORD: z
            .string()
            .min(12)
            .max(128)
            .refine((p) => new Set(p).size >= 8, "too few distinct characters")
            .refine((p) => !/password|change.?me|admin|12345/i.test(p), "looks like a placeholder"),
    })
    .superRefine((v, ctx) => {
        const local = v.ADMIN_EMAIL.split("@")[0] ?? "";
        if (local.length >= 3 && v.ADMIN_PASSWORD.toLowerCase().includes(local)) {
            ctx.addIssue({
                code: "custom",
                path: ["ADMIN_PASSWORD"],
                message: "must not contain the email name",
            });
        }
    });

function loadInput(): z.infer<typeof schema> {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
        // console, not logger: this is operator-facing CLI output, and Zod 4 doesn't echo inputs.
        console.error("Invalid admin variables:\n" + z.prettifyError(parsed.error));
        process.exit(EXIT.FAILED);
    }
    return parsed.data;
}

async function main(): Promise<number> {
    const input = loadInput();

    if (env.NODE_ENV === "production" && !process.argv.includes("--confirm-production")) {
        console.error("Refusing to run in production without --confirm-production");
        return EXIT.FAILED;
    }

    await connectDB(); // logs host + db name: read that line before trusting this run

    try {
        // Upsert is only race-safe with a unique index. Build it explicitly here: idempotent,
        // creates the collection on a fresh DB, and fails LOUDLY if duplicates already exist.
        await UserModel.createIndexes();

        const passwordHash = await hashPassword(input.ADMIN_PASSWORD);

        // One atomic operation replaces findOne + create. The equality filter seeds `email`
        // on insert; $setOnInsert never touches an existing document.
        // Update paths skip document validators: acceptable for constants + Zod-validated
        // input, and the integration test reads the stored document back to prove it.
        const result = await UserModel.updateOne(
            { email: input.ADMIN_EMAIL },
            { $setOnInsert: { name: input.ADMIN_NAME, passwordHash, role: "admin" } },
            { upsert: true },
        );

        if (result.upsertedCount === 1) {
            logger.info({ userId: String(result.upsertedId) }, "admin created");
            return EXIT.OK;
        }

        const existing = await UserModel.findOne({ email: input.ADMIN_EMAIL }).select("role").lean();
        if (existing?.role === "admin") {
            logger.info("admin already exists, nothing changed");
            return EXIT.OK;
        }

        // NEVER promote: with open registration this email may be attacker-owned.
        logger.error(
            { role: existing?.role },
            "email already belongs to a non-admin account; nothing changed",
        );
        return EXIT.EMAIL_TAKEN_BY_NON_ADMIN;
    } finally {
        await disconnectDB(); // runs on success AND failure
    }
}

main().then(
    (code) => {
        process.exitCode = code; // not process.exit(): let pino and the driver flush
    },
    (err) => {
        logger.fatal({ err }, "create-admin failed");
        process.exitCode = EXIT.FAILED;
    },
);