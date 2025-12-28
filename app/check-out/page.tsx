'use client';

import { useState, useMemo } from 'react';

interface Client {
  id: string;
  firstName: string;
  lastName: string;
  bedNumber: string;
  checkInDate: string;
  checkInTime: string;
  checkOutDate?: string;
  checkOutTime?: string;
  status: 'checked in' | 'checked out' | 'awol';
}

// Mock data - in a real app, this would come from an API
const mockClients: Client[] = [
  {
    id: '1',
    firstName: 'James',
    lastName: 'Wilson',
    bedNumber: '101-A',
    checkInDate: '2024-01-15',
    checkInTime: '10:30',
    status: 'checked in',
  },
  {
    id: '2',
    firstName: 'Maria',
    lastName: 'Garcia',
    bedNumber: '102-A',
    checkInDate: '2024-01-18',
    checkInTime: '14:15',
    status: 'checked in',
  },
  {
    id: '3',
    firstName: 'Robert',
    lastName: 'Lee',
    bedNumber: '101-C',
    checkInDate: '2024-01-10',
    checkInTime: '09:00',
    status: 'checked in',
  },
  {
    id: '4',
    firstName: 'John',
    lastName: 'Doe',
    bedNumber: '102-B',
    checkInDate: '2024-01-20',
    checkInTime: '11:45',
    status: 'checked in',
  },
  {
    id: '5',
    firstName: 'Sarah',
    lastName: 'Smith',
    bedNumber: '103-D',
    checkInDate: '2024-01-22',
    checkInTime: '16:20',
    status: 'checked in',
  },
];

export default function CheckOutPage() {
  const [clients, setClients] = useState<Client[]>(mockClients);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [checkOutData, setCheckOutData] = useState({
    checkOutDate: new Date().toISOString().split('T')[0],
    checkOutTime: new Date().toTimeString().slice(0, 5),
  });

  // Calculate days stayed
  const calculateDaysStayed = (checkInDate: string): number => {
    const checkIn = new Date(checkInDate);
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - checkIn.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Filter clients based on search query and only show checked-in clients
  const filteredClients = useMemo(() => {
    return clients.filter(
      (client) =>
        client.status === 'checked in' &&
        (`${client.firstName} ${client.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
          client.bedNumber.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [clients, searchQuery]);

  const handleCheckOutClick = (client: Client) => {
    setSelectedClient(client);
    setCheckOutData({
      checkOutDate: new Date().toISOString().split('T')[0],
      checkOutTime: new Date().toTimeString().slice(0, 5),
    });
    setIsModalOpen(true);
  };

  const handleCheckOut = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedClient) {
      setClients(
        clients.map((client) =>
          client.id === selectedClient.id
            ? {
              ...client,
              status: 'checked out',
              checkOutDate: checkOutData.checkOutDate,
              checkOutTime: checkOutData.checkOutTime,
            }
            : client
        )
      );
      alert('Client checked out successfully!');
      setIsModalOpen(false);
      setSelectedClient(null);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedClient(null);
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Check Out</h1>
        <p className="text-gray-600 dark:text-gray-400">Process client check-outs</p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        {/* Search Bar */}
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg
                className="w-5 h-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Search clients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Client Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Bed No.
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Check-in Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Check-in Time
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Days Stayed
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                    No clients found
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const daysStayed = calculateDaysStayed(client.checkInDate);
                  return (
                    <tr key={client.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {client.firstName} {client.lastName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.bedNumber}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.checkInDate}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.checkInTime}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-800 text-gray-200 dark:bg-gray-700 dark:text-gray-300">
                          {daysStayed} {daysStayed === 1 ? 'day' : 'days'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleCheckOutClick(client)}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-md transition-colors"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M14 5l7 7m0 0l-7 7m7-7H3"
                            />
                          </svg>
                          Check Out
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Check Out Modal */}
      {isModalOpen && selectedClient && (
        <div className="fixed inset-0 z-[100] overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
              onClick={handleCloseModal}
            ></div>

            <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full z-[101]">
              <div className="bg-white dark:bg-gray-800 px-6 pt-6 pb-4">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">
                    Check Out Client
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {selectedClient.firstName} {selectedClient.lastName} - Bed {selectedClient.bedNumber}
                  </p>
                </div>
                <button
                  onClick={handleCloseModal}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>

                <form onSubmit={handleCheckOut} className="space-y-4 mt-6">
                  <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-md mb-4">
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                      <span className="font-medium">Check-In:</span> {selectedClient.checkInDate} at {selectedClient.checkInTime}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Check-Out Date
                      </label>
                      <input
                        type="date"
                        required
                        value={checkOutData.checkOutDate}
                        onChange={(e) =>
                          setCheckOutData({ ...checkOutData, checkOutDate: e.target.value })
                        }
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Check-Out Time
                      </label>
                      <input
                        type="time"
                        required
                        value={checkOutData.checkOutTime}
                        onChange={(e) =>
                          setCheckOutData({ ...checkOutData, checkOutTime: e.target.value })
                        }
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-md transition-colors"
                    >
                      Confirm Check Out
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
