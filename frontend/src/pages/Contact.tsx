import { MapPin, Phone, Mail, Clock, AlertTriangle } from 'lucide-react';

const contactChannels = [
  { icon: Phone, title: '24/7 Care Line', lines: ['(555) 010-2400', 'Nurses answer in under 60 seconds'] },
  { icon: Mail, title: 'Email us', lines: ['hello@smartcare.health', 'Replies within one business day'] },
  { icon: MapPin, title: 'Visit us', lines: ['1200 Wellness Avenue, Suite 400', 'Free parking on all levels'] },
  { icon: Clock, title: 'Opening hours', lines: ['Mon-Sat: 8:00 AM - 8:00 PM', 'Urgent care: open 24/7'] },
];

export default function Contact() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50 to-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full bg-teal-100/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-700">
            Contact
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            We&rsquo;re here when you need us
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            Questions about appointments, referrals, or your records? Reach out through any channel below.
          </p>
        </div>
      </section>

      <section className="bg-white pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {contactChannels.map((channel) => (
              <div key={channel.title} className="rounded-2xl bg-slate-50 p-6 ring-1 ring-slate-100 transition-shadow hover:shadow-lg">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600/10 text-teal-600">
                  <channel.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-semibold text-slate-900">{channel.title}</h2>
                {channel.lines.map((line) => (
                  <p key={line} className="mt-1 text-sm text-slate-600">{line}</p>
                ))}
              </div>
            ))}
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <div className="rounded-3xl bg-teal-700 p-10 text-white">
              <h2 className="text-2xl font-bold">Medical emergency?</h2>
              <p className="mt-3 text-sm leading-relaxed text-teal-100">
                If you are experiencing chest pain, difficulty breathing, severe bleeding, or any life-threatening
                condition, call emergency services immediately. Do not use this form.
              </p>
              <a
                href="tel:911"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-teal-700 transition-transform hover:-translate-y-0.5"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call 911 now
              </a>
            </div>
            <div className="rounded-3xl bg-slate-50 p-10 ring-1 ring-slate-100">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-amber-500" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">A note about privacy</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Please don&rsquo;t include detailed medical information, test results, or insurance details in
                    email or general inquiries. For records-related requests, our privacy office responds through a
                    secure channel after verifying your identity.
                  </p>
                </div>
              </div>
              <dl className="mt-8 grid grid-cols-2 gap-6">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Privacy office</dt>
                  <dd className="mt-1 text-sm text-slate-700">privacy@smartcare.health</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Medical records</dt>
                  <dd className="mt-1 text-sm text-slate-700">records@smartcare.health</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
