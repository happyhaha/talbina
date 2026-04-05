import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { DailyTrend } from '@/domain/types'

interface DailyChartProps { data: DailyTrend[] }

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function getDayLabel(date: string): string {
  const d = new Date(date)
  return DAYS[(d.getDay() + 6) % 7]
}

export function DailyChart({ data }: DailyChartProps) {
  const chartData = data.map((d) => ({
    name: getDayLabel(d.date),
    hours: Math.round((d.totalMs / 3600000) * 10) / 10,
  }))

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={chartData}>
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip formatter={(value: number) => `${value} ч`} />
        <Bar dataKey="hours" fill="#E8A0BF" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
