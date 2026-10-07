import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import Razorpay from 'razorpay';

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
}

// Thin wrapper around the Razorpay SDK. When RAZORPAY_KEY_ID/SECRET aren't
// set (e.g. local dev before KYC is done), createOrder() returns null
// instead of throwing, so the rest of the app keeps working and online
// orders are simply created without a payment gateway attached yet.
@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private readonly client: Razorpay | null;

  constructor(private config: ConfigService) {
    const keyId = this.config.get<string>('RAZORPAY_KEY_ID');
    const keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET');
    if (keyId && keySecret) {
      this.client = new Razorpay({ key_id: keyId, key_secret: keySecret });
    } else {
      this.client = null;
      this.logger.warn('RAZORPAY_KEY_ID/SECRET not set — online card/UPI payments are disabled');
    }
  }

  get publicKeyId(): string | undefined {
    return this.config.get<string>('RAZORPAY_KEY_ID');
  }

  async createOrder(amountPaise: number, receipt: string): Promise<RazorpayOrder | null> {
    if (!this.client) return null;
    const order = await this.client.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
    });
    return { id: order.id, amount: Number(order.amount), currency: order.currency };
  }

  // Used to verify Razorpay's server-to-server webhook calls.
  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!secret || !signature) return false;
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    return safeCompare(expected, signature);
  }

  // Used to verify the signature Razorpay Checkout.js returns to the
  // frontend after a successful payment, before trusting it client-side.
  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
    const secret = this.config.get<string>('RAZORPAY_KEY_SECRET') ?? '';
    const expected = createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    return safeCompare(expected, signature);
  }
}

function safeCompare(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
