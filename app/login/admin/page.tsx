export const dynamic = "force-dynamic";
export const revalidate = 0;

import LoginAuthGuard from "../LoginAuthGuard";
import AdminLoginPageClient from "./AdminLoginPageClient";

export default function Page() {
    return (
        <LoginAuthGuard>
            <AdminLoginPageClient />
        </LoginAuthGuard>
    );
}
