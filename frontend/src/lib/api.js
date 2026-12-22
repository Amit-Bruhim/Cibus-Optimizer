// HTTP client for the contract in docs/API.md (v3). Every response is {success, data} or {success:false, error}.
import { COPY, REQUEST_TIMEOUT_MS } from "./copy.js";

export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5001").replace(/\/+$/, "");

/** An error whose message is Hebrew text that can be shown to the user as is. */
export class ApiError extends Error {}

async function request(path, { body, signal } = {}) {
  // Our own timeout (M3 #20), combined with the caller's signal (reset / new input aborts the request).
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => timeout.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const res = await fetch(API_URL + path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeout.signal,
    });
    let json = null;
    try { json = await res.json(); } catch { /* not JSON: handled below */ }
    if (res.ok && json?.success === true) return json.data;
    // 400/404 carry Hebrew `error` text from PRODUCT.md section 7; show it as is.
    throw new ApiError(typeof json?.error === "string" && json.error ? json.error : COPY.errServer);
  } catch (err) {
    if (signal?.aborted) throw err; // cancelled by the caller: not a user-facing failure
    if (err instanceof ApiError) throw err;
    throw new ApiError(COPY.errServer); // network failure, CORS, or our 90 s timeout
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Wake the Render backend. Fire and forget: only the request matters, failures are ignored. */
export function pingHealth() {
  fetch(API_URL + "/health").catch(() => {});
}

/** @returns {Promise<Array<{id, name, subtitle, icon, color, cards}>>} in display order */
export function getBrands({ signal } = {}) {
  return request("/brands", { signal });
}

/** @returns {Promise<{status: "ok"|"below_minimum", brand, amount, cards: {value, count}[], used, wasted, numCards, minCard}>} */
export function optimize(brand, amount, { signal } = {}) {
  return request("/optimize", { body: { brand, amount }, signal });
}
