import { Link } from 'react-router-dom';
import {
  ArrowRight, HeartPulse, Stethoscope, CalendarCheck, ShieldCheck, Activity, Clock,
  Microscope, Ambulance, Baby, Brain, Bone, Sparkles, Phone, Star,
} from 'lucide-react';
import SectionHeading from '@/components/SectionHeading';

const stats = [
  { value: '25k+', label: 'Patients cared for yearly' },
  { value: '120+', label: 'Specialist doctors' },
  { value: '98%', label: 'Patient satisfaction' },
  { value: '24/7', label: 'Emergency care' },
];

const services = [
  { icon: Brain, name: 'Neurology', description: 'Advanced diagnosis and treatment for brain, spine, and nervous system conditions.' },
  { icon: Bone, name: 'Orthopedics', description: 'From sports injuries to joint replacement, restoring movement and strength.' },
  { icon: HeartPulse, name: 'Cardiology', description: 'Preventive heart care, cardiac imaging, and rehabilitation programs.' },
  { icon: Baby, name: 'Pediatrics', description: 'Compassionate care for newborns, children, and growing adolescents.' },
  { icon: Microscope, name: 'Diagnostics', description: 'Same-day lab results and state-of-the-art medical imaging.' },
  { icon: Ambulance, name: 'Emergency Care', description: 'Rapid-response emergency medicine, staffed around the clock.' },
];

const steps = [
  { icon: CalendarCheck, title: 'Book online', description: 'Choose a doctor, date, and time that suits you — in under two minutes.' },
  { icon: Stethoscope, title: 'Meet your doctor', description: 'A thorough consultation with full access to your unified health record.' },
  { icon: Activity, title: 'Follow your plan', description: 'Receive prescriptions, reminders, and progress tracking in one place.' },
];

const testimonials = [
  {
    quote: 'SmartCare connected my cardiologist, my lab results, and my follow-ups into one plan. For the first time I actually feel like my care team talks to each other.',
    name: 'Rebecca Alvarez', role: 'Cardiology patient, 2 years',
  },
  {
    quote: 'Booking a same-day appointment for my son took less than two minutes. The pediatric team was phenomenal from front desk to follow-up call.',
    name: 'Daniel Osei', role: 'Parent, pediatrics',
  },
  {
    quote: 'As someone managing a chronic condition, the reminders and shared records have been life-changing. Nothing falls through the cracks anymore.',
    name: 'Margaret Chen', role: 'Primary care patient, 4 years',
  },
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-50 via-white to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:pt-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-teal-100/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-700">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              One connected health ecosystem
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Your health, coordinated by people who know you.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              SmartCare brings your doctors, records, appointments, and prescriptions together in a single, secure
              ecosystem — so your care feels less like paperwork and more like, well, care.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/appointments"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-600/20 transition-all hover:-translate-y-0.5 hover:bg-teal-700"
              >
                Book an appointment
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition-colors hover:border-teal-200 hover:text-teal-700"
              >
                Explore services
              </Link>
            </div>
            <dl className="mt-12 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className="text-2xl font-bold text-slate-900 sm:text-3xl">{stat.value}</dd>
                  <dd className="mt-1 text-xs text-slate-500">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative">
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-teal-200/50 to-sky-100/50 blur-2xl" aria-hidden="true" />
            <img
              src="https://images.pexels.com/photos/6129681/pexels-photo-6129681.jpeg?auto=compress&cs=tinysrgb&w=1200"
              alt="Doctors and nurses discussing a patient's treatment in a bright hospital room"
              className="relative w-full rounded-[2rem] object-cover shadow-2xl"
            />
            <div className="absolute -bottom-6 -left-4 hidden rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-100 sm:flex sm:items-center sm:gap-3 lg:-left-8">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">HIPAA-aligned security</p>
                <p className="text-xs text-slate-500">Your records stay private, always</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-24" aria-labelledby="specialties-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Specialties"
            title="Care for every part of you"
            description="Twelve specialties under one roof, sharing one record and one goal: keeping you well."
          />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <div
                key={service.name}
                className="group rounded-2xl border border-slate-100 bg-slate-50/50 p-6 transition-all duration-300 hover:border-teal-200 hover:bg-white hover:shadow-lg"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600/10 text-teal-600 transition-colors group-hover:bg-teal-600 group-hover:text-white">
                  <service.icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-slate-900">{service.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.description}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link to="/services" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800">
              View all services
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-slate-900 py-20 sm:py-24" aria-labelledby="how-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-400">
              How it works
            </span>
            <h2 id="how-heading" className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Three steps to smarter care
            </h2>
          </div>
          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {steps.map((step, index) => (
              <div key={step.title} className="relative rounded-2xl bg-slate-800/60 p-8">
                <span className="absolute right-6 top-6 text-5xl font-bold text-slate-700/60" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-white">
                  <step.icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-24" aria-labelledby="testimonials-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Testimonials"
            title="Trusted by the people we treat"
          />
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {testimonials.map((testimonial) => (
              <figure key={testimonial.name} className="flex flex-col rounded-2xl bg-slate-50 p-8 ring-1 ring-slate-100">
                <div className="flex gap-0.5" aria-label="5 out of 5 stars">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-slate-700">
                  &ldquo;{testimonial.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 border-t border-slate-200 pt-4">
                  <p className="text-sm font-semibold text-slate-900">{testimonial.name}</p>
                  <p className="text-xs text-slate-500">{testimonial.role}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-teal-700" aria-labelledby="cta-heading">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-8 px-4 py-16 text-center sm:px-6 lg:flex-row lg:justify-between lg:px-8 lg:text-left">
          <div>
            <h2 id="cta-heading" className="text-3xl font-bold tracking-tight text-white">
              Ready to take charge of your health?
            </h2>
            <p className="mt-3 max-w-xl text-teal-100">
              Same-week appointments available with most specialists. Our care line answers in under 60 seconds.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              to="/appointments"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-teal-700 shadow-sm transition-transform hover:-translate-y-0.5"
            >
              Book now
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="tel:+15550102400"
              className="inline-flex items-center gap-2 rounded-xl border border-teal-400/50 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-600"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              (555) 010-2400
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
