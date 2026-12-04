import { request } from "./request.js";

/** { stats: { live_jobs, companies, candidates, new_jobs }, popular: [{ title, positions, slug }] } */
export const getHome = () => request("/home.php");
