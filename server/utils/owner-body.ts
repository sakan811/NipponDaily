import type { H3Event } from "h3";
import type { z } from "zod";
import { badRequest } from "./api-response";

/** The JSON body of an owner's answer, or a `400`. Only JSON is read: another
 *  site cannot send that with the owner's sign-in without asking first, and is
 *  never told yes. */
export async function readJson<S extends z.ZodTypeAny>(
  event: H3Event,
  schema: S,
  expected: string,
): Promise<z.output<S>> {
  const type = getRequestHeader(event, "content-type") ?? "";
  if (!/^application\/json\b/i.test(type)) throw badRequest("Send JSON.");
  const parsed = schema.safeParse(await readBody(event));
  if (!parsed.success) throw badRequest(expected);
  return parsed.data;
}
