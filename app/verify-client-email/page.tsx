import type { Metadata } from 'next';
import VerifyClientEmailClient from './VerifyClientEmailClient';

export const metadata: Metadata = {
  title: 'Verify Email | Ezattain',
  description: 'Verify your client email address',
};

export default function VerifyClientEmailPage() {
  return <VerifyClientEmailClient />;
}
