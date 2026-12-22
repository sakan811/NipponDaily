/** What the whole-page error card says for a status: a page that is not there,
 *  or a failure that is ours. */
export function errorCopy(status: number): { title: string; text: string } {
  return status === 404
    ? {
        title: "Page Not Found",
        text: "The page or resource you are looking for does not exist or has been moved.",
      }
    : {
        title: "Unable to Load This Page",
        text: "Something went wrong while making this page. This is usually temporary.",
      };
}
