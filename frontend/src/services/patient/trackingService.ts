const API_URL = import.meta.env.VITE_API_URL

export async function getTokenStatus(tokenId: string) {
  const res = await fetch(`${API_URL}/patient/token/${tokenId}`)
  return res.json()
}

export function getQueueMessage(
  position: number,
  hospitalName: string,
  departmentName: string,
  ewt: number
): string {
  if (position > 5) return `You're in the queue. Estimated wait: ~${ewt} min.`
  if (position >= 3) return `Getting closer! Head to ${hospitalName} now.`
  if (position >= 1) return `Go to ${departmentName} reception now.`
  return "It's your turn! Enter the consultation room."
}