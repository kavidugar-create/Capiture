import { arrearsTotal, netWorth, type CampaignRun } from './run'

export interface LifeTitle {
  title: string
  about: string
}

/** A finished life's title, from how its money ended up. Always encouraging; the last one says what to try next. */
export function lifeTitle(run: CampaignRun): LifeTitle {
  const unpaid = arrearsTotal(run)
  if (run.debt === 0 && unpaid === 0 && netWorth(run) > 0) return { title: 'Debt-Free Saver', about: 'No debt, every bill paid, and money left over.' }
  if (unpaid === 0) return { title: 'Every Bill Paid', about: 'You kept up with every bill all year.' }
  return { title: 'Comeback Kid', about: 'Some bills slipped. Next time, try covering bills before extras.' }
}
