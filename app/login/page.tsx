export const dynamic = "force-dynamic";
export const revalidate = 0;

import LoginAuthGuard from "./LoginAuthGuard";
import LoginPageClient from "./LoginPageClient";

export default function Page() {
    return (
        <LoginAuthGuard>
            <LoginPageClient />
        </LoginAuthGuard>
    );
}