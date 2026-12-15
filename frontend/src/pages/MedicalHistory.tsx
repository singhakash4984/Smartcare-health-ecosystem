import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, AlertTriangle, ArrowLeft, Search } from 'lucide-react';
import { fetchMedicalRecords, type MedicalRecord } from '@/lib/patientData';

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  });
}

export default function MedicalHistory() {
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    fetchMedicalRecords()
      .then((data) => { if (active) setRecords(data); })
      .catch((err: Error) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = records.filter((record) => {
    const q = query.trim().toLowerCase();
    return !q ||
      record.title.toLowerCase().includes(q) ||
      record.diagnosis.toLowerCase().includes(q) ||
      record.doctor_name.toLowerCase().includes(q);
  });

  return (
    <div className="bg-slate-50 pb-24">
      <section className="bg-gradient-to-b from-teal-50 to-slate-50 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
          </Link>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Medical history</h1>
          <p className="mt-2 text-slate-600">Every visit, diagnosis, and clinical note — in one place.</p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by visit, diagnosis, or doctor..."
            aria-label="Search medical history"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
        </div>

        {loading && (
          <div className="mt-8 space-y-4" aria-label="Loading records">
            {[...Array(3)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />)}
          </div>
        )}

        {error && (
          <div className="mt-8 flex items-center gap-3 rounded-2xl bg-rose-50 p-6 text-rose-800 ring-1 ring-rose-200" role="alert">
            <AlertTriangle className="h-5 w-5 flex-none" aria-hidden="true" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="mt-8 rounded-2xl bg-white p-12 text-center ring-1 ring-slate-100">
            <FileText className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-medium text-slate-900">
              {records.length === 0 ? 'No medical records yet' : 'No records match your search'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {records.length === 0 ? 'Records from your visits will appear here.' : 'Try a different keyword.'}
            </p>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <ol className="mt-8 space-y-4">
            {filtered.map((record) => (
              <li key={record.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100 transition-shadow hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-semibold text-slate-900">{record.title}</h2>
                      <p className="text-sm text-slate-500">{formatDate(record.record_date)} — {record.doctor_name}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Diagnosis</p>
                  <p className="mt-1 text-sm text-slate-700">{record.diagnosis}</p>
                  {record.notes && (
                    <>
                      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Clinical notes</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">{record.notes}</p>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
