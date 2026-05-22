import { Suspense } from 'react';
import SignupVerifyClient from './SignupVerifyClient';

export default function Page() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center p-4">
                    <p className="text-sm text-gray-600">Loading verification...</p>
                </div>
            }
        >
            <SignupVerifyClient />
        </Suspense>
    );
}
