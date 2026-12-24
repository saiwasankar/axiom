import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { fmt } from '@/lib/dates'
import { pretty } from '@/lib/engine'
import { Empty } from './ui'
export const colors = ['var(--blue)', 'var(--purple)', '#81c995', '#ffbd85', '#f88dc0', '#69d5dc', '#dfcf8a']
export function Trend({
  data,
  line = false,
  color = colors[0],
}: {
  data: { day: string; value: number | null }[]
  line?: boolean
  color?: string
}) {
  if (!data.some((x) => x.value != null)) return <Empty>No measurements in this period.</Empty>
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--line)" />
      <XAxis
        dataKey="day"
        tickFormatter={(d) => fmt(d)}
        tick={{ fontSize: 10 }}
        stroke="var(--sub)"
        minTickGap={22}
        axisLine={false}
        tickLine={false}
      />
      <YAxis width={44} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} stroke="var(--sub)" />
      <Tooltip
        cursor={{ fill: '#38436833' }}
        contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12 }}
      />
    </>
  )
  return (
    <div style={{ height: 190 }}>
      <ResponsiveContainer width="100%" height="100%">
        {line ? (
          <LineChart data={data}>
            {axes}
            <Line
              dataKey="value"
              type="monotone"
              strokeWidth={2.5}
              stroke={color}
              dot={{ r: 3 }}
              isAnimationActive={false}
            />
          </LineChart>
        ) : (
          <BarChart data={data}>
            {axes}
            <Bar
              dataKey="value"
              fill={color}
              maxBarSize={35}
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
export function Distribution({ values }: { values: Record<string, number> }) {
  const data = Object.entries(values)
    .filter(([, n]) => n > 0)
    .map(([name, value]) => ({ name, value }))
  if (!data.length) return <Empty>No data to distribute.</Empty>
  return (
    <div className="actions justify-center">
      <PieChart width={174} height={174}>
        <Pie
          data={data}
          dataKey="value"
          innerRadius={54}
          outerRadius={80}
          stroke="var(--card)"
          strokeWidth={3}
          isAnimationActive={false}
        >
          {data.map((x, i) => (
            <Cell key={x.name} fill={colors[i % colors.length]} />
          ))}
        </Pie>
      </PieChart>
      <div>
        {data.map((x, i) => (
          <div className="lineRow" key={x.name}>
            <span style={{ color: colors[i % colors.length] }}>●</span> {x.name}
            <b>{pretty(x.value)}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
