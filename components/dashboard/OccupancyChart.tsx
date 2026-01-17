'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

interface OccupancyChartProps {
  occupied?: number;
  available?: number;
  outOfOrder?: number;
}

export function OccupancyChart({ occupied = 0, available = 0, outOfOrder = 0 }: OccupancyChartProps) {
  const data = [
    { name: "Occupied", value: occupied, color: "hsl(217, 91%, 50%)" },
    { name: "Vacant", value: available, color: "hsl(142, 76%, 36%)" },
    { name: "Out of Order", value: outOfOrder, color: "hsl(0, 84%, 60%)" },
  ];

  // Calculate total for display
  const total = occupied + available + outOfOrder;

  return (
    <div className="bg-linear-to-br from-card to-secondary rounded-xl p-6 shadow-sm border border-border">
      <h3 className="text-lg font-semibold text-card-foreground mb-4">Bed Occupancy</h3>
      {total === 0 ? (
        <div className="h-64 flex items-center justify-center">
          <p className="text-muted-foreground">No bed data available</p>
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
          <div className="mt-4 grid grid-cols-3 gap-4 text-center">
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
