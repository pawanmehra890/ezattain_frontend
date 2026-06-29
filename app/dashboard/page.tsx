'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  Building2,
  Users,
  BedDouble,
  Wrench,
  Crown,
  CalendarDays,
  DoorOpen,
  Smartphone,
  Sun
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';

export default function DashboardPage() {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [currentDate, setCurrentDate] = useState({ date: 'June 10, 2026', day: 'Tuesday' });

  useEffect(() => {
    setMounted(true);
    const updateDate = () => {
      const now = new Date();
      const optionsDate: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' };
      const optionsDay: Intl.DateTimeFormatOptions = { weekday: 'long' };
      setCurrentDate({
        date: now.toLocaleDateString('en-US', optionsDate),
        day: now.toLocaleDateString('en-US', optionsDay)
      });
    };
    updateDate();
  }, []);

  const welcomeName = user?.email?.split('@')[0] || 'staunchnyc';

  return (
    <div className="bg-card text-foreground p-6 rounded-2xl border border-border space-y-6 shadow-xl animate-fade-in">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
            Welcome, {welcomeName}!
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage your organization's shelter operations
          </p>
        </div>
        <div className="flex items-center gap-3 bg-muted/40 border border-border px-4 py-2 rounded-xl">
          <CalendarDays className="w-5 h-5 text-muted-foreground" />
          <div className="text-left leading-none">
            <p className="text-xs text-muted-foreground">{currentDate.day}</p>
            <p className="text-sm font-semibold text-foreground mt-0.5">{currentDate.date}</p>
          </div>
        </div>
      </div>

      {/* Subscription banner */}
      <div className="bg-muted/30 border border-border rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-foreground">Professional Plan</h3>
              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                Active
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Trial ends in 28 days • Started Jun 05, 2026
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 md:gap-10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-secondary text-muted-foreground">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Organizations</p>
              <p className="text-xs text-muted-foreground mt-0.5">1</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-secondary text-muted-foreground">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Employees</p>
              <p className="text-xs text-muted-foreground mt-0.5">0</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-secondary text-muted-foreground">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Devices</p>
              <p className="text-xs text-muted-foreground mt-0.5">3</p>
            </div>
          </div>

          <button className="px-4 py-2 border border-border hover:bg-secondary text-foreground text-sm font-medium rounded-lg transition-colors ml-auto md:ml-0">
            Manage Plan
          </button>
        </div>
      </div>

      {/* Overview stats cards grid */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Overview</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* Card 1 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <DoorOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Rooms</p>
              <p className="text-2xl font-extrabold text-foreground mt-0.5">10</p>
            </div>
          </div>
          {/* Card 2 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#ff2d78]/10 flex items-center justify-center text-[#ff2d78]">
              <BedDouble className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Beds</p>
              <p className="text-2xl font-extrabold text-foreground mt-0.5">12</p>
            </div>
          </div>
          {/* Card 3 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Clients</p>
              <p className="text-2xl font-extrabold text-foreground mt-0.5">10</p>
            </div>
          </div>
          {/* Card 4 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Employees</p>
              <p className="text-2xl font-extrabold text-foreground mt-0.5">0</p>
            </div>
          </div>
          {/* Card 5 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Devices</p>
              <p className="text-2xl font-extrabold text-foreground mt-0.5">3</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bed Occupancy and Work Orders section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bed Occupancy Card */}
        <div className="bg-muted/30 border border-border rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground mb-6">Bed Occupancy</h3>
            
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="relative w-40 h-40 flex items-center justify-center">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Occupied', value: 10 },
                          { name: 'Vacant', value: 2 },
                          { name: 'Out of Order', value: 0 }
                        ]}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={70}
                        paddingAngle={3}
                        dataKey="value"
                        stroke="none"
                      >
                        <Cell fill="#10b981" />
                        <Cell fill="#3b82f6" />
                        <Cell fill="#ef4444" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="w-32 h-32 rounded-full border-4 border-dashed border-border"></div>
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-3xl font-extrabold text-foreground">12</span>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Total Beds</span>
                </div>
              </div>

              <div className="flex-1 space-y-3.5 w-full">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    <span className="font-bold text-foreground text-base">10</span>
                    <span className="text-muted-foreground">Occupied</span>
                  </div>
                  <span className="text-foreground/80 font-semibold">83.3%</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                    <span className="font-bold text-foreground text-base">2</span>
                    <span className="text-muted-foreground">Vacant</span>
                  </div>
                  <span className="text-foreground/80 font-semibold">16.7%</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                    <span className="font-bold text-foreground text-base">0</span>
                    <span className="text-muted-foreground">Out of Order</span>
                  </div>
                  <span className="text-foreground/80 font-semibold">0%</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-6 border-t border-border mt-6">
            <div className="text-center border-r border-border pr-4">
              <p className="text-xs text-muted-foreground font-medium">Occupancy Rate</p>
              <p className="text-2xl font-extrabold text-emerald-500 mt-1">83.3%</p>
            </div>
            <div className="text-center pl-4">
              <p className="text-xs text-muted-foreground font-medium">Vacancy Rate</p>
              <p className="text-2xl font-extrabold text-blue-500 mt-1">16.7%</p>
            </div>
          </div>
        </div>

        {/* Work Orders Card */}
        <div className="bg-muted/30 border border-border rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-6">
              <Wrench className="w-5 h-5 text-muted-foreground" />
              <h3 className="text-base font-bold text-foreground">Work Orders</h3>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-foreground/80 font-medium">Total Work Orders</span>
                  <span className="font-bold text-foreground text-base">1</span>
                </div>
                <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-gray-500 rounded-full" style={{ width: '100%' }}></div>
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-foreground/80 font-medium">Pending</span>
                  <span className="font-bold text-foreground text-base">1</span>
                </div>
                <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-orange-500 rounded-full" style={{ width: '100%' }}></div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-foreground/80 font-medium">In Progress</span>
                  <span className="font-bold text-foreground text-base">0</span>
                </div>
                <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: '0%' }}></div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-foreground/80 font-medium">Completed</span>
                  <span className="font-bold text-foreground text-base">0</span>
                </div>
                <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: '0%' }}></div>
                </div>
              </div>
            </div>
          </div>
          <div className="pt-6 border-t border-border mt-6 flex items-center justify-between text-xs text-muted-foreground">
            <span>Active Tasks Breakdown</span>
            <span className="text-orange-400 font-semibold">1 Action Required</span>
          </div>
        </div>
      </div>

      {/* Attendance and Weather section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance (This Week) Card */}
        <div className="bg-muted/30 border border-border rounded-2xl p-6 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h3 className="text-base font-bold text-foreground">Attendance (This Week)</h3>
            <div className="flex items-center gap-6">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Total Attendance</p>
                <p className="text-xl font-bold text-foreground mt-0.5">153</p>
              </div>
              <div className="border-l border-border pl-6">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Today's Attendance</p>
                <p className="text-xl font-bold text-foreground mt-0.5">0</p>
              </div>
            </div>
          </div>

          <div className="w-full h-52">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={[
                  { day: 'Jun 4', count: 12 },
                  { day: 'Jun 5', count: 2 },
                  { day: 'Jun 6', count: 5 },
                  { day: 'Jun 7', count: 8 },
                  { day: 'Jun 8', count: 2 },
                  { day: 'Jun 9', count: 90 },
                  { day: 'Jun 10', count: 0 },
                ]} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="attendanceColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ff2d78" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#ff2d78" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--tw-border)" vertical={false} />
                  <XAxis 
                    dataKey="day" 
                    stroke="var(--tw-muted-foreground)" 
                    fontSize={11} 
                    tickLine={false} 
                    axisLine={false}
                    dy={10}
                  />
                  <YAxis 
                    stroke="var(--tw-muted-foreground)" 
                    fontSize={11} 
                    tickLine={false} 
                    axisLine={false}
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--tw-card)',
                      borderColor: 'var(--tw-border)',
                      borderRadius: '8px',
                      color: 'var(--tw-fg)',
                    }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="count" 
                    stroke="#ff2d78" 
                    strokeWidth={2} 
                    fillOpacity={1} 
                    fill="url(#attendanceColor)" 
                    dot={{ r: 4, stroke: '#ff2d78', strokeWidth: 2, fill: 'var(--tw-card)' }}
                    activeDot={{ r: 6, stroke: '#ff2d78', strokeWidth: 2, fill: 'var(--tw-fg)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full bg-secondary animate-pulse rounded-xl"></div>
            )}
          </div>
        </div>

        {/* Weather Card */}
        <div className="bg-muted/30 border border-border rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground">Weather</h3>
            <div className="mt-4">
              <p className="text-sm font-semibold text-foreground">New York, NY</p>
              <p className="text-xs text-muted-foreground mt-0.5">Primary Shelter</p>
            </div>

            <div className="flex items-center gap-4 mt-6">
              <div className="relative">
                <div className="absolute inset-0 bg-yellow-500/20 rounded-full blur-md animate-pulse"></div>
                <Sun 
                  className="w-12 h-12 text-yellow-500 relative z-10" 
                  style={{ animation: 'spin 12s linear infinite' }}
                />
              </div>
              <div>
                <p className="text-4xl font-extrabold text-foreground tracking-tight">70°F</p>
                <p className="text-sm text-muted-foreground mt-0.5 font-medium">Clear</p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-border mt-6 flex items-center justify-between text-xs text-muted-foreground">
            <span>Wind 15 mph</span>
            <span>•</span>
            <span>Humidity 60%</span>
          </div>
        </div>
      </div>

      {/* Quick Actions section */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-foreground">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 hover:bg-muted/60 hover:border-primary/50 transition-all duration-200 cursor-pointer flex items-center gap-4 group">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-foreground text-base">My Shelters</h4>
              <p className="text-xs text-muted-foreground mt-1">Manage shelter facilities</p>
            </div>
          </div>

          {/* Card 2 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 hover:bg-muted/60 hover:border-primary/50 transition-all duration-200 cursor-pointer flex items-center gap-4 group">
            <div className="w-12 h-12 rounded-xl bg-[#ff2d78]/10 flex items-center justify-center text-[#ff2d78] group-hover:scale-110 transition-transform">
              <BedDouble className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-foreground text-base">Rooms & Beds</h4>
              <p className="text-xs text-muted-foreground mt-1">Room & bed availability</p>
            </div>
          </div>

          {/* Card 3 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 hover:bg-muted/60 hover:border-primary/50 transition-all duration-200 cursor-pointer flex items-center gap-4 group">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-foreground text-base">Clients</h4>
              <p className="text-xs text-muted-foreground mt-1">Manage client records</p>
            </div>
          </div>

          {/* Card 4 */}
          <div className="bg-muted/30 border border-border rounded-2xl p-5 hover:bg-muted/60 hover:border-primary/50 transition-all duration-200 cursor-pointer flex items-center gap-4 group">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-foreground text-base">Work Orders</h4>
              <p className="text-xs text-muted-foreground mt-1">Maintenance requests</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
