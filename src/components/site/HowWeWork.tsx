import { howWeWork } from "@/lib/content";

/** The same six steps staff follow in the project record (ADR 0015). One component, so the page and the code agree. */
export function HowWeWork() {
  return (
    <section aria-labelledby="how-we-work" className="container-mdl pb-12">
      <h2 id="how-we-work" className="text-2xl font-bold text-primary">
        How a service request works
      </h2>
      <ol className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {howWeWork.map((step, i) => (
          <li key={step.title} className="rounded-xl border border-border bg-card p-5 shadow-card">
            <p className="text-sm font-semibold text-gold-text">Step {i + 1}</p>
            <h3 className="mt-1 font-bold text-primary">{step.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
