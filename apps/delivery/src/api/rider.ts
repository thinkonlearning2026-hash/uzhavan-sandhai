import { api } from './client';
import { confirmFirebaseCode, sendFirebaseCode } from '../lib/firebase-login';
import type { Delivery, User } from '../types/api';

let viaFirebase = false;

export async function requestOtp(phone: string): Promise<{ devCode?: string }> {
  const { firebase } = await api.get<{ firebase: object | null }>('/auth/login-method');
  viaFirebase = !!firebase;
  if (firebase) {
    await sendFirebaseCode(phone);
    return {};
  }
  // devCode is only ever present outside production (no real SMS provider
  // is wired in yet) — see AuthService.requestOtp.
  return api.post<{ sent: true; devCode?: string }>('/auth/otp/request', { phone });
}

export async function verifyOtp(phone: string, code: string) {
  if (viaFirebase) {
    const idToken = await confirmFirebaseCode(phone, code);
    return api.post<{ token: string; user: User }>('/auth/firebase', { idToken });
  }
  return api.post<{ token: string; user: User }>('/auth/otp/verify', { phone, code });
}

export function getMe() {
  return api.get<User>('/auth/me');
}

export function updateMe(dto: { name?: string; email?: string }) {
  return api.patch<User>('/auth/me', dto);
}

export function setOnline(dto: { online: boolean; lat?: number; lng?: number }) {
  return api.patch<{ isOnline: boolean }>('/riders/me/online', dto);
}

// Current rider status — used to restore the online/offline toggle after
// a reload or re-login instead of always starting back at "offline".
export function getMyRiderStatus() {
  return api.get<{ isOnline: boolean; lat: number | null; lng: number | null }>('/riders/me');
}

export function getMyDeliveries() {
  return api.get<Delivery[]>('/riders/me/deliveries');
}

export function getMyHistory() {
  return api.get<Delivery[]>('/riders/me/history');
}

// Deliveries finished today and what was collected at the door, in paise.
export interface TodaySummary {
  delivered: number;
  cash: number;
  upi: number;
}

export function getMyToday() {
  return api.get<TodaySummary>('/riders/me/today');
}

export function registerPushToken(pushToken: string) {
  return api.patch('/riders/me/push-token', { pushToken });
}

export function pickupDelivery(orderId: string) {
  return api.post(`/deliveries/${orderId}/pickup`);
}

// collectedVia only matters for a COD order — the API requires it in that
// case (cash or UPI/GPay actually collected at the door) and ignores it
// otherwise.
export function deliverOrder(orderId: string, otp: string, collectedVia?: 'CASH' | 'UPI') {
  return api.post(`/deliveries/${orderId}/deliver`, { otp, collectedVia });
}
