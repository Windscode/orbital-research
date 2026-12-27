import type { ResearchMedia } from '../media'

// Older collections use date or observationDate for acquisition.
// verifiedOn is a review timestamp and is never a substitute for either.
export const exposure = (item: ResearchMedia) => item.capturedOn ?? item.observationDate ?? item.date
export const publication = (item: ResearchMedia) => item.publishedOn ?? item.releaseDate
