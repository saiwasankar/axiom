import { Books } from './Books'
import dynamic from 'next/dynamic'
import { Head, Panel, Add, useApp } from './ui'
import { labels } from '@/lib/model'
import { kind } from '@/lib/engine'
import { Water, History } from './Tracking'
const fallback = {
  loading: () => (
    <p className="empty" role="status">
      Loading…
    </p>
  ),
}
const Gym = dynamic(() => import('./Gym'), { loading: fallback.loading })
const Nutrition = dynamic(() => import('./Nutrition'), { loading: fallback.loading })
const Study = dynamic(() => import('./Study'), { loading: fallback.loading })
const Tasks = dynamic(() => import('./Tasks'), { loading: fallback.loading })
const Calendar = dynamic(() => import('./Calendar'), { loading: fallback.loading })
const Goals = dynamic(() => import('./Goals'), { loading: fallback.loading })
const Finance = dynamic(() => import('./Finance'), { loading: fallback.loading })
const Analytics = dynamic(() => import('./Analytics'), { loading: fallback.loading })
export default function Views() {
  const { page, selected } = useApp()
  switch (page) {
    case 'Calendar':
      return <Calendar />
    case 'Goals':
      return <Goals />
    case 'Gym & Fitness':
      return <Gym />
    case 'Diet & Nutrition':
      return <Nutrition />
    case 'Books':
      return <Books />
    case 'Study':
      return <Study />
    case 'Tasks & Habits':
      return <Tasks />
    case 'Finance':
      return <Finance />
    case 'Analytics':
    case 'Leaderboard':
      return <Analytics />
    case 'Water intake':
      return <Water />
    default: {
      const k = page === 'Sleep' ? 'sleep' : 'journal'
      return (
        <>
          <Head title={page}>
            <Add k={k} text={'Add ' + labels[k].toLowerCase()} />
          </Head>
          <Panel>
            <History list={kind(selected, k)} />
          </Panel>
        </>
      )
    }
  }
}
