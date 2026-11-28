import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface ChartDatum { name: string; value: number }

/** Lazy-loaded (Recharts is kept out of the initial bundle). Data is always computed from Firestore records. */
export default function AssetChart({ data, unit }: { data: ChartDatum[]; unit: string }) {
  return (
    <div role="img" aria-label={data.map((d) => `${d.name}: ${d.value} ${unit}`).join('. ')} className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis type="number" allowDecimals={false} stroke="var(--fg-subtle)" fontSize={12} />
          <YAxis type="category" dataKey="name" width={110} stroke="var(--fg-muted)" fontSize={12} />
          <Tooltip cursor={{ fill: 'var(--sunken-soft)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--fg)' }} formatter={(v) => [`${v} ${unit}`, '']} />
          <Bar dataKey="value" fill="var(--caramel)" radius={[0, 8, 8, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
