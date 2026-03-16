'use client';

import { UserCheck, UserX, Wrench, AlertCircle } from 'lucide-react';

export function RecentActivity() {
    const activities = [
        {
            id: 1,
            type: 'check-in',
            title: 'John Doe checked in',
            time: '5 min ago',
            icon: UserCheck,
            iconColor: 'text-success',
            bgColor: 'bg-success/10',
        },
        {
            id: 2,
            type: 'check-out',
            title: 'Jane Smith checked out',
            time: '15 min ago',
            icon: UserX,
            iconColor: 'text-warning',
            bgColor: 'bg-warning/10',
        },
        {
            id: 3,
            type: 'work-order',
            title: 'New work order: Room 204',
            time: '1 hour ago',
            icon: Wrench,
            iconColor: 'text-chart-3',
            bgColor: 'bg-chart-3/10',
        },
        {
            id: 4,
            type: 'alert',
            title: 'Low inventory alert',
            time: '2 hours ago',
            icon: AlertCircle,
            iconColor: 'text-destructive',
            bgColor: 'bg-destructive/10',
        },
        {
            id: 5,
            type: 'check-in',
            title: 'Mike Johnson checked in',
            time: '3 hours ago',
            icon: UserCheck,
            iconColor: 'text-success',
            bgColor: 'bg-success/10',
        },
    ];

    return (
        <div className="bg-card rounded-xl p-6 shadow-sm border border-border">
            <h3 className="text-lg font-semibold text-card-foreground mb-4">Recent Activity</h3>
            <div className="space-y-3">
                {activities.map((activity) => (
                    <div key={activity.id} className="flex items-start gap-3 group">
                        <div className={`p-2 rounded-lg ${activity.bgColor} ${activity.iconColor}`}>
                            <activity.icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-card-foreground group-hover:text-primary transition-colors cursor-pointer">
                                {activity.title}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">{activity.time}</p>
                        </div>
                    </div>
                ))}
            </div>
            <button className="w-full mt-4 py-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors cursor-pointer">
                View all activity →
            </button>
        </div>
    );
}
