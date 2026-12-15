import { Link } from 'react-router-dom';
import { Target, Eye, HeartHandshake, ShieldCheck, Users, Trophy, ArrowRight } from 'lucide-react';
import SectionHeading from '@/components/SectionHeading';

const values = [
  { icon: HeartHandshake, title: 'Compassion first', description: 'Every protocol, every appointment, every interaction starts with the person in front of us.' },
  { icon: ShieldCheck, title: 'Privacy by design', description: 'Health data deserves the highest protection. We exceed HIPAA and GDPR expectations.' },
  { icon: Users, title: 'Team-based care', description: 'Your primary doctor, specialists, and nurses share one plan — and one record.' },
  { icon: Trophy, title: 'Clinical excellence', description: 'Evidence-based medicine, continuous training, and honest conversations about options.' },
];

const milestones = [
  { year: '2016', event: 'SmartCare opens as a three-doctor family practice with a single shared health record.' },
  { year: '2019', event: 'Launched our connected-care platform, linking labs, imaging, and prescriptions.' },
  { year: '2022', event: 'Opened the 24/7 urgent care wing and the pediatric specialty center.' },
  { year: '2025', event: 'Recognized among the top integrated health ecosystems for patient satisfaction.' },
];

export default function About() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50 to-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex rounded-full bg-teal-100/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-700">
                About SmartCare
              </span>
              <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                Medicine works best when it works together.
              </h1>
              <p className="mt-6 text-lg leading-relaxed text-slate-600">
                SmartCare began in 2016 with a simple frustration: patients repeating their story to every new
                specialist. We built an ecosystem where one shared record follows you, and every clinician you meet
                already knows it.
              </p>
              <p className="mt-4 text-base leading-relaxed text-slate-600">
                Today, more than 120 doctors across twelve specialties operate as one team — coordinating care,
                sharing insight, and treating you like a person, not a file.
              </p>
            </div>
            <img
              src="https://images.pexels.com/photos/5452247/pexels-photo-5452247.jpeg?auto=compress&cs=tinysrgb&w=1200"
              alt="Medical professionals standing together as a care team"
              className="w-full rounded-[2rem] object-cover shadow-xl"
            />
          </div>
        </div>
      </section>

      <section className="bg-white py-20" aria-labelledby="mission-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2">
            <div className="rounded-2xl bg-teal-50 p-8 ring-1 ring-teal-100">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-white">
                <Target className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 id="mission-heading" className="mt-5 text-xl font-semibold text-slate-900">Our mission</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                To make coordinated, compassionate healthcare the standard — where technology quietly removes the
                friction so people can focus on getting better.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-8 ring-1 ring-slate-100">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800 text-white">
                <Eye className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-xl font-semibold text-slate-900">Our vision</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                A community where no patient repeats their story twice, no result gets lost in transit, and no one
                navigates illness alone.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-20" aria-labelledby="values-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Our values" title="What we stand for" />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((value) => (
              <div key={value.title} className="rounded-2xl bg-white p-6 ring-1 ring-slate-100 transition-shadow hover:shadow-lg">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <value.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold text-slate-900">{value.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{value.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-20" aria-labelledby="story-heading">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Our story" title="A decade of growing with our patients" />
          <ol className="mt-14 space-y-0">
            {milestones.map((milestone, index) => (
              <li key={milestone.year} className="relative flex gap-6 pb-10 last:pb-0">
                {index < milestones.length - 1 && (
                  <span className="absolute left-[27px] top-12 h-full w-px bg-slate-200" aria-hidden="true" />
                )}
                <span className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-teal-600 text-sm font-bold text-white">
                  {milestone.year}
                </span>
                <p className="pt-3 text-sm leading-relaxed text-slate-600">{milestone.event}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12 text-center">
            <Link
              to="/doctors"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
            >
              Meet our care team
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
