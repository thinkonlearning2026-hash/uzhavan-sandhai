import React from 'react';
import { LegalDocument } from '../../components/LegalDocument';
import { useTheme } from '../../constants/theme';

// Apple's App Store and Google Play both require a privacy policy link
// before they'll list an app that collects personal data, location, or
// sends push notifications -- this one does all three, so this page (or
// a hosted equivalent URL) is needed for submission, not just nice to have.
export default function PrivacyScreen() {
  useTheme();
  return (
    <LegalDocument
        updatedLabel="Last updated: 25 December 2026"
        sections={[
          {
            heading: '1. What we collect',
            body: 'Your phone number (for login), name and email if you provide them, delivery addresses, order history, and — if you allow it — your location, to find your nearest store and show your delivery address accurately.',
          },
          {
            heading: '2. Push notifications',
            body: 'If you allow notifications, we send you updates about your own orders (confirmed, packed, out for delivery, delivered) and, occasionally, offers from the store. You can turn these off in your phone’s notification settings at any time.',
          },
          {
            heading: '3. How we use your information',
            body: 'To process and deliver your orders, contact you about an order, show you relevant offers, and improve the app. We do not sell your personal information to third parties.',
          },
          {
            heading: '4. Who we share it with',
            body: 'Delivery riders see your name, phone number and address so they can complete your delivery. Google (Firebase) receives your phone number to send your login code by SMS. Payment details for online payments are handled by our payment gateway provider, not stored by us.',
          },
          {
            heading: '5. Data storage and security',
            body: 'Your data is stored on our servers with reasonable technical safeguards. No method of transmission or storage is 100% secure, but we take reasonable steps to protect your information.',
          },
          {
            heading: '6. Your choices',
            body: 'You can update your name and email in the app, remove saved addresses, and delete your account from the Account page. Past bills are kept for the shop’s accounts, without your name or phone number.',
          },
          {
            heading: '7. Children',
            body: 'This app is not directed at children under 18. Please do not use it if you are under 18 without a parent or guardian placing the order.',
          },
          {
            heading: '8. Changes to this policy',
            body: 'We may update this policy from time to time. Continued use of the app after a change means you accept the updated policy.',
          },
          {
            heading: '9. Contact us',
            body: 'For any privacy questions, reach us at the store contact number shown in the app, or visit Ulavan Santhai, Dindigul in person.',
          },
      ]}
    />
  );
}
