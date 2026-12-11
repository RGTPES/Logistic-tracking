interface PlaceholderPageProps {
  title: string;
  sprint: string;
  description: string;
}

export function PlaceholderPage({ title, sprint, description }: PlaceholderPageProps) {
  return (
    <div className="p-4 sm:p-7">
      <section className="max-w-2xl p-6 arch-card space-y-3">
        <h1 className="type-heading font-bold text-[var(--text-primary)]">{title}</h1>
        <p className="type-body text-[var(--text-secondary)] max-w-[62ch]">{description}</p>
        <p className="type-sm text-[var(--text-muted)] pt-3 border-t border-[var(--border-hairline)]">
          Lộ trình triển khai: {sprint}
        </p>
      </section>
    </div>
  );
}
