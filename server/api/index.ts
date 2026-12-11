import { notFound } from "../utils/api-response";

/** `/api` and `/api/` themselves: the catch-all does not match the bare prefix,
 *  and they answer with the same short JSON `404`, not the HTML error page. */
export default defineEventHandler((event) => {
  throw notFound(`No such endpoint: ${event.path.split("?")[0]}`);
});
