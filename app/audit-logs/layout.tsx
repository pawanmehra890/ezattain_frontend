import DashboardLayout from '@/components/DashboardLayout';

export default function AuditLogsLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <DashboardLayout>{children}</DashboardLayout>;
}
