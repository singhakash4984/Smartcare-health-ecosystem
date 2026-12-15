import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import { fetchDoctors, type Doctor } from '@/lib/supabase';
import DoctorCard from '@/components/DoctorCard';
import SectionHeading from '@/components/SectionHeading';

export default function Doctors() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [specialty, setSpecialty] = useState('All');

  useEffect(() => {
    let active = true;
    fetchDoctors()
      .then((data) => { if (active) setDoctors(data); })
      .catch((err: Error) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const specialties = useMemo(
    () => ['All', ...Array.from(new Set(doctors.map((d) => d.specialty))).sort()],
    [doctors],
  );

  // Filtering is O(n) over a small, finite list of doctors; no virtualization needed.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return doctors.filter((doctor) => {
      const matchesSpecialty = specialty === 'All' || doctor.specialty === specialty;
      const matchesQuery =
        !q ||
        doctor.name.toLowerCase().includes(q) ||
        doctor.specialty.toLowerCase().includes(q) ||
        doctor.bio.toLowerCase().includes(q);
      return matchesSpecialty && matchesQuery;
    });
  }, [doctors, query, specialty]);

  return (
    <>
      <section className="bg-gradient-to-b from-teal-50 to-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full bg-teal-100/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-700">
            Our doctors
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Meet your care team
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            Board-certified specialists who share one record — and one goal. Find your doctor and book in minutes.
          </p>
        </div>
      </section>

      <section className="bg-white pb-20 pt-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name or keyword..."
                aria-label="Search doctors by name or keyword"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0" role="group" aria-label="Filter by specialty">
              {specialties.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSpecialty(item)}
                  aria-pressed={specialty === item}
                  className={`flex-none rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    specialty === item
                      ? 'bg-teal-600 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-teal-700'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite" aria-label="Loading doctors">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
                  <div className="aspect-[4/3] animate-pulse bg-slate-200" />
                  <div className="space-y-3 p-5">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
                    <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-slate-200" />
                    <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-200" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="mt-10 flex items-center gap-3 rounded-2xl bg-rose-50 p-6 text-rose-800 ring-1 ring-rose-200" role="alert">
              <AlertTriangle className="h-5 w-5 flex-none" aria-hidden="true" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <div className="mt-10 rounded-2xl bg-slate-50 p-12 text-center ring-1 ring-slate-100">
              <p className="font-medium text-slate-900">No doctors match your search</p>
              <p className="mt-2 text-sm text-slate-500">Try a different keyword or clear the specialty filter.</p>
              <button
                type="button"
                onClick={() => { setQuery(''); setSpecialty('All'); }}
                className="mt-4 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Clear filters
              </button>
            </div>
          )}

          {!loading && !error && filtered.length > 0 && (
            <>
              <p className="mt-8 text-sm text-slate-500" aria-live="polite">
                Showing {filtered.length} of {doctors.length} doctors
              </p>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((doctor) => (
                  <DoctorCard key={doctor.id} doctor={doctor} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
