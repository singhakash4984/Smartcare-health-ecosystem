import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { UserModel } from "../users/user.model.js";
import { DoctorProfileModel, type DoctorProfile } from "./doctor.model.js";
import type { ListDoctorsQuery, UpsertProfileInput } from "./doctor.schema.js";

function toDoctor(userId: string, name: string, p: DoctorProfile) {
    return {
        id: userId,
        name,
        department: p.department,
        specialization: p.specialization,
        experienceYears: p.experienceYears,
        consultationFee: p.consultationFee,
        bio: p.bio || null, // "" and undefined both become null
    };
}

function escapeRegex(text: string) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function upsertDoctorProfile(userId: string, input: UpsertProfileInput) {
    // Policy decision: you can't create a profile for a deactivated doctor.
    const user = await UserModel.findOne({ _id: userId, role: "doctor", isActive: true })
        .select("name")
        .lean();
    if (!user) throw AppError.notFound("Doctor not found");

    // Atomic ONLY with a unique index on { userId: 1 } (see below). With it, MongoDB (4.2+)
    // retries a duplicate-key race once, so parallel first saves yield one document.
    const res = await DoctorProfileModel.findOneAndUpdate(
        { userId },
        { $set: input }, // explicit: omitted `bio` means "unchanged"; clear it by sending ""
        {
            upsert: true,
            returnDocument: "after",
            runValidators: true,
            setDefaultsOnInsert: true,
            includeResultMetadata: true, // exposes whether this inserted or updated
        },
    );
    if (!res.value) throw AppError.internal("Profile upsert returned no document");

    return {
        doctor: toDoctor(userId, user.name, res.value),
        created: res.lastErrorObject?.updatedExisting === false,
    };
}

export async function getDoctor(userId: string) {
    const user = await UserModel.findOne({ _id: userId, role: "doctor", isActive: true })
        .select("name")
        .lean();
    if (!user) throw AppError.notFound("Doctor not found");

    const profile = await DoctorProfileModel.findOne({ userId }).lean();
    if (!profile) throw AppError.notFound("Doctor not found");

    return toDoctor(userId, user.name, profile);
}

type Row = DoctorProfile & { userId: Types.ObjectId; user: { name: string } };

export async function listDoctors({ department, q, page, limit }: ListDoctorsQuery) {
    const [result] = await DoctorProfileModel.aggregate<{
        items: Row[];
        total: { n: number }[];
    }>([
        ...(department ? [{ $match: { department } }] : []),
        // Sort BEFORE the join so { department, experienceYears, _id } can serve it.
        // $lookup and $unwind preserve order. `_id` is the tiebreaker for stable paging.
        { $sort: { experienceYears: -1, _id: 1 } },
        {
            $lookup: {
                from: UserModel.collection.name,
                localField: "userId",
                foreignField: "_id",
                as: "user",
                pipeline: [
                    {
                        $match: {
                            role: "doctor",
                            isActive: true,
                            ...(q && { name: { $regex: escapeRegex(q), $options: "i" } }),
                        },
                    },
                    { $project: { name: 1 } },
                ],
            },
        },
        { $unwind: "$user" }, // drops profiles whose user is inactive, not a doctor, or filtered out
        {
            $facet: {
                items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
                total: [{ $count: "n" }],
            },
        },
    ]);

    const total = result?.total[0]?.n ?? 0;
    return {
        items: (result?.items ?? []).map((r) => toDoctor(r.userId.toString(), r.user.name, r)),
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
    };
}