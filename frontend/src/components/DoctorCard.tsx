import { Link } from 'react-router-dom';
import { Star, CalendarCheck, GraduationCap } from 'lucide-react';
import type { Doctor } from '@/lib/supabase';

interface DoctorCardProps {
  doctor: Doctor;
}

export default function DoctorCard({ doctor }: DoctorCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <img
          src={doctor.photo_url}
          alt={`Portrait of ${doctor.name}`}
          loading="lazy"
          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-teal-700 shadow-sm">
          {doctor.specialty}
        </span>
        {!doctor.is_accepting_patients && (
          <span className="absolute right-3 top-3 rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
            Not accepting patients
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-semibold text-slate-900">{doctor.name}</h3>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
            {Number(doctor.rating).toFixed(1)}
          </span>
        </div>
        <p className="line-clamp-3 text-sm leading-relaxed text-slate-600">{doctor.bio}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <GraduationCap className="h-4 w-4 text-teal-600" aria-hidden="true" />
            {doctor.experience_years} years exp.
          </span>
          <Link
            to="/appointments"
            state={{ doctorId: doctor.id }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            Book
          </Link>
        </div>
      </div>
    </article>
  );
}
