import { supabase } from '@/lib/supabase';

export interface PatientAppointment {
  id: string;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  status: string;
  doctor_id: string | null;
}

export interface MedicalRecord {
  id: string;
  record_date: string;
  title: string;
  doctor_name: string;
  diagnosis: string;
  notes: string;
}

export interface Prescription {
  id: string;
  medication: string;
  dosage: string;
  instructions: string;
  start_date: string;
  end_date: string | null;
  status: string;
  prescribed_by: string;
}

export async function fetchMyAppointments(): Promise<PatientAppointment[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('id, appointment_date, appointment_time, reason, status, doctor_id')
    .order('appointment_date', { ascending: true });
  if (error) throw new Error('Unable to load your appointments.');
  return data ?? [];
}

export async function cancelAppointment(id: string): Promise<void> {
  const { error } = await supabase
    .from('appointments')
    .update({ status: 'cancelled' })
    .eq('id', id);
  if (error) throw new Error('Could not cancel the appointment. Please try again.');
}

export async function fetchMedicalRecords(): Promise<MedicalRecord[]> {
  const { data, error } = await supabase
    .from('medical_records')
    .select('*')
    .order('record_date', { ascending: false });
  if (error) throw new Error('Unable to load your medical history.');
  return data ?? [];
}

export async function fetchPrescriptions(): Promise<Prescription[]> {
  const { data, error } = await supabase
    .from('prescriptions')
    .select('*')
    .order('start_date', { ascending: false });
  if (error) throw new Error('Unable to load your prescriptions.');
  return data ?? [];
}
