import { supabase, fetchDoctors, type Doctor } from '@/lib/supabase';

export interface ScheduleAppointment {
  id: string;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  status: string;
  patient_name: string;
  doctor_id: string | null;
}

export interface GuestRequest {
  id: string;
  patient_name: string;
  email: string;
  phone: string;
  preferred_date: string;
  preferred_time: string;
  reason: string;
  status: string;
}

export interface ClinicalNote {
  id: string;
  appointment_id: string;
  note: string;
  created_at: string;
}

// A signed-in user is a doctor when their account email matches a doctor's staff email.
export async function getLinkedDoctor(): Promise<Doctor | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  const email = sessionData.session?.user?.email;
  if (!email) return null;

  const doctors = await fetchDoctors();
  return doctors.find((d) => d.staff_email?.toLowerCase() === email.toLowerCase()) ?? null;
}

export async function fetchDoctorSchedule(doctorId: string): Promise<ScheduleAppointment[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('id, appointment_date, appointment_time, reason, status, patient_name, doctor_id')
    .eq('doctor_id', doctorId)
    .order('appointment_date', { ascending: true });
  if (error) throw new Error('Unable to load your schedule.');
  return data ?? [];
}

export async function updateAppointmentStatus(id: string, status: string): Promise<void> {
  const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
  if (error) throw new Error('Could not update the appointment.');
}

export async function fetchGuestRequests(doctorId: string): Promise<GuestRequest[]> {
  const { data, error } = await supabase
    .from('appointment_requests')
    .select('id, patient_name, email, phone, preferred_date, preferred_time, reason, status')
    .eq('doctor_id', doctorId)
    .order('preferred_date', { ascending: true });
  if (error) throw new Error('Unable to load appointment requests.');
  return data ?? [];
}

export async function acceptGuestRequest(request: GuestRequest, doctorId: string): Promise<void> {
  const { error: insertError } = await supabase.from('appointments').insert({
    doctor_id: doctorId,
    patient_name: request.patient_name,
    appointment_date: request.preferred_date,
    appointment_time: request.preferred_time,
    reason: request.reason,
    status: 'scheduled',
  });
  if (insertError) throw new Error('Could not accept the request.');

  const { error: updateError } = await supabase
    .from('appointment_requests')
    .update({ status: 'accepted' })
    .eq('id', request.id);
  if (updateError) throw new Error('Accepted the visit but could not archive the request.');
}

export async function fetchNotesForAppointment(appointmentId: string): Promise<ClinicalNote[]> {
  const { data, error } = await supabase
    .from('clinical_notes')
    .select('id, appointment_id, note, created_at')
    .eq('appointment_id', appointmentId)
    .order('created_at', { ascending: false });
  if (error) throw new Error('Unable to load clinical notes.');
  return data ?? [];
}

export async function addClinicalNote(
  appointmentId: string,
  doctorId: string,
  patientUserId: string,
  note: string,
): Promise<void> {
  const { error } = await supabase.from('clinical_notes').insert({
    appointment_id: appointmentId,
    doctor_id: doctorId,
    patient_user_id: patientUserId,
    note,
  });
  if (error) throw new Error('Could not save the note.');
}

// Clinical notes belong to a patient account; resolve the owner when a doctor writes one.
export async function getAppointmentPatientUserId(appointmentId: string): Promise<string> {
  const { data, error } = await supabase
    .from('appointments')
    .select('user_id')
    .eq('id', appointmentId)
    .maybeSingle();
  if (error || !data) throw new Error('Could not find the appointment.');
  return data.user_id;
}
