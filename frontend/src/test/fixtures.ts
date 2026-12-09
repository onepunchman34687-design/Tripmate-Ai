import type { BudgetEstimate, ItineraryProposal, TripDraft } from '../types/travel'

export function estimateFixture(overrides: Partial<BudgetEstimate> = {}): BudgetEstimate {
  return {
    currency: 'INR',
    total: 18000,
    per_person: 9000,
    daily_average: 6000,
    budget: 30000,
    remaining: 12000,
    utilization_percent: 60,
    within_budget: true,
    categories: [
      { category: 'transport', label: 'Transport allowance', amount: 3500, provenance: 'estimated', basis: 'per traveller', quantity: 2 },
      { category: 'accommodation', label: 'Accommodation', amount: 5000, provenance: 'estimated', basis: 'per day', quantity: 3 },
      { category: 'food', label: 'Food', amount: 4500, provenance: 'estimated', basis: 'per traveller per day', quantity: 6 },
      { category: 'local_and_activities', label: 'Local travel and activities', amount: 3500, provenance: 'estimated', basis: 'per traveller per day', quantity: 6 },
      { category: 'emergency_reserve', label: 'Emergency reserve', amount: 1500, provenance: 'estimated', basis: '10% of subtotal', quantity: null },
    ],
    assumptions: [
      { key: 'currency', label: 'Currency', value: 'INR' },
      { key: 'duration', label: 'Trip length', value: '3 days' },
      { key: 'travellers', label: 'Travellers', value: '2' },
      { key: 'style', label: 'Travel style', value: 'Balanced (factor 1.00)' },
      { key: 'prices', label: 'Price source', value: 'Planning baselines only. No provider price, availability, or booking data.' },
      { key: 'rounding', label: 'Rounding', value: 'Rounded to the nearest 500 INR.' },
    ],
    estimate_quality: 'rough',
    rounding_unit: 500,
    precision_note: 'Rounded to the nearest 500 INR.',
    over_budget: null,
    source: 'TripMate rough planning baseline; not a live quote',
    disclaimer: 'Rough planning estimate only. TripMate did not check prices, availability, or booking terms with any provider.',
    optimization: [],
    as_of: '2026-12-09T00:00:00+00:00',
    ...overrides,
  }
}

export function proposalFixture(overrides: Partial<ItineraryProposal> = {}): ItineraryProposal {
  return {
    destination: 'Goa',
    overview: 'A relaxed plan with suggestions to verify before travel.',
    duration_days: 2,
    days: [
      {
        day_number: 1,
        title: 'Coast and old town',
        activities: [
          { time_of_day: 'morning', title: 'Beach walk', description: 'Take an unhurried walk along a public beach.', duration_minutes: 90 },
          { time_of_day: 'evening', title: 'Market visit', description: 'Visit a local market and check its opening hours.', duration_minutes: 60 },
        ],
        food_recommendations: [{ dish: 'Goan thali', description: 'Try a regional meal and check dietary needs.' }],
        travel_suggestion: 'Confirm local transport options before you travel.',
      },
      {
        day_number: 2,
        title: 'Slow day',
        activities: [{ time_of_day: 'afternoon', title: 'Village walk', description: 'Walk through a village with a local guide.', duration_minutes: 120 }],
        food_recommendations: [{ dish: 'Poi bread', description: 'Try a local bakery item.' }],
        travel_suggestion: 'Check opening hours and local guidance first.',
      },
    ],
    estimated_expenses: [
      { category: 'transport', label: 'Transport allowance', amount: 2500, currency: 'INR', provenance: 'estimated', notes: 'TripMate baseline' },
    ],
    estimated_total: 12000,
    estimated_per_person: 6000,
    daily_average: 6000,
    travel_suggestions: ['Keep plans flexible and verify current local guidance.'],
    currency: 'INR',
    provider: 'Mock',
    model: 'mock-model',
    generated_at: '2026-12-09T10:00:00+00:00',
    disclaimer: 'AI-generated travel suggestions, not verified facts. Expenses are rough planning estimates.',
    ...overrides,
  }
}

export function draftFixture(overrides: Partial<TripDraft> = {}): TripDraft {
  return {
    from: 'Pune',
    destination: 'Jaipur',
    start: '2027-01-10',
    end: '2027-01-13',
    travellers: 2,
    budget: 30000,
    style: 'Balanced',
    interests: 'Food, culture',
    currency: 'INR',
    originCoords: { name: 'Pune', label: 'Pune, India', latitude: 18.52, longitude: 73.85 },
    destinationCoords: { name: 'Jaipur', label: 'Jaipur, India', latitude: 26.91, longitude: 75.79 },
    ...overrides,
  }
}
