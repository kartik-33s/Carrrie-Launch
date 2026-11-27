import {SAMPLE_TESTIMONIALS} from '../../data/sampleTestimonials';

export function TestimonialsSection() {
  return (
    <section
      aria-labelledby="testimonials-heading"
      className="border-t border-slate-200 bg-white py-16"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-blue-700">
              Sample Content · Student Testimonials
            </p>
            <h2
              id="testimonials-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Built Around Real Student Workflows
            </h2>
          </div>
          <p className="text-xs font-medium text-slate-500">
            Clearly labelled sample stories for frontend preview
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {SAMPLE_TESTIMONIALS.map((item) => (
            <figure
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-6"
            >
              <div>
                <p className="text-xs font-medium text-purple-700">{item.outcomeRole}</p>
                <blockquote className="mt-3 text-sm leading-relaxed text-slate-700">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
              </div>

              <figcaption className="mt-6 border-t border-slate-200/80 pt-4">
                <p className="font-display text-sm font-semibold text-slate-900">
                  {item.studentName}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.college} · {item.graduationClass}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
