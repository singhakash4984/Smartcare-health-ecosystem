import { AppError } from "../../utils/app-error.js";
import { UserModel } from "../users/user.model.js";
import { DoctorProfileModel, type DoctorProfile } from "./doctor.model.js";
import type { ListDoctorsQuery, upsertProfileInput } from "./doctor.schema.js";

function toDoctor(userId: string, name: string, p: DoctorProfile) {
    return {
        id: userId,
        name,
        department: p.department,
        specialization: p.specialization,
        experienceYears: p.experienceYears,
        consultationFee: p.consultationFee,
        bio: p.bio ?? null,
    };
}

function escapeRegex(text: string) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function upsertDoctorProfile(userId: string, input: upsertProfileInput) {
    const user = await UserModel.findById(userId);
    if (!user || user.role !=="doctor") throw new AppError(404, "Doctor not found");

    const profile = await DoctorProfileModel.findOneAndUpdate({ userId }, input, {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
    });

    return toDoctor(userId, user.name, profile);
}

export async function getDoctor(userId: string) {
    const user = await UserModel.findOne({ _id: userId, role: "doctor", isActive: true });
    const profile = user && (await DoctorProfileModel.findOne({ userId }));
    if (!user || !profile) throw new AppError(404, "Doctor not found");

    return toDoctor(userId, user.name, profile);
}

export async function listDoctors({ department, q, page, limit }: ListDoctorsQuery) {
    const doctors = await UserModel.find({
        role: "doctor",
        isActive: true,
        ...(q && { name: { $regex: escapeRegex(q), $options: "i"} }),
    }).select("name");

    const names = new Map(doctors.map((d) => [d.id as string, d.name]));
    const filter = {
        userId: { $in: doctors.map((d) => d._id) },
        ...(department && { department }),
    };

    const [profiles, total] = await Promise.all([
        DoctorProfileModel.find(filter)
        .sort({ experienceYears: -1 })
        .skip((page - 1 ) * limit)
        .limit(limit),
        DoctorProfileModel.countDocuments(filter),
    ]);

    return {
        items: profiles.map((p) => {
            const id = p.userId.toString();
            return toDoctor(id, names.get(id) ?? "", p);
        }),
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
    };
}