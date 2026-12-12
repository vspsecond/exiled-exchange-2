/** A search the app refuses to send until the trade site's limit allows it. */
export class RateLimitWaitError extends Error {
  constructor(readonly seconds: number) {
    super(`Retry after ${seconds} seconds`);
    this.name = "RateLimitWaitError";
  }
}
