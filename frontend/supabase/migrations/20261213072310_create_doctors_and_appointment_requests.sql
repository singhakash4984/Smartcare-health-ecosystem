-- # SmartCare Health Ecosystem: doctors and appointment requests
--
-- 1. New Tables
-- doctors: the care team shown on the Doctors page and in booking flow.
--   id (uuid pk), name, specialty, bio, photo_url, experience_years, rating,
--   languages, available_days, is_accepting_patients (bool, default true), created_at.
-- appointment_requests: bookings submitted by visitors from the Appointments page.
--   id (uuid pk), doctor_id (fk -> doctors, nullable), patient_name, email, phone,
--   preferred_date, preferred_time, reason, status (default pending), created_at.
--
-- 2. Security
-- RLS enabled on both tables. No sign-in in this app, so policies target anon + authenticated.
-- doctors: public read (intentionally public listing).
-- appointment_requests: insert-only for visitors; no SELECT policy so submitted bookings
-- cannot be read back through the site; status is never client-writable (no UPDATE grant).
--
-- 3. Notes
-- Seeds 6 doctors with Pexels photo URLs.

CREATE TABLE IF NOT EXISTS doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  specialty text NOT NULL,
  bio text NOT NULL,
  photo_url text NOT NULL,
  experience_years integer NOT NULL,
  rating numeric(2,1) NOT NULL,
  languages text NOT NULL,
  available_days text NOT NULL,
  is_accepting_patients boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid REFERENCES doctors(id) ON DELETE SET NULL,
  patient_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  preferred_date date NOT NULL,
  preferred_time text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_appointment_requests_created_at ON appointment_requests (created_at DESC);

ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON doctors TO anon, authenticated;
GRANT INSERT ON appointment_requests TO anon, authenticated;

DROP POLICY IF EXISTS "doctors_public_select" ON doctors;
CREATE POLICY "doctors_public_select" ON doctors FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "appointment_requests_public_insert" ON appointment_requests;
CREATE POLICY "appointment_requests_public_insert" ON appointment_requests FOR INSERT TO anon, authenticated WITH CHECK (true);

INSERT INTO doctors (name, specialty, bio, photo_url, experience_years, rating, languages, available_days)
VALUES
('Dr. Anaya Desai', 'Cardiology', 'Interventional cardiologist focused on preventive heart care, arrhythmia management, and cardiac rehabilitation. Board certified with a patient-first philosophy.', 'https://images.pexels.com/photos/15962798/pexels-photo-15962798.jpeg?auto=compress&cs=tinysrgb&w=600', '14', '4.9', 'English, Hindi', 'Monday, Wednesday, Friday'),
('Dr. Marcus Whitfield', 'Orthopedics', 'Orthopedic surgeon specializing in sports injuries, joint replacement, and minimally invasive arthroscopic procedures for faster recovery.', 'https://images.pexels.com/photos/17221170/pexels-photo-17221170.jpeg?auto=compress&cs=tinysrgb&w=600', '18', '4.8', 'English, Spanish', 'Tuesday, Thursday'),
('Dr. Priya Raghavan', 'Dermatology', 'Dermatologist with expertise in medical and cosmetic skin care, acne treatment, skin cancer screening, and laser therapy.', 'https://images.pexels.com/photos/32254667/pexels-photo-32254667.jpeg?auto=compress&cs=tinysrgb&w=600', '11', '4.9', 'English, Tamil', 'Monday, Tuesday, Saturday'),
('Dr. Samuel Okafor', 'Neurology', 'Neurologist treating migraine, epilepsy, and movement disorders with a focus on evidence-based, personalized care plans.', 'https://images.pexels.com/photos/29995617/pexels-photo-29995617.jpeg?auto=compress&cs=tinysrgb&w=600', '16', '4.7', 'English, French', 'Wednesday, Thursday, Friday'),
('Dr. Elena Petrova', 'Pediatrics', 'Pediatrician caring for newborns through adolescents, covering growth monitoring, immunization, and childhood nutrition.', 'https://images.pexels.com/photos/8459997/pexels-photo-8459997.jpeg?auto=compress&cs=tinysrgb&w=600', '12', '5.0', 'English, Russian', 'Monday, Thursday, Saturday'),
('Dr. James Calloway', 'General Medicine', 'Primary care physician providing annual physicals, chronic disease management, and preventive health screenings for all ages.', 'https://images.pexels.com/photos/32160037/pexels-photo-32160037.jpeg?auto=compress&cs=tinysrgb&w=600', '9', '4.8', 'English', 'Tuesday, Wednesday, Saturday');
