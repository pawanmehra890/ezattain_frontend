'use client';

import { useState } from 'react';

interface Bed {
  id: string;
  bedNumber: string;
  status: 'occupied' | 'available' | 'out of order';
  clientName?: string;
}

interface Room {
  id: string;
  roomNumber: string;
  floor: number;
  beds: Bed[];
}

const initialRooms: Room[] = [
  {
    id: '1',
    roomNumber: '101',
    floor: 1,
    beds: [
      { id: '1', bedNumber: '101-A', status: 'occupied', clientName: 'James Wilson' },
      { id: '2', bedNumber: '101-B', status: 'available' },
      { id: '3', bedNumber: '101-C', status: 'occupied', clientName: 'Robert Lee' },
      { id: '4', bedNumber: '101-D', status: 'out of order' },
    ],
  },
  {
    id: '2',
    roomNumber: '102',
    floor: 1,
    beds: [
      { id: '5', bedNumber: '102-A', status: 'occupied', clientName: 'Maria Garcia' },
      { id: '6', bedNumber: '102-B', status: 'occupied', clientName: 'John Doe' },
      { id: '7', bedNumber: '102-C', status: 'available' },
      { id: '8', bedNumber: '102-D', status: 'available' },
    ],
  },
  {
    id: '3',
    roomNumber: '103',
    floor: 1,
    beds: [
      { id: '9', bedNumber: '103-A', status: 'available' },
      { id: '10', bedNumber: '103-B', status: 'available' },
      { id: '11', bedNumber: '103-C', status: 'available' },
      { id: '12', bedNumber: '103-D', status: 'occupied', clientName: 'Sarah Smith' },
    ],
  },
  {
    id: '4',
    roomNumber: '201',
    floor: 2,
    beds: [
      { id: '13', bedNumber: '201-A', status: 'occupied', clientName: 'Mike Johnson' },
      { id: '14', bedNumber: '201-B', status: 'occupied', clientName: 'Emily Davis' },
      { id: '15', bedNumber: '201-C', status: 'out of order' },
      { id: '16', bedNumber: '201-D', status: 'occupied', clientName: 'David Brown' },
    ],
  },
];

export default function RoomsBedsPage() {
  const [rooms, setRooms] = useState<Room[]>(initialRooms);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    roomNumber: '',
    floor: '1',
    bedNumber: '',
    status: 'available' as 'occupied' | 'available' | 'out of order',
  });

  const groupedRooms = rooms.reduce((acc, room) => {
    if (!acc[room.floor]) {
      acc[room.floor] = [];
    }
    acc[room.floor].push(room);
    return acc;
  }, {} as Record<number, Room[]>);

  const getBedColor = (status: string) => {
    switch (status) {
      case 'occupied':
        return 'border-blue-500 bg-blue-50 dark:bg-blue-900/20';
      case 'available':
        return 'border-green-500 bg-green-50 dark:bg-green-900/20';
      case 'out of order':
        return 'border-red-500 bg-red-50 dark:bg-red-900/20';
      default:
        return 'border-gray-300 bg-gray-50 dark:bg-gray-700';
    }
  };

  const getBedTextColor = (status: string) => {
    switch (status) {
      case 'occupied':
        return 'text-blue-700 dark:text-blue-300';
      case 'available':
        return 'text-green-700 dark:text-green-300';
      case 'out of order':
        return 'text-red-700 dark:text-red-300';
      default:
        return 'text-gray-700 dark:text-gray-300';
    }
  };

  const handleAddRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const newRoom: Room = {
      id: Date.now().toString(),
      roomNumber: formData.roomNumber,
      floor: parseInt(formData.floor),
      beds: [
        {
          id: Date.now().toString() + '-bed',
          bedNumber: formData.bedNumber,
          status: formData.status,
        },
      ],
    };
    setRooms([...rooms, newRoom]);
    setFormData({ roomNumber: '', floor: '1', bedNumber: '', status: 'available' });
    setIsModalOpen(false);
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Rooms & Beds</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage room and bed assignments</p>
      </div>

      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-blue-500 bg-blue-50 dark:bg-blue-900/20"></div>
            <span className="text-sm text-gray-600 dark:text-gray-400">Occupied</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-green-500 bg-green-50 dark:bg-green-900/20"></div>
            <span className="text-sm text-gray-600 dark:text-gray-400">Available</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-red-500 bg-red-50 dark:bg-red-900/20"></div>
            <span className="text-sm text-gray-600 dark:text-gray-400">Out of Order</span>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Room
          </button>
        </div>
      </div>

      {Object.entries(groupedRooms)
        .sort(([a], [b]) => parseInt(a) - parseInt(b))
        .map(([floor, floorRooms]) => (
          <div key={floor} className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Floor {floor}</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {floorRooms.map((room) => {
                const occupiedCount = room.beds.filter((b) => b.status === 'occupied').length;
                const totalBeds = room.beds.length;
                return (
                  <div
                    key={room.id}
                    className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Room {room.roomNumber}</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {occupiedCount}/{totalBeds} Occupied
                        </span>
                        <button className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                            />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {room.beds.map((bed) => (
                        <div
                          key={bed.id}
                          className={`p-3 rounded-lg border-2 ${getBedColor(bed.status)} ${getBedTextColor(bed.status)}`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                              />
                            </svg>
                            <span className="text-sm font-medium">{bed.bedNumber}</span>
                          </div>
                          {bed.clientName && (
                            <p className="text-xs mt-1 truncate">{bed.clientName}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      {/* Add Room Modal (with Bed details) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
              onClick={() => setIsModalOpen(false)}
            ></div>
            <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full z-[101]">
              <div className="bg-white dark:bg-gray-800 px-6 pt-6 pb-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add New Room</h3>
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <form onSubmit={handleAddRoom} className="space-y-4">
                  <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Room Details</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Room Number
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.roomNumber}
                          onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                          placeholder="e.g., 101"
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Floor
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={formData.floor}
                          onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="pt-2">
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Bed Details</h4>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Bed Number
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.bedNumber}
                          onChange={(e) => setFormData({ ...formData, bedNumber: e.target.value })}
                          placeholder="e.g., 101-A"
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Status
                        </label>
                        <select
                          value={formData.status}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              status: e.target.value as 'occupied' | 'available' | 'out of order',
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                          <option value="available">Available</option>
                          <option value="occupied">Occupied</option>
                          <option value="out of order">Out of Order</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                    >
                      Add Room
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
