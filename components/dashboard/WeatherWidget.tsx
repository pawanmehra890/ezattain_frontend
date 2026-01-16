'use client';

import { Cloud, CloudRain, Sun, Wind } from 'lucide-react';

export function WeatherWidget() {
  return (
    <div className="bg-linear-to-br from-primary to-chart-4 rounded-xl p-6 shadow-sm border border-transparent text-white">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">Today's Weather</h3>
          <p className="text-white/80 text-sm mt-1">San Francisco, CA</p>
        </div>
        <Sun className="w-10 h-10 text-yellow-300" />
      </div>
      
      <div className="flex items-end gap-2 mb-4">
        <span className="text-5xl font-bold">72°</span>
        <span className="text-2xl text-white/80 mb-1">F</span>
      </div>
      
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/20">
        <div className="flex items-center gap-2">
          <Wind className="w-4 h-4 text-white/80" />
          <div>
            <p className="text-xs text-white/60">Wind</p>
            <p className="text-sm font-semibold">12 mph</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <CloudRain className="w-4 h-4 text-white/80" />
          <div>
            <p className="text-xs text-white/60">Humidity</p>
            <p className="text-sm font-semibold">65%</p>
          </div>
        </div>
      </div>
    </div>
  );
}
