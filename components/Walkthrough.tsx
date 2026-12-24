'use client'
import { createContext, useContext, useEffect, useState } from 'react'

export const WalkthroughScope = createContext('device')

const guides: Record<string, readonly [string, string]> = {
  'Sign in': [
    'Enter your email. On this device, choose Continue on this device. Cloud accounts use an emailed code.',
    'Your local records open in this browser. When cloud sign-in is enabled, enter the emailed code to open your account.',
  ],
  Dashboard: [
    'Use the date and period controls to review your dashboard. Now and Next shows scheduled work and offers a focus timer when a task is due.',
    'Check off today’s tasks or log an activity from a tracker card. Open My plan for milestones and yearly goals.',
  ],
  'Yearly dashboard': [
    'Use the arrows beside the year to see goals for that calendar year.',
    'Open a saved goal to see its progress and related activities. Use View goals to see the goal hierarchy.',
  ],
  Calendar: [
    'Switch between Day, Week, Month, and Year. In Year view, a dot marks a scheduled day. Select the date to open it.',
    'Use Event to schedule a block. Click an item to edit it or drag it to reschedule.',
  ],
  Goals: [
    'Choose a period or use All years to find a goal. Open its title for progress and milestones.',
    'Use Goal map to see how milestones connect. For manually tracked goals, choose Log progress after reaching a result.',
  ],
  'Gym & Fitness': [
    'Use Log workout to record exercises, sets, reps, and weights.',
    'Review workout history and training volume. The rest timer can keep time between sets.',
  ],
  'Diet & Nutrition': [
    'Use Log meal to record food and servings. Review any estimate before saving.',
    'Open a meal category to find entries for the selected period. You can save meals for reuse.',
  ],
  Study: [
    'Add a subject or coursework item to organize your work.',
    'Log session records actual study minutes. Use the focus timer to time a study block.',
  ],
  'Tasks & Habits': [
    'Create a Task for something due or a Habit for a recurring routine.',
    'Check off an item when you finish it. Click its title to edit details or dates.',
  ],
  Finance: [
    'Record transactions, budgets, savings goals, and subscriptions here.',
    'Use the date controls to review a period. The finance PIN controls access to this screen on this device.',
  ],
  'AI Assistant': [
    'Ask about a period or type a task command, such as Add task: Review arrays tomorrow.',
    'Review any suggested draft before saving. Cloud answers use the configured provider.',
  ],
  Analytics: [
    'Change the period to review recorded activity and completion rates.',
    'Use the streaks and charts to spot patterns. Gaps indicate days without applicable data.',
  ],
  Leaderboard: [
    'See your own consistency and goal scores in this private view.',
    'Change the period to see a different window of activity.',
  ],
  Settings: [
    'Set your display name, time zone, currency, and daily targets here.',
    'Use Backup and recovery to export your workspace or recover deleted records. Run setup to add a plan.',
  ],
  'Water intake': [
    'Use a preset or enter an amount to log water.',
    'Review the daily goal and intake history. Use Undo last if the most recent log was a mistake.',
  ],
  Sleep: ['Log sleep for the selected day.', 'Use the history to compare recorded sleep across days.'],
  Journal: [
    'Write a reflection for the selected date and save it.',
    'Select a past date to revisit earlier reflections.',
  ],
  'My plan': [
    'Today lists planned actions due today. Check off an action once you finish it.',
    'In Goal trail, select a month and action date to see linked tasks. Use View yearly goals to open the big picture.',
  ],
  'Plan your year': [
    'Choose a year. Enter goals with targets and deadlines, or describe the year in AI Canvas where available.',
    'Generate a draft, expand the monthly milestones to review the dates, and choose Save plan.',
  ],
  'Quick add': [
    'Choose the type of item you want to create or record.',
    'In the form that opens, check the date and details before saving.',
  ],
  'Add event': [
    'Give the event a title and choose a date. Add a time and duration to reserve a block.',
    'Choose a repeat schedule for recurring events. Turn on the reminder if you want an alert at the event time.',
  ],
  'Edit event': [
    'Update the title, timing, or activity to change where this event appears.',
    'Changing repeat settings here edits the series. To move one occurrence, drag it in Calendar.',
  ],
  'Search your space': [
    'Type a few words to find a saved item.',
    'Select a result to open its details or edit it.',
  ],
  'Next seven days': [
    'Check the list for upcoming reminders.',
    'Open an item to review the scheduled date or reminder settings.',
  ],
  'Customize dashboard': [
    'Choose which cards appear on your dashboard and arrange them.',
    'Save your changes and return to the dashboard to see the new layout.',
  ],
  'Daily targets': [
    'Set daily hydration or nutrition goals here.',
    'Save your changes to apply them to your dashboard and trackers.',
  ],
  'Goal details': [
    'Check the goal’s dates, progress, and contributing activity.',
    'Use Edit goal to change the target or deadline. Log progress adds a result to a manual goal.',
  ],
  'Choose a theme': [
    'Preview the available themes and select one to apply it.',
    'Your selection is saved in this browser.',
  ],
  'To-do chat': [
    'Type a command such as add call mom tomorrow or list.',
    'Read the response to confirm which task was added or updated.',
  ],
}

export function Walkthrough({ screen, guide = screen }: { screen: string; guide?: string }) {
  const scope = useContext(WalkthroughScope)
  const key = 'axiom.tour.v1.' + scope + '.' + screen
  const [state, setState] = useState<{ key: string; step: number }>()
  useEffect(() => {
    setState({ key, step: localStorage.getItem(key) === 'seen' ? -1 : 0 })
  }, [key])
  if (!state || state.key !== key || state.step < 0) return null
  const steps = guides[guide] ?? [
    'Review the fields or options in this window before making changes.',
    'Save when you’re ready, or close the window to return to your workspace.',
  ]
  const last = state.step === steps.length - 1
  function finish() {
    localStorage.setItem(key, 'seen')
    setState({ key, step: -1 })
  }
  return (
    <section className="walkthrough" aria-label={screen + ' walkthrough'}>
      <div aria-live="polite">
        <strong>
          {state.step + 1} of {steps.length}
          <span className="walkthroughScreen"> · {screen}</span>
        </strong>
        <p>{steps[state.step]}</p>
      </div>
      <div className="walkthroughActions">
        <button type="button" className="btn ghost small" onClick={finish}>
          Skip
        </button>
        <button
          type="button"
          className="btn primary small"
          onClick={() => (last ? finish() : setState({ key, step: state.step + 1 }))}
        >
          {last ? 'Done' : 'Next'}
        </button>
      </div>
    </section>
  )
}
