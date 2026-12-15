-- # Doctor portal: staff identity, schedule access, and clinical notes
--
-- 1. Modified tables
-- doctors: adds staff_email (work email used to claim the staff account) and user_id (linked auth account).
-- appointments: adds patient_name so doctors see who is coming; seeded demo rows get a generic label.
-- appointment_requests: doctors can now read guest requests addressed to them and mark them accepted.
--
-- 2. New Tables
-- clinical_notes: notes a doctor writes for a patient visit.
--   id, appointment_id (fk), doctor_id (fk), patient_user_id (fk auth.users), note text, created_at.
--
-- 3. Security
-- Doctors are authenticated users whose email matches doctors.staff_email (or linked user_id).
-- New RLS policies on appointments: doctors can view their own schedule, update statuses of their
-- own appointments, and create appointments (e.g. accepting a guest request).
-- clinical_notes: doctors insert notes for their own appointments; patients read notes on their own visits;
-- doctors read notes they authored. All scoped to authenticated with ownership predicates.
-- appointment_requests: doctors get SELECT plus column-restricted UPDATE (status only).
-- Staff emails seeded for the six demo doctors.

ALTER TABLE doctors ADD COLUMN IF NOT EXISTS staff_email text;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS patient_name text NOT NULL DEFAULT '' ;

UPDATE doctors SET staff_email = 'a.desai@smartcare.health' WHERE name = 'Dr. Anaya Desai' AND staff_email IS NULL;
UPDATE doctors SET staff_email = 'm.whitfield@smartcare.health' WHERE name = 'Dr. Marcus Whitfield' AND staff_email IS NULL;
UPDATE doctors SET staff_email = 'p.raghavan@smartcare.health' WHERE name = 'Dr. Priya Raghavan' AND staff_email IS NULL;
UPDATE doctors SET staff_email = 's.okafor@smartcare.health' WHERE name = 'Dr. Samuel Okafor' AND staff_email IS NULL;
UPDATE doctors SET staff_email = 'e.petrova@smartcare.health' WHERE name = 'Dr. Elena Petrova' AND staff_email IS NULL;
UPDATE doctors SET staff_email = 'j.calloway@smartcare.health' WHERE name = 'Dr. James Calloway' AND staff_email IS NULL;

UPDATE appointments SET patient_name = 'Demo patient' WHERE patient_name = '';

CREATE TABLE IF NOT EXISTS clinical_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  patient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clinical_notes_appointment ON clinical_notes (appointment_id);

ALTER TABLE clinical_notes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON clinical_notes TO authenticated;
GRANT SELECT ON appointment_requests TO authenticated;
GRANT UPDATE (status) ON appointment_requests TO authenticated;

DROP POLICY IF EXISTS "doctors_view_own_schedule" ON appointments;
CREATE POLICY "doctors_view_own_schedule" ON appointments FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM doctors d WHERE d.id = appointments.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())));

DROP POLICY IF EXISTS "doctors_update_own_appointments" ON appointments;
CREATE POLICY "doctors_update_own_appointments" ON appointments FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM doctors d WHERE d.id = appointments.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())))
WITH CHECK (EXISTS (SELECT 1 FROM doctors d WHERE d.id = appointments.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())));

DROP POLICY IF EXISTS "doctors_create_appointments" ON appointments;
CREATE POLICY "doctors_create_appointments" ON appointments FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM doctors d WHERE d.id = appointments.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())));

DROP POLICY IF EXISTS "doctors_view_own_requests" ON appointment_requests;
CREATE POLICY "doctors_view_own_requests" ON appointment_requests FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM doctors d WHERE d.id = appointment_requests.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())));

DROP POLICY IF EXISTS "doctors_update_own_requests" ON appointment_requests;
CREATE POLICY "doctors_update_own_requests" ON appointment_requests FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM doctors d WHERE d.id = appointment_requests.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())))
WITH CHECK (EXISTS (SELECT 1 FROM doctors d WHERE d.id = appointment_requests.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())));

DROP POLICY IF EXISTS "doctors_insert_own_notes" ON clinical_notes;
CREATE POLICY "doctors_insert_own_notes" ON clinical_notes FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM doctors d WHERE d.id = clinical_notes.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())));

DROP POLICY IF EXISTS "patients_view_own_notes" ON clinical_notes;
CREATE POLICY "patients_view_own_notes" ON clinical_notes FOR SELECT TO authenticated
USING (auth.uid() = patient_user_id OR EXISTS (SELECT 1 FROM doctors d WHERE d.id = clinical_notes.doctor_id AND (d.user_id = auth.uid() OR d.staff_email = auth.email())));