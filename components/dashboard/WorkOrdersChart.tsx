'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

interface WorkOrdersChartProps {
  pending?: number;
  inProgress?: number;
  completed?: number;
  cancelled?: number;
}

export function WorkOrdersChart({ 
  pending = 0, 
  inProgress = 0, 
  completed = 0, 
  cancelled = 0 
}: WorkOrdersChartProps) {
  const data = [
    { name: "Pending", value: pending, color: "hsl(38, 92%, 50%)" }, // yellow/warning
    { name: "In Progress", value: inProgress, color: "hsl(217, 91%, 50%)" }, // blue/primary
    { name: "Completed", value: completed, color: "hsl(142, 76%, 36%)" }, // green/success
    { name: "Cancelled", value: cancelled, color: "hsl(0, 84%, 60%)" }, // red/destructive
  ];

  // Calculate total for display
  const total = pending + inProgress + completed + cancelled;

  return (
    <div className="bg-linear-to-br from-card to-secondary rounded-xl p-6 shadow-sm border border-border">
      <h3 className="text-lg font-semibold text-card-foreground mb-4">Work Orders</h3>
      {total === 0 ? (
        <div className="h-64 flex items-center justify-center">
          <p className="text-muted-foreground">No work orders available</p>
        </div>
      ) : (
        <>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => <span className="text-sm text-card-foreground">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 text-center">
            {data.map((item) => (
              <div key={item.name}>
                <p className="text-2xl font-bold text-card-foreground">{item.value}</p>
                <p className="text-xs text-muted-foreground">{item.name}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
