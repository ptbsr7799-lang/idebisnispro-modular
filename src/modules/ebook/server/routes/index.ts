export { GET as listEbooks } from "./catalog";
export { POST as trackEbookEvent } from "./[slug]/events";
export { GET as getEbookReviews, POST as createEbookReview } from "./[slug]/reviews";
export { POST as recordEbookView } from "./[slug]/view";
