import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach } from "vitest";

// env.ts validates at import time, so these MUST be set before anything imports it.
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://placeholder/test";
process.env.CLIENT_URL = "http://localhost:3000";
process.env.JWT_ACCESS_SECRET = "test-access-secret-0123456789abcdefghijklmnop";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-qrstuvwxyz9876543210zyxwvu";
process.env.LOG_LEVEL = "silent";

let mongod: MongoMemoryServer;

beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    // autoIndex is off in production code paths: build the indexes the tests depend on.
    await Promise.all(Object.values(mongoose.models).map((m) => m.createIndexes()));
});

beforeEach(async () => {
    // Clear data, keep indexes.
    await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
});