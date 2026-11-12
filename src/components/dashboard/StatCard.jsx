const TONES = {
  neutral: { card: 'border-slate-200 bg-white', bar: 'bg-slate-400' },
  blue: { card: 'border-blue-200 bg-blue-50/60', bar: 'bg-blue-600' },
  amber: { card: 'border-amber-200 bg-amber-50/60', bar: 'bg-amber-600' },
  green: { card: 'border-emerald-200 bg-emerald-50/60', bar: 'bg-emerald-600' },
}

export default function StatCard({ label, value, description, tone = 'neutral' }) {
  const colors = TONES[tone] ?? TONES.neutral

  return (
    <article className={`relative overflow-hidden rounded-xl border p-4 sm:p-5 ${colors.card}`}>
      <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${colors.bar}`} />
      <p className="text-sm font-medium text-slate-700">{label}</p>
      <p className="mt-3 text-3xl font-extrabold tabular-nums tracking-tight text-slate-950 sm:text-4xl" aria-label={`${label}: ${value}`}>
        {value}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">{description}</p>
    </article>
  )
}
