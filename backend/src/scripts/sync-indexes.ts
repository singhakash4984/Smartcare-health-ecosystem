import { connectDB, disconnectDB } from "../config/db.js";
import { AppointmentModel } from "../modules/appointments/appointment.model.js";
import { DoctorProfileModel } from "../modules/doctors/doctor.model.js";
import { DoctorScheduleModel } from "../modules/doctors/schedule.model.js";
import { PatientProfileModel } from "../modules/patients/patient.model.js";
import { UserModel } from "../modules/users/user.model.js";
import { logger } from "../utils/logger.js";
import { MODELS } from "./models.js";
import { ConsultationModel } from "../modules/consultation/consultation.model.js";
import {
  PaymentModel,
  InvoiceModel,
} from "../modules/billing/billing.model.js";
import {
  MedicineModel,
  DispenseModel,
} from "../modules/pharmacy/pharmacy.model.js";
import { LabOrderModel } from "../modules/lab/lab.model.js";
import { NotificationModel } from "../modules/notification/notification.model.js";

const EXIT = { OK: 0, FAILED: 1, DUPLICATES: 2 } as const;

// A unique index build over duplicate data fails AFTER the scan. Find the offenders first
// and print readable keys instead of a bare E11000.
const PREFLIGHT: { name: string; run: () => Promise<unknown[]> }[] = [
  {
    name: "users.email",
    run: () =>
      UserModel.aggregate([
        { $group: { _id: "$email", n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "appointments.doctor_slot",
    run: () =>
      AppointmentModel.aggregate([
        { $match: { status: "booked" } },
        {
          $group: {
            _id: { d: "$doctorId", date: "$date", t: "$startTime" },
            n: { $sum: 1 },
          },
        },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "appointments.patient_slot",
    run: () =>
      AppointmentModel.aggregate([
        { $match: { status: "booked" } },
        {
          $group: {
            _id: { p: "$patientId", date: "$date", t: "$startTime" },
            n: { $sum: 1 },
          },
        },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "doctorprofiles.userId",
    run: () =>
      DoctorProfileModel.aggregate([
        { $group: { _id: "$userId", n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "doctorschedules.userId",
    run: () =>
      DoctorScheduleModel.aggregate([
        { $group: { _id: "$userId", n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "patientprofiles.userId",
    run: () =>
      PatientProfileModel.aggregate([
        { $group: { _id: "$userId", n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "consultations.appointmentId",
    run: () =>
      ConsultationModel.aggregate([
        { $group: { _id: "$appointmentId", n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "invoices.appointmentId",
    run: () =>
      InvoiceModel.aggregate([
        { $group: { _id: "$appointmentId", n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "payments.invoice_key",
    run: () =>
      PaymentModel.aggregate([
        {
          $group: {
            _id: { i: "$invoiceId", k: "$idempotencyKey" },
            n: { $sum: 1 },
          },
        },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "medicines.nameLower",
    run: () =>
      MedicineModel.aggregate([
        { $group: { _id: "$nameLower", n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "dispenses.consultation_item",
    run: () =>
      DispenseModel.aggregate([
        {
          $group: {
            _id: { c: "$consultationId", i: "$itemIndex" },
            n: { $sum: 1 },
          },
        },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "laborders.consultation_test",
    run: () =>
      LabOrderModel.aggregate([
        {
          $group: {
            _id: { c: "$consultationId", t: "$testNameLower" },
            n: { $sum: 1 },
          },
        },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
  {
    name: "notifications.user_dedupe",
    run: () =>
      NotificationModel.aggregate([
        { $group: { _id: { u: "$userId", k: "$dedupeKey" }, n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } },
        { $limit: 20 },
      ]),
  },
];

async function preflight(): Promise<boolean> {
  let clean = true;
  for (const check of PREFLIGHT) {
    const dupes = await check.run();
    if (dupes.length > 0) {
      clean = false;
      // Keys only. These are ids and dates, never patient text.
      logger.error(
        { check: check.name, sample: dupes },
        "duplicates block a unique index",
      );
    }
  }
  return clean;
}

async function main(): Promise<number> {
  await connectDB(); // logs host and db name: read that line before trusting this run

  try {
    if (!(await preflight())) return EXIT.DUPLICATES; // nothing has been built yet

    // Don't fail fast: one bad model must not leave the others unsynced.
    const failures: string[] = [];
    for (const m of MODELS) {
      try {
        // createIndexes is ADDITIVE. syncIndexes also DROPS indexes missing from the
        // schema: right for a reviewed migration, dangerous as a deploy step.
        await m.createIndexes();

        // "Index exists by name" is not "index matches the schema". Report drift.
        const diff = await m.diffIndexes();
        if (diff.toCreate.length > 0) {
          throw new Error(
            `still missing after createIndexes: ${JSON.stringify(diff.toCreate)}`,
          );
        }
        if (diff.toDrop.length > 0) {
          // Report only. Dropping is a human decision.
          logger.warn(
            { model: m.modelName, stale: diff.toDrop },
            "indexes in DB but not in schema",
          );
        }
        logger.info({ model: m.modelName }, "indexes ensured");
      } catch (err) {
        failures.push(m.modelName);
        logger.error(
          { err, model: m.modelName },
          "index sync failed for model",
        );
      }
    }
    return failures.length === 0 ? EXIT.OK : EXIT.FAILED;
  } finally {
    await disconnectDB();
  }
}

// Safe now: nothing imports this file, and MODELS lives in models.ts.
main().then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    logger.fatal({ err }, "index sync crashed");
    process.exitCode = EXIT.FAILED;
  },
);
