import { request } from "./request.js";

/** Только для соискателя → { has_preferences, items: [Job + match_percent, matched_skills] } */
export const getRecommendations = (limit = 3) => request("/recommendations.php", { params: { limit } });
