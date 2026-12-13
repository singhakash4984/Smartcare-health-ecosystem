import type { Request, RequestHandler } from "express";
import {
    appointmentParamsSchema,
    bookAppointmentSchema,
    bookForPatientSchema,
    listAppointmentsQuerySchema,
    listMyAppointmentsQuerySchema,
    rescheduleAppointmentSchema,
} from "./appointment.schema.js";
import * as service from "./appointment.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("appointment handler ran before authenticate(); fix route order");
    return actor;
}

export const book: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const input = bookAppointmentSchema.parse(req.body);

    // The patient is ALWAYS the logged-in user, never a body field.
    const appointment = await service.bookAppointment(actor.id, input);

    req.log.info(
        { userId: actor.id, appointmentId: appointment.id, doctorId: appointment.doctorId },
        "appointment booked", // ids only: `reason` can hold health details and stays out of logs
    );
    res.status(201).json({ success: true, data: appointment });
};

export const bookForPatient: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const input = bookForPatientSchema.parse(req.body);

    const appointment = await service.bookForPatient(actor, input);

    req.log.info(
        {
            userId: actor.id,
            role: actor.role,
            patientId: appointment.patientId,
            appointmentId: appointment.id,
        },
        "appointment booked by staff", // ids only: `reason` can hold health details
    );
    res.status(201).json({ success: true, data: appointment });
};

export const listMine: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = listMyAppointmentsQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listMyAppointments(actor, query) });
};

export const listAll: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = listAppointmentsQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listAppointments(actor, query) });
};

export const cancel: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = appointmentParamsSchema.parse(req.params);

    const appointment = await service.cancelAppointment(actor, id);

    req.log.info({ userId: actor.id, role: actor.role, appointmentId: id }, "appointment cancelled");
    res.json({ success: true, data: appointment });
};

export const reschedule: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = appointmentParamsSchema.parse(req.params);
    const input = rescheduleAppointmentSchema.parse(req.body);

    const appointment = await service.rescheduleAppointment(actor, id, input);

    req.log.info(
        { userId: actor.id, appointmentId: id, newAppointmentId: appointment.id },
        "appointment rescheduled",
    );
    res.status(201).json({ success: true, data: appointment }); // 201: a new appointment was created
};