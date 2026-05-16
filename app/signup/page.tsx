import type { Metadata } from 'next';
import SignupPageClient from './SignupPageClient';

export const metadata: Metadata = {
    title: 'Sign Up | Ezattain',
    description: 'Create your company account on Ezattain',
};

export default function SignupPage() {
    return <SignupPageClient />;
}
