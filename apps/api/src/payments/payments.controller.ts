import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { RazorpayService } from './razorpay.service';
import { confirmRazorpayPayment } from './confirm-payment';
import { ConfirmPaymentDto } from './dto';

@Controller('payments')
export class PaymentsController {
  constructor(
    private prisma: PrismaService,
    private razorpay: RazorpayService,
  ) {}

  // Called by the frontend right after Razorpay Checkout.js reports
  // success, so the order can flip to CONFIRMED immediately rather than
  // wait on the webhook. The webhook still runs independently and is the
  // source of truth / fallback if this call never arrives (app closed, etc).
  @Post('razorpay/confirm')
  @HttpCode(200)
  confirm(@Body() dto: ConfirmPaymentDto) {
    const ok = this.razorpay.verifyCheckoutSignature(
      dto.razorpayOrderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );
    if (!ok) throw new BadRequestException('Payment signature could not be verified');
    return confirmRazorpayPayment(this.prisma, dto.razorpayOrderId, dto.razorpayPaymentId);
  }

  // Razorpay's server-to-server webhook. Configure this URL (/api/payments/razorpay/webhook)
  // and RAZORPAY_WEBHOOK_SECRET in the Razorpay dashboard once keys are set up.
  @Post('razorpay/webhook')
  @HttpCode(200)
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string | undefined,
  ) {
    if (!req.rawBody || !this.razorpay.verifyWebhookSignature(req.rawBody, signature)) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const event = JSON.parse(req.rawBody.toString('utf8'));
    const payment = event?.payload?.payment?.entity;

    if (event.event === 'payment.captured' && payment?.order_id && payment?.id) {
      await confirmRazorpayPayment(this.prisma, payment.order_id, payment.id);
    }
    if (event.event === 'payment.failed' && payment?.order_id) {
      await this.prisma.payment.updateMany({
        where: { razorpayOrderId: payment.order_id },
        data: { status: 'FAILED' },
      });
    }

    return { received: true };
  }
}
