import { Link } from 'react-router-dom';
import {
  Brain, Bone, HeartPulse, Baby, Microscope, Ambulance, Stethoscope, Syringe,
  Eye, Ear, Activity, ShieldPlus, ArrowRight, Clock, CalendarCheck, CreditCard,
} from 'lucide-react';
import SectionHeading from '@/components/SectionHeading';

const serviceGroups = [
  {
    title: 'Specialty Care',
    services: [
      { icon: HeartPulse, name: 'Cardiology', description: 'Echocardiography, stress testing, arrhythmia care, and cardiac rehab programs.' },
      { icon: Brain, name: 'Neurology', description: 'Migraine, epilepsy, sleep disorders, and memory clinics with same-week slots.' },
      { icon: Bone, name: 'Orthopedics', description: 'Sports medicine, arthroscopy, joint replacement, and physiotherapy referrals.' },
      { icon: Baby, name: 'Pediatrics', description: 'Well-child visits, immunizations, developmental screening, and adolescent care.' },
    ],
  },
  {
    title: 'Everyday Care',
    services: [
      { icon: Stethoscope, name: 'General Medicine', description: 'Annual physicals, chronic condition management, and preventive screenings.' },
      { icon: Syringe, name: 'Vaccination Clinic', description: 'Walk-in and scheduled vaccines for adults and children, travel included.' },
      { icon: Activity, name: 'Physiotherapy', description: 'Post-surgical rehab, injury recovery, and mobility programs.' },
      { icon: Eye, name: 'Vision & Screening', description: 'Comprehensive eye exams and diabetic retinopathy screening.' },
    ],
  },
  {
    title: 'Diagnostics & Support',
    services: [
      { icon: Microscope, name: 'Laboratory', description: 'Same-day results on most panels, with results delivered to your record.' },
      { icon: ShieldPlus, name: 'Imaging', description: 'Digital X-ray, ultrasound, MRI, and low-dose CT with radiologist review.' },
      { icon: Ear, name: 'Hearing & Balance', description: 'Audiometry and vestibular testing for dizziness and hearing loss.' },
      { icon: Ambulance, name: '24/7 Urgent Care', description: 'Walk-in emergency care staffed overnight, every night.' },
    ],
  },
];

const bookingPoints = [
  { icon: CalendarCheck, title: 'Same-week availability', description: 'Most specialties offer appointments within five business days.' },
  { icon: Clock, title: 'Minimal waiting', description: 'Average waiting time under 15 minutes for scheduled visits.' },
  { icon: CreditCard, title: 'Transparent pricing', description: 'Upfront estimates for self-pay patients, insurance verified before you arrive.' },
];

export default function Services() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50 to-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full bg-teal-100/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-700">
            Our services
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Complete care, from checkups to complex conditions.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            Twelve specialties, one shared record. Every service below is connected to your SmartCare health
            ecosystem — nothing starts from zero.
          </p>
        </div>
      </section>

      {serviceGroups.map((group) => (
        <section key={group.title} className="bg-white py-14" aria-label={group.title}>
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">{group.title}</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {group.services.map((service) => (
                <div
                  key={service.name}
                  className="group rounded-2xl border border-slate-100 bg-slate-50/60 p-6 transition-all duration-300 hover:border-teal-200 hover:bg-white hover:shadow-lg"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600/10 text-teal-600 transition-colors group-hover:bg-teal-600 group-hover:text-white">
                    <service.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-semibold text-slate-900">{service.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}

      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Booking with us"
            title="Simple, fast, and fair"
            description="We designed the appointment experience around your time, not ours."
          />
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {bookingPoints.map((point) => (
              <div key={point.title} className="flex gap-4 rounded-2xl bg-white p-6 ring-1 ring-slate-100">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <point.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold text-slate-900">{point.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{point.description}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-12 text-center">
            <Link
              to="/appointments"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
            >
              Book an appointment
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
