export function formatTokenCode(code: string): string {
  return code.toUpperCase()
}

export function getTokenTypeLabel(type: string): string {
  switch (type) {
    case 'emergency': return 'EMERGENCY'
    case 'scheduled': return 'Scheduled'
    case 'walkin': return 'Walk-in'
    default: return type
  }
}

export function getTokenTypeColor(type: string): string {
  switch (type) {
    case 'emergency': return '#D32F2F'
    case 'scheduled': return '#1A73E8'
    case 'walkin': return '#2E7D32'
    default: return '#666'
  }
}

export function getStatusLabel(status: string): string {
  switch (status) {
    case 'waiting': return 'Waiting'
    case 'called': return 'Called'
    case 'in_consultation': return 'In Consultation'
    case 'consulted': return 'Completed'
    case 'no_show': return 'No Show'
    case 'cancelled': return 'Cancelled'
    case 'expired': return 'Expired'
    default: return status
  }
}