import { AlertTriangle, Wallet } from 'lucide-react'
import { formatMoney, formatRoundedEstimate } from '../lib/format'
import { DEFAULT_PLANNING_DAYS } from '../lib/validation'
import type { BudgetEstimate, Currency } from '../types/travel'

type Props = {
  estimate: BudgetEstimate | null
  loading: boolean
  error: string
  onRetry: () => void
  currency: Currency
  days: number | null
  travellers: number
}

function quantityLabel(category: string, days: number, travellers: number): string {
  if (category === 'transport') return `for ${travellers} traveller(s)`
  if (category === 'accommodation') return `for ${days} day(s), one room`
  if (category === 'emergency_reserve') return '10% of subtotal'
  return `for ${travellers} traveller(s) over ${days} day(s) · estimated`
}

export default function BudgetEstimateCard({ estimate, loading, error, onRetry, currency, days, travellers }: Props) {
  const plannedDays = days ?? DEFAULT_PLANNING_DAYS

  return (
    <aside className="estimate-card" aria-label="Rough planning estimate">
      <div className="estimate-head">
        <span>
          <Wallet size={16} /> Rough planning estimate
        </span>
        <strong>{loading ? 'Calculating…' : estimate ? formatRoundedEstimate(estimate.total, currency, estimate.rounding_unit) : '—'}</strong>
      </div>
      <p className="estimate-label">
        Not a live quote. TripMate has not checked prices, availability, or booking terms with any provider.
      </p>

      {error && (
        <div className="estimate-error" role="alert">
          <span>{error}</span>
          <button type="button" className="text-link" onClick={onRetry}>
            Retry estimate
          </button>
        </div>
      )}

      {!estimate && !loading && !error && <p className="estimate-empty">Enter a valid trip to calculate a rough estimate.</p>}

      {estimate && (
        <>
          <div className="estimate-summary">
            <span>
              Trip length <b>{plannedDays} days{days === null ? ' (assumed)' : ''}</b>
            </span>
            <span>
              Travellers <b>{travellers}</b>
            </span>
            <span>
              Per person <b>{formatMoney(estimate.per_person, currency)}</b>
            </span>
            <span>
              Daily average <b>{formatMoney(estimate.daily_average, currency)}</b>
            </span>
          </div>

          <div className="estimate-cats">
            {estimate.categories.map(category => (
              <span key={category.category}>
                {category.label ?? category.category.replaceAll('_', ' ')}
                <b>{formatMoney(category.amount, currency)}</b>
                <small>{quantityLabel(category.category, plannedDays, travellers)}</small>
              </span>
            ))}
          </div>

          <details className="estimate-assumptions">
            <summary>Assumptions used for this estimate</summary>
            <dl>
              {estimate.assumptions.map(assumption => (
                <div key={assumption.key}>
                  <dt>{assumption.label}</dt>
                  <dd>{assumption.value}</dd>
                </div>
              ))}
            </dl>
            <p className="estimate-source">{estimate.precision_note}</p>
          </details>

          {estimate.over_budget && (
            <div className="estimate-warning" role="status">
              <strong>
                <AlertTriangle size={15} /> This rough estimate is {formatMoney(estimate.over_budget.shortfall, currency)} above your budget.
              </strong>
              <p>{estimate.over_budget.summary}</p>
              <ul>
                {estimate.over_budget.drivers.map(driver => (
                  <li key={driver.label}>
                    {driver.label}: {formatMoney(driver.amount, currency)} ({driver.reason})
                  </li>
                ))}
              </ul>
              {estimate.optimization.length > 0 && (
                <ul className="estimate-actions">
                  {estimate.optimization.map(action => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <p className="estimate-source">{estimate.disclaimer}</p>
        </>
      )}
    </aside>
  )
}
