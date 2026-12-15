import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, AlertTriangle, User, Mail, Phone, CalendarDays, Clock, Stethoscope, MessageSquare } from 'lucide-react';
import { fetchDoctors, createAppointmentRequest, type Doctor, type AppointmentRequestInput } from '@/lib/supabase';

const timeSlots = [
  '09:00 AM', '09:45 AM', '10:30 AM', '11:15 AM',
  '01:00 PM', '01:45 PM', '02:30 PM', '03:15 PM', '04:00 PM',
];

interface FormState {
  doctorId: string;
  patientName: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  reason: string;
}

const initialForm: FormState = {
  doctorId: '', patientName: '', email: '', phone: '', date: '', time: '', reason: '',
};

type FormErrors = Partial<Record<keyof FormState, string>>;

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  if (!form.doctorId) errors.doctorId = 'Please choose a doctor.';
  if (form.patientName.trim().length < 2) errors.patientName = 'Please enter your full name.';
  if (!/^[^s@]+@[^s@]+.[^s@]+$/.test(form.email.trim())) errors.email = 'Please enter a valid email address.';
  if (!/^\+?[\d\s-]{7,}$/.test(form.phone.trim())) errors.phone = 'Please enter a valid phone number.';
  if (!form.date) errors.date = 'Please choose a date.';
  else if (new Date(form.date + 'T00:00:00') < new Date(new Date().toDateString())) {
    errors.date = 'Please choose today or a future date.';
  }
  if (!form.time) errors.time = 'Please choose a time.';
  if (form.reason.trim().length < 10) errors.reason = 'Please describe the reason (at least 10 characters).';
  return errors;
}

const inputClass = (hasError: boolean) =>
  `w-full rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
      : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
  }`;

export default function Appointments() {
  const location = useLocation();
  const preselected = (location.state as { doctorId?: string } | null)?.doctorId ?? '';

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({ ...initialForm, doctorId: preselected });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ name: string; date: string; time: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetchDoctors()
      .then((data) => { if (active) setDoctors(data); })
      .catch((err: Error) => { if (active) setDoctorsError(err.message); });
    return () => { active = false; };
  }, []);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === form.doctorId) ?? null,
    [doctors, form.doctorId],
  );

  const set = (field: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const today = new Date().toISOString().split('T')[0];

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const payload: AppointmentRequestInput = {
      doctor_id: form.doctorId,
      patient_name: form.patientName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      preferred_date: form.date,
      preferred_time: form.time,
      reason: form.reason.trim(),
    };
    try {
      await createAppointmentRequest(payload);
      const doctor = doctors.find((d) => d.id === form.doctorId);
      setSuccess({ name: doctor?.name ?? 'your doctor', date: form.date, time: form.time });
      setForm({ ...initialForm });
      setErrors({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <section className="bg-gradient-to-b from-teal-50 to-white py-20 sm:py-28">
        <div className="mx-auto max-w-lg px-4 text-center sm:px-6">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-100">
            <CheckCircle2 className="h-9 w-9 text-teal-600" aria-hidden="true" />
          </span>
          <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900">Request received</h1>
          <p className="mt-4 leading-relaxed text-slate-600">
            Thank you. We&rsquo;ve sent your request for <strong>{success.name}</strong> on{' '}
            <strong>{success.date}</strong> at <strong>{success.time}</strong>. Our scheduling team will confirm by
            email within one business day.
          </p>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
          >
            Book another appointment
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="bg-gradient-to-b from-teal-50 to-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full bg-teal-100/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-700">
            Appointments
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Book your visit
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            Choose your doctor, pick a time, and we&rsquo;ll confirm by email within one business day.
          </p>
        </div>
      </section>

      <section className="bg-white pb-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          {doctorsError && (
            <div className="mb-8 flex items-center gap-3 rounded-2xl bg-rose-50 p-6 text-rose-800 ring-1 ring-rose-200" role="alert">
              <AlertTriangle className="h-5 w-5 flex-none" aria-hidden="true" />
              <p className="text-sm">{doctorsError}</p>
            </div>
          )}

          {submitError && (
            <div className="mb-8 flex items-center gap-3 rounded-2xl bg-rose-50 p-6 text-rose-800 ring-1 ring-rose-200" role="alert">
              <AlertTriangle className="h-5 w-5 flex-none" aria-hidden="true" />
              <p className="text-sm">{submitError}</p>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-slate-100 sm:p-10"
          >
            <fieldset disabled={submitting || !!doctorsError} className="disabled:opacity-60">
              <legend className="text-lg font-semibold text-slate-900">Patient details</legend>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="patientName" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <User className="h-4 w-4 text-teal-600" aria-hidden="true" /> Full name
                  </label>
                  <input
                    id="patientName"
                    type="text"
                    value={form.patientName}
                    onChange={(e) => set('patientName')(e.target.value)}
                    placeholder="Jane Doe"
                    autoComplete="name"
                    className={inputClass(!!errors.patientName)}
                  />
                  {errors.patientName && <p className="mt-1.5 text-xs text-rose-600">{errors.patientName}</p>}
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Mail className="h-4 w-4 text-teal-600" aria-hidden="true" /> Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => set('email')(e.target.value)}
                    placeholder="jane@example.com"
                    autoComplete="email"
                    className={inputClass(!!errors.email)}
                  />
                  {errors.email && <p className="mt-1.5 text-xs text-rose-600">{errors.email}</p>}
                </div>
                <div>
                  <label htmlFor="phone" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Phone className="h-4 w-4 text-teal-600" aria-hidden="true" /> Phone
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => set('phone')(e.target.value)}
                    placeholder="(555) 123-4567"
                    autoComplete="tel"
                    className={inputClass(!!errors.phone)}
                  />
                  {errors.phone && <p className="mt-1.5 text-xs text-rose-600">{errors.phone}</p>}
                </div>
                <div>
                  <label htmlFor="doctorId" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Stethoscope className="h-4 w-4 text-teal-600" aria-hidden="true" /> Doctor
                  </label>
                  <select
                    id="doctorId"
                    value={form.doctorId}
                    onChange={(e) => set('doctorId')(e.target.value)}
                    className={inputClass(!!errors.doctorId)}
                  >
                    <option value="">Choose a doctor...</option>
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id} disabled={!doctor.is_accepting_patients}>
                        {doctor.name} — {doctor.specialty}
                        {!doctor.is_accepting_patients ? ' (full)' : ''}
                      </option>
                    ))}
                  </select>
                  {errors.doctorId && <p className="mt-1.5 text-xs text-rose-600">{errors.doctorId}</p>}
                </div>
                <div>
                  <label htmlFor="date" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <CalendarDays className="h-4 w-4 text-teal-600" aria-hidden="true" /> Preferred date
                  </label>
                  <input
                    id="date"
                    type="date"
                    min={today}
                    value={form.date}
                    onChange={(e) => set('date')(e.target.value)}
                    className={inputClass(!!errors.date)}
                  />
                  {errors.date && <p className="mt-1.5 text-xs text-rose-600">{errors.date}</p>}
                </div>
                <div>
                  <label htmlFor="time" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Clock className="h-4 w-4 text-teal-600" aria-hidden="true" /> Preferred time
                  </label>
                  <select
                    id="time"
                    value={form.time}
                    onChange={(e) => set('time')(e.target.value)}
                    className={inputClass(!!errors.time)}
                  >
                    <option value="">Choose a time...</option>
                    {timeSlots.map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                  {errors.time && <p className="mt-1.5 text-xs text-rose-600">{errors.time}</p>}
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="reason" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <MessageSquare className="h-4 w-4 text-teal-600" aria-hidden="true" /> Reason for visit
                </label>
                <textarea
                  id="reason"
                  rows={4}
                  value={form.reason}
                  onChange={(e) => set('reason')(e.target.value)}
                  placeholder="Briefly describe your symptoms or the reason for your visit..."
                  className={`${inputClass(!!errors.reason)} resize-none`}
                />
                {errors.reason && <p className="mt-1.5 text-xs text-rose-600">{errors.reason}</p>}
              </div>

              {selectedDoctor && (
                <p className="mt-6 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-800">
                  <strong>{selectedDoctor.name}</strong> typically sees patients on {selectedDoctor.available_days}.
                  Requests outside those days may be rescheduled.
                </p>
              )}

              <div className="mt-8 flex flex-col items-start gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-slate-500">
                  By submitting, you agree to our privacy practices. Your details are used only to schedule your
                  visit.
                </p>
                <button
                  type="submit"
                  disabled={submitting || !!doctorsError}
                  className="inline-flex flex-none items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Sending request...' : 'Request appointment'}
                </button>
              </div>
            </fieldset>
          </form>
        </div>
      </section>
    </>
  );
}
