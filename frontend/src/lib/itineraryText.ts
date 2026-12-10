import type { ItineraryProposal } from '../types/travel'

/** Build a plain text copy of a plan. It uses only data already shown in the app. */
export function itineraryToText(proposal: ItineraryProposal): string {
  const lines: string[] = []
  lines.push(`${proposal.destination} — ${proposal.duration_days} day(s)`)
  lines.push(`Made with ${proposal.provider}. AI suggestions. Check opening times and local facts before you travel.`)
  lines.push('')
  lines.push(proposal.overview)
  lines.push('')
  for (const day of proposal.days) {
    lines.push(`Day ${day.day_number}: ${day.title}`)
    for (const activity of day.activities) {
      lines.push(`- ${activity.time_of_day} · ${activity.title} (${activity.duration_minutes} min) — ${activity.description}`)
    }
    for (const food of day.food_recommendations) {
      lines.push(`- Food to try: ${food.dish} — ${food.description}`)
    }
    if (day.travel_suggestion) lines.push(`- Getting around: ${day.travel_suggestion}`)
    lines.push('')
  }
  if (proposal.travel_suggestions.length) {
    lines.push('Suggestions:')
    for (const tip of proposal.travel_suggestions) lines.push(`- ${tip}`)
    lines.push('')
  }
  lines.push(`Rough estimate: ${proposal.estimated_total} ${proposal.currency}. Not a live price.`)
  return lines.join('\n')
}
