import { connectDB, disconnectDB } from "../config/db.js";
import { DoctorProfileModel } from "../modules/doctors/doctor.model.js";
import { UserModel } from "../modules/users/user.model.js";
import { logger } from "../utils/logger.js";

async function main(): Promise<void> {
    await connectDB();
    try {
        // createIndexes is ADDITIVE. syncIndexes also DROPS indexes missing from the schema:
        // right for a reviewed migration, dangerous as an automatic boot step.
        for (const m of [UserModel, DoctorProfileModel]) {
            await m.createIndexes();
            logger.info({ model: m.modelName }, "indexes ensured");
        }
    } finally {
        await disconnectDB();
    }
}

main().then(
    () => { process.exitCode = 0; },
    (err) => { logger.fatal({ err }, "index sync failed"); process.exitCode = 1; },
);