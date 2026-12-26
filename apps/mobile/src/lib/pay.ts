import * as WebBrowser from 'expo-web-browser';
import { api, type PaymentInit } from './api';

/**
 * Runs a Paystack checkout in the system browser, then polls the verify
 * endpoint until the payment settles (or times out). Works for both live
 * Paystack (authorizationUrl) and mock mode (instant verify).
 */
export async function runPayment(
  init: PaymentInit,
  verify: (reference: string) => Promise<{ status: string; boardId?: number }>,
  opts: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<{ status: string; boardId?: number; cancelled?: boolean }> {
  const { timeoutMs = 120_000, intervalMs = 3000 } = opts;

  if (init.authorizationUrl) {
    // Open checkout; user completes payment in browser, then returns to the app.
    await WebBrowser.openBrowserAsync(init.authorizationUrl);
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const result = await verify(init.reference);
      if (result.status === 'paid') return result;
      if (result.status === 'failed') return { ...result, status: 'failed' };
    } catch {
      // network hiccup — keep polling
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return { status: 'pending' };
}

export async function payListing(board: Parameters<typeof api.initializeListingPayment>[0]) {
  const init = await api.initializeListingPayment(board);
  return runPayment(init, api.verifyPayment);
}

export async function payBooking(id: number) {
  const init = await api.payBooking(id);
  return runPayment(init, api.verifyBookingPayment);
}
