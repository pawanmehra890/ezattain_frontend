import LoginAuthGuard from "./LoginAuthGuard";
import LoginPageClient from "./LoginPageClient";

export default function Page() {
    return (
        <LoginAuthGuard>
            <LoginPageClient />
        </LoginAuthGuard>
    );
}