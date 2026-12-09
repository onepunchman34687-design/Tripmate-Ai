export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP'

export const CURRENCIES: Currency[] = ['INR', 'USD', 'EUR', 'GBP']

export type TravelStyle =
  | 'Budget'
  | 'Balanced'
  | 'Comfort'
  | 'Adventure'
  | 'Relaxation'
  | 'Family'
  | 'Backpacking'
  | 'Cultural'

export const TRAVEL_STYLES: TravelStyle[] = [
  'Balanced',
  'Budget',
  'Comfort',
  'Adventure',
  'Relaxation',
  'Family',
  'Backpacking',
  'Cultural',
]

export type Place = {
  name: string
  label?: string
  latitude: number
  longitude: number
}

export type TripDraft = {
  from: string
  destination: string
  start: string
  end: string
  travellers: number
  budget: number
  style: TravelStyle
  interests: string
  currency: Currency
  originCoords: Place | null
  destinationCoords: Place | null
}

export type BudgetCategory = {
  category: string
  label?: string
  amount: number
  provenance: string
  basis?: string
  baseline_inr?: number | null
  quantity?: number | null
}

export type BudgetAssumption = { key: string; label: string; value: string }

export type OverBudgetDriver = { label: string; amount: number; reason: string }

export type OverBudget = {
  shortfall: number
  percent_over: number
  drivers: OverBudgetDriver[]
  summary: string
}

export type BudgetEstimate = {
  currency: Currency
  total: number
  per_person: number
  daily_average: number
  budget: number
  remaining: number
  utilization_percent: number
  within_budget: boolean
  categories: BudgetCategory[]
  assumptions: BudgetAssumption[]
  estimate_quality: 'rough'
  rounding_unit: number
  precision_note: string
  over_budget: OverBudget | null
  source: string
  disclaimer: string
  optimization: string[]
  as_of: string
}

export type ItineraryActivity = {
  time_of_day: string
  title: string
  description: string
  duration_minutes: number
}

export type ItineraryFood = { dish: string; description: string }

export type ItineraryDay = {
  day_number: number
  title: string
  activities: ItineraryActivity[]
  food_recommendations: ItineraryFood[]
  travel_suggestion: string
}

export type ItineraryProposal = {
  destination: string
  overview: string
  duration_days: number
  days: ItineraryDay[]
  estimated_expenses: { category: string; label?: string; amount: number; currency: Currency; provenance: string; notes: string }[]
  estimated_total: number
  estimated_per_person: number
  daily_average: number
  travel_suggestions: string[]
  currency: Currency
  provider: string
  model: string
  generated_at: string
  disclaimer: string
  focus_day?: number | null
  estimate_assumptions?: BudgetAssumption[]
  estimate_quality?: 'rough'
  rounding_unit?: number
  estimate_precision_note?: string
  within_budget?: boolean
  over_budget?: OverBudget | null
}

export type Trip = {
  id: string
  from: string
  destination: string
  start: string
  end: string
  travellers: number
  budget: number
  style: TravelStyle
  interests: string[]
  created: string
  currency: Currency
  originCoords: Place | null
  destinationCoords: Place | null
  itinerary: ItineraryProposal | null
}
