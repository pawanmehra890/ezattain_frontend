'use client';

import React, { useState, useMemo } from 'react';
import * as LucideIcons from 'lucide-react';
import { Search } from 'lucide-react';

interface IconPickerProps {
  value: string;
  onChange: (iconName: string) => void;
}

// Curated list of common icons for menus
const COMMON_ICONS = [
  'LayoutDashboard', 'Building2', 'Building', 'Users', 'ShieldCheck',
  'UserCheck', 'Bed', 'BedDouble', 'ClipboardCheck', 'FileText',
  'Utensils', 'Wrench', 'Tag', 'Mail', 'Cpu', 'Package', 'Megaphone',
  'BarChart', 'CalendarDays', 'Clock', 'Settings', 'RefreshCw',
  'CreditCard', 'List', 'Activity', 'AlertCircle', 'Bell',
  'Book', 'Briefcase', 'Camera', 'CheckSquare', 'ChevronRight',
  'ChevronDown', 'Coffee', 'Compass', 'Database', 'Edit',
  'Eye', 'Folder', 'Globe', 'Heart', 'Home', 'Image',
  'Inbox', 'Info', 'Key', 'Layers', 'Layout', 'Link',
  'Lock', 'Map', 'Menu', 'MessageSquare', 'Monitor',
  'Moon', 'Music', 'Navigation', 'Paperclip', 'Phone',
  'PieChart', 'Play', 'Plus', 'Power', 'Printer', 'Radio',
  'Save', 'Search', 'Send', 'Share', 'ShoppingBag',
  'ShoppingCart', 'Smartphone', 'Smile', 'Speaker', 'Star',
  'Sun', 'Terminal', 'ThumbsUp', 'Trash', 'TrendingUp',
  'Truck', 'Tv', 'Umbrella', 'Unlock', 'Upload', 'User',
  'Video', 'Volume', 'Wifi', 'Zap'
];

export default function IconPicker({ value, onChange }: IconPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredIcons = useMemo(() => {
    return COMMON_ICONS.filter(icon => 
      icon.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [searchTerm]);

  const renderIcon = (iconName: string) => {
    const IconComponent = (LucideIcons as any)[iconName];
    if (!IconComponent) return null;
    return <IconComponent className="w-5 h-5" />;
  };

  return (
    <div className="relative">
      <div 
        className="flex items-center gap-2 p-2 border rounded-md cursor-pointer hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="w-8 h-8 flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded">
          {value ? renderIcon(value) : <span className="text-sm text-gray-500">?</span>}
        </div>
        <span className="text-sm flex-1">{value || 'Select an icon...'}</span>
      </div>

      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-md shadow-lg p-2 max-h-60 overflow-hidden flex flex-col">
          <div className="relative mb-2 shrink-0">
            <Search className="absolute left-2 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              className="w-full pl-8 pr-2 py-2 text-sm border dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="Search icons..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          
          <div className="overflow-y-auto flex-1 grid grid-cols-6 gap-2 p-1">
            {filteredIcons.map(iconName => (
              <button
                key={iconName}
                type="button"
                className={`p-2 flex items-center justify-center rounded hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/30 dark:hover:text-blue-400 transition-colors ${value === iconName ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50' : 'text-gray-600 dark:text-gray-400'}`}
                onClick={() => {
                  onChange(iconName);
                  setIsOpen(false);
                }}
                title={iconName}
              >
                {renderIcon(iconName)}
              </button>
            ))}
            {filteredIcons.length === 0 && (
              <div className="col-span-6 text-center text-sm text-gray-500 py-4">
                No icons found.
              </div>
            )}
          </div>
        </div>
      )}
      
      {isOpen && (
        <div 
          className="fixed inset-0 z-0" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
