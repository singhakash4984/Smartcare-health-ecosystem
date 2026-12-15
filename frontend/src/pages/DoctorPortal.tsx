import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Stethoscope, CalendarDays, Inbox, FileText, AlertTriangle, CheckCircle2, XCircle,
  Clock, ArrowLeft, StickyNote, Mail, Phone, Plus, X, Activity, CheckCheck, Ban,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import {
  getLinkedDoctor, fetchDoctorSchedule, updateAppointmentStatus, fetchGuestRequests,
  acceptGuestRequest, fetchNotesForAppointment, addClinicalNote, getAppointmentPatientUserId,
  type ScheduleAppointment, type GuestRequest, type ClinicalNote,
} from '@/lib/doctorData';
import type { Doctor } from '@/lib/supabase';

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });
}

const statusStyles: Record<string, string> = {
  scheduled: 'bg-sky-50 text-sky-700 ring-sky-200',
  completed: 'bg-teal-50 text-teal-700 ring-teal-200',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  accepted: 'bg-teal-50 text-teal-700 ring-teal-200',
};

function StatusBadge({ status }: { status: string }) {
  const style = statusStyles[status] ?? 'bg-slate-50 text-slate-600 ring-slate-200';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${style}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

export default function DoctorPortal() {
  const { user } = useAuth();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [checking, setChecking] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [schedule, setSchedule] = useState<ScheduleAppointment[]>([]);
  const [requests, setRequests] = useState<GuestRequest[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [noteAppointmentId, setNoteAppointmentId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [notes, setNotes] = useState<Record<string, ClinicalNote[]>>({});
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    getLinkedDoctor()
      .then((linked) => { if (active) setDoctor(linked); })
      .catch((err: Error) => { if (active) setLoadError(err.message); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!doctor) return;
    let active = true;
    Promise.all([fetchDoctorSchedule(doctor.id), fetchGuestRequests(doctor.id)])
      .then(([scheduleData, requestData]) => {
        if (!active) return;
        setSchedule(scheduleData);
        setRequests(requestData);
      })
      .catch((err: Error) => { if (active) setLoadError(err.message); });
    return () => { active = false; };
  }, [doctor]);

  const todayIso = new Date().toISOString().split('T')[0];

  const { todays, upcoming, past } = useMemo(() => {
    const scheduled = schedule.filter((a) => a.status !== 'cancelled');
    return {
      todays: scheduled.filter((a) => a.appointment_date === todayIso),
      upcoming: scheduled.filter((a) => a.appointment_date > todayIso),
      past: schedule
        .filter((a) => a.appointment_date < todayIso || a.status === 'cancelled')
        .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date)),
    };
  }, [schedule, todayIso]);

  const pendingRequests = useMemo(() => requests.filter((r) => r.status === 'pending'), [requests]);

  async function handleStatus(id: string, status: string) {
    setBusyId(id);
    setActionError(null);
    try {
      await updateAppointmentStatus(id, status);
      setSchedule((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAccept(request: GuestRequest) {
    if (!doctor) return;
    setBusyId(request.id);
    setActionError(null);
    try {
      await acceptGuestRequest(request, doctor.id);
      setRequests((prev) =>
        prev.map((r) => (r.id === request.id ? { ...r, status: 'accepted' } : r)),
      );
      const scheduleData = await fetchDoctorSchedule(doctor.id);
      setSchedule(scheduleData);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusyId(null);
    }
  }

  function openNotes(appointment: ScheduleAppointment) {
    setNoteAppointmentId(appointment.id);
    setNoteDraft('');
    if (!notes[appointment.id]) {
      fetchNotesForAppointment(appointment.id)
        .then((existing) => setNotes((prev) => ({ ...prev, [appointment.id]: existing })))
        .catch((err: Error) => setActionError(err.message));
    }
  }

  async function handleSaveNote() {
    if (!doctor || !noteAppointmentId || noteDraft.trim().length < 5) return;
    setSavingNote(true);
    setActionError(null);
    try {
      const patientUserId = await getAppointmentPatientUserId(noteAppointmentId);
      await addClinicalNote(noteAppointmentId, doctor.id, patientUserId, noteDraft.trim());
      const saved = await fetchNotesForAppointment(noteAppointmentId);
      setNotes((prev) => ({ ...prev, [noteAppointmentId]: saved }));
      setNoteDraft('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save the note.');
    } finally {
      setSavingNote(false);
    }
  }

  if (checking) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (!doctor) {
    return (
      <section className="mx-auto max-w-lg px-4 py-24 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
          <Stethoscope className="h-7 w-7 text-slate-400" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">Staff access only</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          This portal is for SmartCare medical staff. Sign in with your staff email (for example,
          a.desai@smartcare.health) to view your schedule.
        </p>
        <Link
          to="/signin"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Go to sign in
        </Link>
      </section>
    );
  }

  const openAppointment = schedule.find((a) => a.id === noteAppointmentId) ?? null;

  const renderRow = (appointment: ScheduleAppointment, showActions: boolean) => (
    <li key={appointment.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-teal-50 text-teal-600">
          <Clock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-medium text-slate-900">
            {appointment.patient_name || 'Patient'} — {formatDate(appointment.appointment_date)} at {appointment.appointment_time}
          </p>
          {appointment.reason && <p className="mt-0.5 text-sm text-slate-500">{appointment.reason}</p>}
          <div className="mt-2 flex items-center gap-2">
            <StatusBadge status={appointment.status} />
            {notes[appointment.id]?.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                {notes[appointment.id].length} note{notes[appointment.id].length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      </div>
      {showActions && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNotes(appointment)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-teal-200 hover:text-teal-700"
          >
            <StickyNote className="h-4 w-4" aria-hidden="true" />
            Notes
          </button>
          <button
            type="button"
            onClick={() => handleStatus(appointment.id, 'completed')}
            disabled={busyId === appointment.id}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Complete
          </button>
          <button
            type="button"
            onClick={() => handleStatus(appointment.id, 'cancelled')}
            disabled={busyId === appointment.id}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-rose-200 hover:text-rose-600 disabled:opacity-50"
          >
            <Ban className="h-4 w-4" aria-hidden="true" />
            Cancel
          </button>
        </div>
      )}
    </li>
  );

  return (
    <div className="bg-slate-50 pb-24">
      <section className="bg-gradient-to-b from-teal-50 to-slate-50 py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-medium text-teal-700">Doctor portal</p>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">{doctor.name}</h1>
            <span className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-teal-700 ring-1 ring-teal-100">
              {doctor.specialty}
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {actionError && (
          <div className="flex items-center gap-3 rounded-2xl bg-rose-50 p-5 text-rose-800 ring-1 ring-rose-200" role="alert">
            <AlertTriangle className="h-5 w-5 flex-none" aria-hidden="true" />
            <p className="text-sm">{actionError}</p>
          </div>
        )}

        <div className="mt-6 grid gap-6 sm:grid-cols-3">
          {[
            { icon: CalendarDays, label: 'Today’s visits', value: String(todays.length) },
            { icon: Activity, label: 'Upcoming', value: String(upcoming.length) },
            { icon: Inbox, label: 'New requests', value: String(pendingRequests.length) },
          ].map((card) => (
            <div key={card.label} className="flex items-center gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600/10 text-teal-600">
                <card.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-2xl font-bold text-slate-900">{card.value}</p>
                <p className="text-sm text-slate-500">{card.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8">
          <h2 className="text-xl font-semibold text-slate-900">Today&rsquo;s schedule</h2>
          {todays.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-slate-50 p-10 text-center ring-1 ring-slate-100">
              <CalendarDays className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
              <p className="mt-3 font-medium text-slate-900">No visits scheduled today</p>
              <p className="mt-1 text-sm text-slate-500">Enjoy the calm — upcoming visits appear below.</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">{todays.map((a) => renderRow(a, true))}</ul>
          )}
        </div>

        {pendingRequests.length > 0 && (
          <div className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8">
            <h2 className="text-xl font-semibold text-slate-900">New booking requests</h2>
            <ul className="mt-4 space-y-4">
              {pendingRequests.map((request) => (
                <li key={request.id} className="rounded-2xl bg-amber-50/60 p-5 ring-1 ring-amber-100">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-slate-900">
                        {request.patient_name} — {formatDate(request.preferred_date)} at {request.preferred_time}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">{request.reason}</p>
                      <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" aria-hidden="true" />{request.email}</span>
                        <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{request.phone}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAccept(request)}
                      disabled={busyId === request.id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {busyId === request.id ? 'Accepting...' : 'Accept'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8">
            <h2 className="text-xl font-semibold text-slate-900">Upcoming</h2>
            {upcoming.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No upcoming visits.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">{upcoming.map((a) => renderRow(a, true))}</ul>
            )}
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 sm:p-8">
            <h2 className="text-xl font-semibold text-slate-900">Past &amp; cancelled</h2>
            {past.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">Nothing here yet.</p>
            ) : (
              <ul className="mt-4 max-h-96 divide-y divide-slate-100 overflow-y-auto">{past.map((a) => renderRow(a, false))}</ul>
            )}
          </div>
        </div>
      </section>

      {openAppointment && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Clinical notes">
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Clinical notes</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {openAppointment.patient_name || 'Patient'} — {formatDate(openAppointment.appointment_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteAppointmentId(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close notes"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 max-h-56 space-y-3 overflow-y-auto">
              {(notes[openAppointment.id] ?? []).map((clinicalNote) => (
                <div key={clinicalNote.id} className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-100">
                  <p className="text-xs text-slate-400">
                    {new Date(clinicalNote.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{clinicalNote.note}</p>
                </div>
              ))}
              {(notes[openAppointment.id] ?? []).length === 0 && (
                <p className="text-sm text-slate-500">No notes yet for this visit.</p>
              )}
            </div>

            <div className="mt-5">
              <label htmlFor="note-draft" className="mb-1.5 block text-sm font-medium text-slate-700">Add a note</label>
              <textarea
                id="note-draft"
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Observations, findings, and follow-up plan..."
                className="w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <div className="mt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setNoteAppointmentId(null)}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={savingNote || noteDraft.trim().length < 5}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {savingNote ? 'Saving...' : 'Save note'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
