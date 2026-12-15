import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase configuration is missing');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  bio: string;
  photo_url: string;
  experience_years: number;
  rating: number;
  languages: string;
  available_days: string;
  is_accepting_patients: boolean;
  staff_email?: string | null;
}

export interface AppointmentRequestInput {
  doctor_id: string | null;
  patient_name: string;
  email: string;
  phone: string;
  preferred_date: string;
  preferred_time: string;
  reason: string;
}

export async function fetchDoctors(): Promise<Doctor[]> {
  const { data, error } = await supabase
    .from('doctors')
    .select('*')
    .order('name', { ascending: true });

  if (error) throw new Error('Unable to load doctors. Please try again.');
  return data ?? [];
}

export async function fetchDoctorById(id: string): Promise<Doctor | null> {
  const { data, error } = await supabase
    .from('doctors')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error('Unable to load doctor details.');
  return data;
}

export async function createAppointmentRequest(input: AppointmentRequestInput): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session) {
    const { error } = await supabase.from('appointments').insert({
      doctor_id: input.doctor_id,
      appointment_date: input.preferred_date,
      appointment_time: input.preferred_time,
      reason: input.reason,
      status: 'scheduled',
    });
    if (error) throw new Error('Booking failed. Please try again or call our front desk.');
    return;
  }

  const { error } = await supabase.from('appointment_requests').insert(input);
  if (error) throw new Error('Booking failed. Please try again or call our front desk.');
}
