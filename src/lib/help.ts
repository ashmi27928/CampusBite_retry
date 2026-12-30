import type { HelpRequest } from '@/types/database'

export const helpTopics: Record<HelpRequest['topic'], string> = {
  order: 'A problem with an order',
  food: 'Food quality or safety',
  account: 'My account',
  app: 'The app isn’t working',
  data: 'My private data',
  other: 'Something else',
}
