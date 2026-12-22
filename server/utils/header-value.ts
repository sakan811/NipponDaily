/** One header value as a string: the values of a repeated header joined with
 *  `, `, or `undefined` when the header is absent. */
export const headerValue = (
  value: string | string[] | undefined,
): string | undefined => (Array.isArray(value) ? value.join(", ") : value);
