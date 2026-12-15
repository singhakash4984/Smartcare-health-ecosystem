import { Link } from 'react-router-dom';
import { ArrowLeft, HeartPulse } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center bg-gradient-to-b from-teal-50 to-white px-4 py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-100">
        <HeartPulse className="h-8 w-8 text-teal-600" aria-hidden="true" />
      </span>
      <h1 className="mt-6 text-5xl font-bold tracking-tight text-slate-900">404</h1>
      <p className="mt-3 max-w-md text-slate-600">
        This page seems to be off rounds. Let&rsquo;s get you back to somewhere healthy.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to home
      </Link>
    </section>
  );
}
