import { api } from './client';
import type { Delivery, User } from '../types/api';

export function requestOtp(phone: string) {
  return api.post<{ sent: true }>('/auth/otp/request', { phone });
}

export function verifyOtp(phone: string, code: string) {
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

export function getMyDeliveries() {
  return api.get<Delivery[]>('/riders/me/deliveries');
}

export function pickupDelivery(orderId: string) {
  return api.post(`/deliveries/${orderId}/pickup`);
}

export function deliverOrder(orderId: string, otp: string) {
  return api.post(`/deliveries/${orderId}/deliver`, { otp });
}
