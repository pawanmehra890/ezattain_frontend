import type { Metadata } from 'next';
import ActivatePageClient from './ActivatePageClient';

export const metadata: Metadata = {
    title: 'Activate Account | Ezattain',
    description: 'Complete your company account activation',
};

export default function ActivatePage() {
    return <ActivatePageClient />;
}
