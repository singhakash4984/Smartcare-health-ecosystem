import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck, FileText, Pill, AlertTriangle, XCircle, ArrowRight, Activity, Clock,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { fetchDoctors, type Doctor } from '@/lib/supabase';
import {
  fetchMyAppointments, fetchMedicalRecords, fetchPrescriptions, cancelAppointment,
  type PatientAppointment, type MedicalRecord, type Prescription,
} from '@/lib/patientData';

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });
}

interface DashboardData {
  appointments: PatientAppointment[];
  records: MedicalRecord[];
  prescriptions: Prescription[];
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([fetchMyAppointments(), fetchMedicalRecords(), fetchPrescriptions(), fetchDoctors()])
      .then(([appointments, records, prescriptions, doctorList]) => {
        if (!active) return;
        setDoctors(doctorList);
        setData({ appointments, records, prescriptions });
      })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [user]);

  const now = new Date();
  const todayIso = now.toISOString().split('T')[0];

  const { upcoming, past } = useMemo(() => {
    const all = data?.appointments ?? [];
    return {
      upcoming: all.filter((a) => a.status === 'scheduled' && a.appointment_date >= todayIso),
      past: all.filter((a) => a.status !== 'scheduled' || a.appointment_date < todayIso)
        .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date)),
    };
  }, [data, todayIso]);

  const activePrescriptions = useMemo(
    () => (data?.prescriptions ?? []).filter((p) => p.status === 'active'),
    [data],
  );

  async function handleCancel(id: string) {
    setCancelling(id);
    try {
      await cancelAppointment(id);
      setData((prev) =>
        prev
          ? {
              ...prev,
              appointments: prev.appointments.map((a) =>
                a.id === id ? { ...a, status: 'cancelled' } : a,
              ),
            }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel the appointment.');
    } finally {
      setCancelling(null);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24">
        <div className="flex items-center gap-3 rounded-2xl bg-rose-50 p-6 text-rose-800 ring-1 ring-rose-200" role="alert">
          <AlertTriangle className="h-5 w-5 flex-none" aria-hidden="true" />
          <div>
            <p className="font-medium">We hit a problem</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 sm:px-6 lg:px-8" aria-label="Loading dashboard">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-6 md:grid-cols-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />)}
        </div>
        <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const doctorById = new Map(doctors.map((d) => [d.id, d]));

  return (
    <div className="bg-slate-50 pb-24">
      <section className="bg-gradient-to-b from-teal-50 to-slate-50 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-medium text-teal-700">Patient dashboard</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.email.split('@')[0]}
          </h1>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="-mt-4 grid gap-6 md:grid-cols-3">
          {[
            { icon: CalendarCheck, label: 'Upcoming appointments', value: String(upcoming.length), to: '/dashboard' },
            { icon: FileText, label: 'Medical records', value: String(data.records.length), to: '/dashboard/history' },
            { icon: Pill, label: 'Active prescriptions', value: String(activePrescriptions.length), to: '/dashboard/prescriptions' },
          ].map((card) => (
            <Link
              key={card.label}
              to={card.to}
              className="group flex items-center gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100 transition-all hover:-translate-y-0.5 hover:shadow-lg"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600/10 text-teal-600">
                <card.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-2xl font-bold text-slate-900">{card.value}</p>
                <p className="text-sm text-slate-500">{card.label}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-slate-900">Upcoming appointments</h2>
            <Link
              to="/appointments"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
            >
              Book new
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {upcoming.length === 0 ? (
            <div className="mt-6 rounded-2xl bg-slate-50 p-10 text-center ring-1 ring-slate-100">
              <CalendarCheck className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
              <p className="mt-3 font-medium text-slate-900">No upcoming appointments</p>
              <p className="mt-1 text-sm text-slate-500">When you book a visit, it will show up here.</p>
            </div>
          ) : (
            <ul className="mt-6 divide-y divide-slate-100">
              {upcoming.map((appointment) => {
                const doctor = appointment.doctor_id ? doctorById.get(appointment.doctor_id) : null;
                return (
                  <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div className="flex items-start gap-4">
                      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                        <Clock className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-medium text-slate-900">
                          {formatDate(appointment.appointment_date)} at {appointment.appointment_time}
                        </p>
                        <p className="text-sm text-slate-500">
                          {doctor ? `${doctor.name} — ${doctor.specialty}` : 'Doctor to be assigned'}
                        </p>
                        {appointment.reason && <p className="mt-0.5 text-sm text-slate-400">{appointment.reason}</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCancel(appointment.id)}
                      disabled={cancelling === appointment.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-rose-200 hover:text-rose-600 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      {cancelling === appointment.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="mx-auto mt-8 grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-slate-900">Recent history</h2>
            <Link to="/dashboard/history" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-800">
              View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          {data.records.slice(0, 3).map((record) => (
            <div key={record.id} className="mt-4 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-slate-900">{record.title}</p>
                <span className="text-xs text-slate-400">{formatDate(record.record_date)}</span>
              </div>
              <p className="mt-1 text-sm text-slate-500">{record.diagnosis} — {record.doctor_name}</p>
            </div>
          ))}
          {data.records.length === 0 && (
            <p className="mt-6 text-sm text-slate-500">No medical records yet.</p>
          )}
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-slate-900">Current medications</h2>
            <Link to="/dashboard/prescriptions" className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-800">
              View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          {activePrescriptions.slice(0, 3).map((prescription) => (
            <div key={prescription.id} className="mt-4 flex items-center gap-4 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                <Pill className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium text-slate-900">{prescription.medication}</p>
                <p className="text-sm text-slate-500">{prescription.dosage}</p>
              </div>
            </div>
          ))}
          {activePrescriptions.length === 0 && (
            <p className="mt-6 text-sm text-slate-500">No active prescriptions.</p>
          )}
        </div>
      </section>

      <section className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-teal-700 p-8 text-white">
          <Activity className="h-8 w-8 text-teal-200" aria-hidden="true" />
          <div className="flex-1">
            <h2 className="text-lg font-semibold">Know your numbers</h2>
            <p className="text-sm text-teal-100">Track vitals and trends over time. Ask your doctor to enable vitals sharing at your next visit.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
