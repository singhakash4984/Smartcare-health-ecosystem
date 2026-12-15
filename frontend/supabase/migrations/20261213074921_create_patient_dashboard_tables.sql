-- # Patient dashboard: accounts data (appointments, medical records, prescriptions)
--
-- 1. New Tables (all owner-scoped; user_id defaults to the signed-in user)
-- appointments: scheduled visits. doctor_id links to doctors; status: scheduled/completed/cancelled.
-- medical_records: past diagnoses and consultation notes.
-- prescriptions: medication, dosage, instructions, start/end dates, active/completed status.
--
-- 2. Security
-- RLS enabled on all three tables; policies scoped TO authenticated with auth.uid() ownership checks.
-- Grants: appointments SELECT/INSERT/UPDATE (patients can cancel their bookings);
-- medical_records and prescriptions SELECT only.
-- Trigger on new auth users seeds a small demo dataset so a new account has something to see.
-- Seed function is SECURITY DEFINER, locked to public schema search_path, EXECUTE revoked from PUBLIC/anon.
--
-- 3. Notes
-- Demo rows reference doctors by name (stable seed values), never by generated ids.

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL,
  appointment_date date NOT NULL,
  appointment_time text NOT NULL,
  reason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'scheduled',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS medical_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  record_date date NOT NULL,
  title text NOT NULL,
  doctor_name text NOT NULL,
  diagnosis text NOT NULL,
  notes text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  medication text NOT NULL,
  dosage text NOT NULL,
  instructions text NOT NULL DEFAULT '',
  start_date date NOT NULL,
  end_date date,
  status text NOT NULL DEFAULT 'active',
  prescribed_by text NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appointments_user_date ON appointments (user_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_medical_records_user_date ON medical_records (user_id, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_user ON prescriptions (user_id);

ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON appointments TO authenticated;
GRANT SELECT ON medical_records TO authenticated;
GRANT SELECT ON prescriptions TO authenticated;

DROP POLICY IF EXISTS "select_own_appointments" ON appointments;
CREATE POLICY "select_own_appointments" ON appointments FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_appointments" ON appointments;
CREATE POLICY "insert_own_appointments" ON appointments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_appointments" ON appointments;
CREATE POLICY "update_own_appointments" ON appointments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_appointments" ON appointments;
CREATE POLICY "delete_own_appointments" ON appointments FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_medical_records" ON medical_records;
CREATE POLICY "select_own_medical_records" ON medical_records FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_medical_records" ON medical_records;
CREATE POLICY "insert_own_medical_records" ON medical_records FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_medical_records" ON medical_records;
CREATE POLICY "update_own_medical_records" ON medical_records FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_medical_records" ON medical_records;
CREATE POLICY "delete_own_medical_records" ON medical_records FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_prescriptions" ON prescriptions;
CREATE POLICY "select_own_prescriptions" ON prescriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_prescriptions" ON prescriptions;
CREATE POLICY "insert_own_prescriptions" ON prescriptions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_prescriptions" ON prescriptions;
CREATE POLICY "update_own_prescriptions" ON prescriptions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_prescriptions" ON prescriptions;
CREATE POLICY "delete_own_prescriptions" ON prescriptions FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.seed_patient_demo_data()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO appointments (user_id, doctor_id, appointment_date, appointment_time, reason, status) VALUES
    (NEW.id, (SELECT id FROM doctors WHERE name = 'Dr. Anaya Desai'), CURRENT_DATE + 7, '10:30 AM', 'Cardiology follow-up and blood pressure review', 'scheduled'),
    (NEW.id, (SELECT id FROM doctors WHERE name = 'Dr. James Calloway'), CURRENT_DATE - 30, '09:00 AM', 'Annual physical examination', 'completed');
  INSERT INTO medical_records (user_id, record_date, title, doctor_name, diagnosis, notes) VALUES
    (NEW.id, CURRENT_DATE - 30, 'Annual physical examination', 'Dr. James Calloway', 'Healthy; mildly elevated blood pressure', 'Recommended 30 minutes of moderate exercise five times weekly and a follow-up in six months.'),
    (NEW.id, CURRENT_DATE - 180, 'Cardiology consultation', 'Dr. Anaya Desai', 'Palpitations, benign etiology', 'ECG normal. Advised caffeine reduction and stress monitoring. No medication required.'),
    (NEW.id, CURRENT_DATE - 365, 'Routine blood panel', 'SmartCare Laboratory', 'All values within normal range', 'Continue annual screening. Vitamin D slightly low; supplement advised.');
  INSERT INTO prescriptions (user_id, medication, dosage, instructions, start_date, end_date, status, prescribed_by) VALUES
    (NEW.id, 'Vitamin D3', '1000 IU once daily', 'Take with a meal containing fat for best absorption.', CURRENT_DATE - 180, NULL, 'active', 'Dr. James Calloway'),
    (NEW.id, 'Amlodipine', '5 mg once daily', 'Take at the same time each morning. Report dizziness or swelling.', CURRENT_DATE - 30, NULL, 'active', 'Dr. Anaya Desai'),
    (NEW.id, 'Ibuprofen', '200 mg as needed', 'For joint pain only, max 3 doses daily. Stop if stomach upset occurs.', CURRENT_DATE - 90, CURRENT_DATE - 60, 'completed', 'Dr. Marcus Whitfield');
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.seed_patient_demo_data() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.seed_patient_demo_data();