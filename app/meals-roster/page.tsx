'use client';

import { filterNumbersFromName } from '@/lib/utils/nameValidation';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';

import { useState, useMemo } from 'react';

interface MealEntry {
    id: string;
    clientId: string;
    clientName: string;
    bedNumber: string;
    date: string;
    breakfast: boolean;
    lunch: boolean;
    dinner: boolean;
}

interface Client {
    id: string;
    firstName: string;
    lastName: string;
    bedNumber: string;
}

// Mock clients data
const mockClients: Client[] = [
    { id: '1', firstName: 'James', lastName: 'Wilson', bedNumber: '101-A' },
    { id: '2', firstName: 'Maria', lastName: 'Garcia', bedNumber: '102-A' },
    { id: '3', firstName: 'Robert', lastName: 'Lee', bedNumber: '101-C' },
    { id: '4', firstName: 'John', lastName: 'Doe', bedNumber: '102-B' },
    { id: '5', firstName: 'Sarah', lastName: 'Smith', bedNumber: '103-D' },
];

// Mock meal entries data
const initialMealEntries: MealEntry[] = [
    {
        id: '1',
        clientId: '1',
        clientName: 'James Wilson',
        bedNumber: '101-A',
        date: '2025-12-17',
        breakfast: true,
        lunch: true,
        dinner: false,
    },
    {
        id: '2',
        clientId: '2',
        clientName: 'Maria Garcia',
        bedNumber: '102-A',
        date: '2025-12-17',
        breakfast: true,
        lunch: false,
        dinner: true,
    },
    {
        id: '3',
        clientId: '3',
        clientName: 'Robert Lee',
        bedNumber: '101-C',
        date: '2025-12-17',
        breakfast: false,
        lunch: true,
        dinner: true,
    },
    {
        id: '4',
        clientId: '4',
        clientName: 'John Doe',
        bedNumber: '102-B',
        date: '2025-12-17',
        breakfast: true,
        lunch: true,
        dinner: true,
    },
    {
        id: '5',
        clientId: '5',
        clientName: 'Sarah Smith',
        bedNumber: '103-D',
        date: '2025-12-17',
        breakfast: false,
        lunch: false,
        dinner: true,
    },
];

export default function MealsRosterPage() {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const [selectedDate, setSelectedDate] = useState(new Date('2025-12-17'));
    const [mealEntries, setMealEntries] = useState<MealEntry[]>(initialMealEntries);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        clientId: '',
        clientName: '',
        bedNumber: '',
        breakfast: false,
        lunch: false,
        dinner: false,
    });

    // Format date for display
    const formatDate = (date: Date): string => {
        return date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    // Format date for storage (YYYY-MM-DD)
    const formatDateForStorage = (date: Date): string => {
        return date.toISOString().split('T')[0];
    };

    // Navigate dates
    const navigateDate = (direction: 'prev' | 'next') => {
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
        setSelectedDate(newDate);
    };

    // Get entries for selected date
    const entriesForDate = useMemo(() => {
        const dateStr = formatDateForStorage(selectedDate);
        return mealEntries.filter((entry) => entry.date === dateStr);
    }, [mealEntries, selectedDate]);

    // Calculate meal counts
    const mealCounts = useMemo(() => {
        const totalClients = mockClients.length;
        const breakfastCount = entriesForDate.filter((e) => e.breakfast).length;
        const lunchCount = entriesForDate.filter((e) => e.lunch).length;
        const dinnerCount = entriesForDate.filter((e) => e.dinner).length;

        return {
            breakfast: { count: breakfastCount, total: totalClients },
            lunch: { count: lunchCount, total: totalClients },
            dinner: { count: dinnerCount, total: totalClients },
        };
    }, [entriesForDate]);

    // Get meal status for a client on selected date
    const getClientMealStatus = (clientId: string) => {
        const entry = entriesForDate.find((e) => e.clientId === clientId);
        if (!entry) {
            return { breakfast: false, lunch: false, dinner: false };
        }
        return {
            breakfast: entry.breakfast,
            lunch: entry.lunch,
            dinner: entry.dinner,
        };
    };

    // Handle modal open
    const handleOpenModal = () => {
        setFormData({
            clientId: '',
            clientName: '',
            bedNumber: '',
            breakfast: false,
            lunch: false,
            dinner: false,
        });
        setIsModalOpen(true);
    };

    // Handle modal close
    const handleCloseModal = () => {
        setIsModalOpen(false);
        setFormData({
            clientId: '',
            clientName: '',
            bedNumber: '',
            breakfast: false,
            lunch: false,
            dinner: false,
        });
    };

    // Handle client selection
    const handleClientSelect = (clientId: string) => {
        const client = mockClients.find((c) => c.id === clientId);
        if (client) {
            setFormData({
                ...formData,
                clientId: client.id,
                clientName: `${client.firstName} ${client.lastName}`,
                bedNumber: client.bedNumber,
            });
        }
    };

    // Handle form submit
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const dateStr = formatDateForStorage(selectedDate);

        // Check if entry already exists for this client and date
        const existingEntry = mealEntries.find(
            (e) => e.clientId === formData.clientId && e.date === dateStr
        );

        if (existingEntry) {
            // Update existing entry
            setMealEntries(
                mealEntries.map((entry) =>
                    entry.id === existingEntry.id
                        ? {
                            ...entry,
                            breakfast: formData.breakfast,
                            lunch: formData.lunch,
                            dinner: formData.dinner,
                        }
                        : entry
                )
            );
        } else {
            // Create new entry
            const newEntry: MealEntry = {
                id: Date.now().toString(),
                clientId: formData.clientId,
                clientName: formData.clientName,
                bedNumber: formData.bedNumber,
                date: dateStr,
                breakfast: formData.breakfast,
                lunch: formData.lunch,
                dinner: formData.dinner,
            };
            setMealEntries([...mealEntries, newEntry]);
        }

        handleCloseModal();
    };

    // Handle delete
    const handleDelete = (entryId: string) => {
        if (confirm('Are you sure you want to delete this meal entry?')) {
            setMealEntries(mealEntries.filter((e) => e.id !== entryId));
        }
    };

    if (!permissions.canViewClients) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

    return (
        <div>
            {/* Header */}
            <div className="mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Meals Roster</h1>
                        <p className="text-gray-600 dark:text-gray-400">Daily meal tracking for all clients</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <button
                            onClick={handleOpenModal}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add Meal Entry
                        </button>
                        <div className="flex items-center gap-2 border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700">
                            <button
                                onClick={() => navigateDate('prev')}
                                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-600 rounded transition-colors cursor-pointer"
                                aria-label="Previous day"
                            >
                                <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <div className="flex items-center gap-2 px-2">
                                <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">
                                    {formatDate(selectedDate)}
                                </span>
                            </div>
                            <button
                                onClick={() => navigateDate('next')}
                                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-600 rounded transition-colors cursor-pointer"
                                aria-label="Next day"
                            >
                                <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                {/* Breakfast Card */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                            </svg>
                        </div>
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Breakfast</p>
                            <p className="text-2xl font-bold text-gray-900 dark:text-white">
                                {mealCounts.breakfast.count}/{mealCounts.breakfast.total}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Lunch Card */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                            </svg>
                        </div>
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Lunch</p>
                            <p className="text-2xl font-bold text-gray-900 dark:text-white">
                                {mealCounts.lunch.count}/{mealCounts.lunch.total}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Dinner Card */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                            </svg>
                        </div>
                        <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Dinner</p>
                            <p className="text-2xl font-bold text-gray-900 dark:text-white">
                                {mealCounts.dinner.count}/{mealCounts.dinner.total}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    S.No.
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Client
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Bed No.
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Breakfast
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Lunch
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Dinner
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {mockClients.map((client, index) => {
                                const mealStatus = getClientMealStatus(client.id);
                                const entry = entriesForDate.find((e) => e.clientId === client.id);
                                return (
                                    <tr key={client.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                            {client.firstName} {client.lastName}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {client.bedNumber}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {mealStatus.breakfast ? (
                                                <span className="inline-flex px-3 py-1 text-xs font-semibold rounded-full bg-blue-600 text-white">
                                                    Yes
                                                </span>
                                            ) : (
                                                <span className="text-sm text-gray-500 dark:text-gray-400">No</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {mealStatus.lunch ? (
                                                <span className="inline-flex px-3 py-1 text-xs font-semibold rounded-full bg-blue-600 text-white">
                                                    Yes
                                                </span>
                                            ) : (
                                                <span className="text-sm text-gray-500 dark:text-gray-400">No</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {mealStatus.dinner ? (
                                                <span className="inline-flex px-3 py-1 text-xs font-semibold rounded-full bg-blue-600 text-white">
                                                    Yes
                                                </span>
                                            ) : (
                                                <span className="text-sm text-gray-500 dark:text-gray-400">No</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            {entry && (
                                                <div className="flex items-center gap-3">
                                                    <button
                                                        onClick={() => {
                                                            const client = mockClients.find((c) => c.id === entry.clientId);
                                                            if (client) {
                                                                setFormData({
                                                                    clientId: entry.clientId,
                                                                    clientName: entry.clientName,
                                                                    bedNumber: entry.bedNumber,
                                                                    breakfast: entry.breakfast,
                                                                    lunch: entry.lunch,
                                                                    dinner: entry.dinner,
                                                                });
                                                                setIsModalOpen(true);
                                                            }
                                                        }}
                                                        className="text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400"
                                                        title="Edit"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                        </svg>
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(entry.id)}
                                                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                                        title="Delete"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Meal Entry Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] overflow-y-auto">
                    <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
                        <div
                            className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
                            onClick={handleCloseModal}
                        ></div>

                        <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full z-[101]">
                            <div className="bg-white dark:bg-gray-800 px-6 pt-6 pb-4">
                                <div className="mb-4">
                                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Add Meal Entry</h3>
                                    <p className="text-sm text-gray-600 dark:text-gray-400">Add a new meal entry for a client.</p>
                                </div>
                                <button
                                    onClick={handleCloseModal}
                                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                                >
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>

                                <form onSubmit={handleSubmit} className="space-y-4 mt-6">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Client Name
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.clientName}
                                            onChange={(e) => {
                                                const name = filterNumbersFromName(e.target.value);
                                                setFormData({ ...formData, clientName: name });
                                                // Auto-fill bed number if client is found
                                                const client = mockClients.find(
                                                    (c) => `${c.firstName} ${c.lastName}` === name
                                                );
                                                if (client) {
                                                    setFormData({
                                                        ...formData,
                                                        clientName: name,
                                                        clientId: client.id,
                                                        bedNumber: client.bedNumber,
                                                    });
                                                }
                                            }}
                                            placeholder="John Doe"
                                            list="clients-list"
                                            className="w-full px-4 py-2 border-2 border-blue-500 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                        />
                                        <datalist id="clients-list">
                                            {mockClients.map((client) => (
                                                <option key={client.id} value={`${client.firstName} ${client.lastName}`} />
                                            ))}
                                        </datalist>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                            Bed Number
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.bedNumber}
                                            onChange={(e) => setFormData({ ...formData, bedNumber: e.target.value })}
                                            placeholder="e.g., 101-A"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                                            Meals
                                        </label>
                                        <div className="space-y-2">
                                            <label className="flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.breakfast}
                                                    onChange={(e) => setFormData({ ...formData, breakfast: e.target.checked })}
                                                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                                />
                                                <span className="text-sm text-gray-700 dark:text-gray-300">Breakfast</span>
                                            </label>
                                            <label className="flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.lunch}
                                                    onChange={(e) => setFormData({ ...formData, lunch: e.target.checked })}
                                                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                                />
                                                <span className="text-sm text-gray-700 dark:text-gray-300">Lunch</span>
                                            </label>
                                            <label className="flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.dinner}
                                                    onChange={(e) => setFormData({ ...formData, dinner: e.target.checked })}
                                                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                                />
                                                <span className="text-sm text-gray-700 dark:text-gray-300">Dinner</span>
                                            </label>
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
                                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                                        >
                                            Add Entry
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
