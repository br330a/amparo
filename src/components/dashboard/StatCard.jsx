const TONES = {
  neutral: 'border-slate-200 bg-white',
  blue: 'border-blue-200 bg-blue-50/60',
  amber: 'border-amber-200 bg-amber-50/60',
  green: 'border-emerald-200 bg-emerald-50/60',
}

export default function StatCard({ label, value, description, tone = 'neutral' }) {
  return (
    <article className={`rounded-xl border p-5 ${TONES[tone] ?? TONES.neutral}`}>
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight text-slate-900" aria-label={`${label}: ${value}`}>
        {value}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">{description}</p>
    </article>
  )
}
