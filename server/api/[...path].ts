import { notFound } from "../utils/api-response";

/** Any `/api/*` path no endpoint owns: the same short JSON `404` the others
 *  answer with, not the HTML error page. Every method, so a stray `POST` is
 *  answered alike. */
export default defineEventHandler((event) => {
  throw notFound(`No such endpoint: ${event.path.split("?")[0]}`);
});
