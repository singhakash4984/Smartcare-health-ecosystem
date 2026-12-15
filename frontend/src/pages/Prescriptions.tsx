import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pill, AlertTriangle, ArrowLeft, CircleCheck, CircleMinus } from 'lucide-react';
import { fetchPrescriptions, type Prescription } from '@/lib/patientData';

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

export default function Prescriptions() {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPrescriptions()
      .then((data) => { if (active) setPrescriptions(data); })
      .catch((err: Error) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const active = prescriptions.filter((p) => p.status === 'active');
  const completed = prescriptions.filter((p) => p.status !== 'active');

  return (
    <div className="bg-slate-50 pb-24">
      <section className="bg-gradient-to-b from-teal-50 to-slate-50 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
          </Link>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Prescribed treatments</h1>
          <p className="mt-2 text-slate-600">Your medications, dosages, and instructions from your care team.</p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 lg:px-8">
        {loading && (
          <div className="space-y-4" aria-label="Loading prescriptions">
            {[...Array(3)].map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />)}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-3 rounded-2xl bg-rose-50 p-6 text-rose-800 ring-1 ring-rose-200" role="alert">
            <AlertTriangle className="h-5 w-5 flex-none" aria-hidden="true" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {!loading && !error && prescriptions.length === 0 && (
          <div className="rounded-2xl bg-white p-12 text-center ring-1 ring-slate-100">
            <Pill className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-medium text-slate-900">No prescriptions on file</p>
            <p className="mt-1 text-sm text-slate-500">Treatments your doctors prescribe will appear here.</p>
          </div>
        )}

        {!loading && !error && active.length > 0 && (
          <>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Active</h2>
            <ul className="mt-4 space-y-4">
              {active.map((prescription) => (
                <li key={prescription.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-teal-100">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-4">
                      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                        <Pill className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="font-semibold text-slate-900">{prescription.medication}</h3>
                        <p className="text-sm text-teal-700">{prescription.dosage}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
                      <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> Active
                    </span>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600">{prescription.instructions}</p>
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>Started {formatDate(prescription.start_date)}</span>
                    {prescription.end_date && <span>Ends {formatDate(prescription.end_date)}</span>}
                    <span>Prescribed by {prescription.prescribed_by}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        {!loading && !error && completed.length > 0 && (
          <>
            <h2 className="mt-10 text-sm font-semibold uppercase tracking-wider text-slate-500">Completed</h2>
            <ul className="mt-4 space-y-3">
              {completed.map((prescription) => (
                <li key={prescription.id} className="rounded-2xl bg-white p-5 opacity-75 ring-1 ring-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Pill className="h-5 w-5 text-slate-400" aria-hidden="true" />
                      <div>
                        <h3 className="font-medium text-slate-900">{prescription.medication}</h3>
                        <p className="text-xs text-slate-500">{prescription.dosage} — {prescription.prescribed_by}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                      <CircleMinus className="h-3.5 w-3.5" aria-hidden="true" /> Completed
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
