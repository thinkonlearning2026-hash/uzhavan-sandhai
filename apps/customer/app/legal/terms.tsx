import React from 'react';
import { LegalDocument } from '../../components/LegalDocument';
import { useTheme } from '../../constants/theme';

export default function TermsScreen() {
  useTheme();
  return (
    <LegalDocument
        updatedLabel="Last updated: 19 October 2026"
        sections={[
          {
            heading: '1. About these Terms',
            body: 'These Terms & Conditions govern your use of the Ulavan Santhai app to browse and order groceries for delivery from Ulavan Santhai, Dindigul. By creating an account or placing an order, you agree to these terms.',
          },
          {
            heading: '2. Accounts and OTP login',
            body: 'You sign in with your mobile number using a one-time code. You are responsible for keeping your phone and account secure, and for the accuracy of the name, address and contact details you provide.',
          },
          {
            heading: '3. Orders, pricing and availability',
            body: 'Prices are shown at the time of ordering and may change for future orders. Weighed items (fruits, vegetables) are billed on the actual weight packed, which may vary slightly from what you selected. Items may occasionally be unavailable after ordering; we will contact you if a substitution or refund is needed.',
          },
          {
            heading: '4. Delivery',
            body: 'We deliver within our serviceable area around Dindigul. Delivery times shown are estimates, not guarantees, and can be affected by weather, traffic or order volume. A delivery OTP must be shared with the rider to confirm receipt of your order.',
          },
          {
            heading: '5. Payments',
            body: 'We accept Cash on Delivery and online payment via UPI/cards where available. For Cash on Delivery orders, payment is collected by the rider at the time of delivery, either in cash or via UPI.',
          },
          {
            heading: '6. Cancellations, returns and refunds',
            body: 'Orders can be cancelled before they are packed. Once delivered, quality issues (damaged, spoiled or incorrect items) should be reported promptly so we can arrange a replacement or refund.',
          },
          {
            heading: '7. Coupons and offers',
            body: 'Coupon codes are subject to the minimum order value, validity period and usage limits shown at checkout, and may be withdrawn or changed at any time without notice.',
          },
          {
            heading: '8. Limitation of liability',
            body: 'We aim to provide accurate product information and timely delivery, but we are not liable for indirect losses arising from delays, substitutions, or unavailability of items beyond our reasonable control.',
          },
          {
            heading: '9. Changes to these Terms',
            body: 'We may update these Terms from time to time. Continued use of the app after a change means you accept the updated Terms.',
          },
          {
            heading: '10. Contact us',
            body: 'For any questions about these Terms, reach us at the store contact number shown in the app, or visit Ulavan Santhai, Dindigul in person.',
          },
      ]}
    />
  );
}
