import { AppointmentModel } from "../modules/appointments/appointment.model.js";
import { AuditLogModel } from "../modules/audit/audit.model.js";
import { RefreshSessionModel } from "../modules/auth/refresh-session.model.js";
import { DoctorProfileModel } from "../modules/doctors/doctor.model.js";
import { DoctorScheduleModel } from "../modules/doctors/schedule.model.js";
import { PatientProfileModel } from "../modules/patients/patient.model.js";
import { UserModel } from "../modules/users/user.model.js";
import { PaymentModel, InvoiceModel } from "../modules/billing/billing.model.js";
import { ConsultationModel } from "../modules/consultation/consultation.model.js";
import { MedicineModel, DispenseModel } from "../modules/pharmacy/pharmacy.model.js";
import { LabOrderModel } from "../modules/lab/lab.model.js";
import { NotificationModel } from "../modules/notification/notification.model.js";
// Every model with an index MUST be listed. A test compares this with mongoose.modelNames().
// Lives in its own file so importing it never starts a script.
export const MODELS = [
    UserModel,
    DoctorProfileModel,
    DoctorScheduleModel,
    AppointmentModel,
    RefreshSessionModel,
    PatientProfileModel,
    AuditLogModel,
    ConsultationModel,
    PaymentModel,
    InvoiceModel,
    MedicineModel,
    DispenseModel,
    LabOrderModel,
    NotificationModel,
];