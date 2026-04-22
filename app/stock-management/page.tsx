'use client';

import { useState } from 'react';
import Modal from '@/components/Modal';

interface MealBoxRecord {
  id: string;
  mealType: 'breakfast' | 'lunch' | 'dinner';
  boxesIn: number;
  boxesOut: number;
  boxesWaste: number;
}

interface StockRecord {
  id: string;
  date: string;
  breakfast: MealBoxRecord;
  lunch: MealBoxRecord;
  dinner: MealBoxRecord;
  totalBoxes: number;
}

const initialStock: StockRecord[] = [
  {
    id: '1',
    date: '2024-01-15',
    breakfast: { id: 'b1', mealType: 'breakfast', boxesIn: 30, boxesOut: 25, boxesWaste: 2 },
    lunch: { id: 'l1', mealType: 'lunch', boxesIn: 35, boxesOut: 30, boxesWaste: 1 },
    dinner: { id: 'd1', mealType: 'dinner', boxesIn: 35, boxesOut: 20, boxesWaste: 2 },
    totalBoxes: 22,
  },
  {
    id: '2',
    date: '2024-01-16',
    breakfast: { id: 'b2', mealType: 'breakfast', boxesIn: 40, boxesOut: 28, boxesWaste: 1 },
    lunch: { id: 'l2', mealType: 'lunch', boxesIn: 40, boxesOut: 32, boxesWaste: 1 },
    dinner: { id: 'd2', mealType: 'dinner', boxesIn: 40, boxesOut: 20, boxesWaste: 1 },
    totalBoxes: 37,
  },
  {
    id: '3',
    date: '2024-01-17',
    breakfast: { id: 'b3', mealType: 'breakfast', boxesIn: 30, boxesOut: 32, boxesWaste: 0 },
    lunch: { id: 'l3', mealType: 'lunch', boxesIn: 30, boxesOut: 33, boxesWaste: 1 },
    dinner: { id: 'd3', mealType: 'dinner', boxesIn: 30, boxesOut: 30, boxesWaste: 1 },
    totalBoxes: 23,
  },
];

export default function StockManagementPage() {
  const [stockRecords, setStockRecords] = useState<StockRecord[]>(initialStock);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    breakfastIn: '',
    breakfastOut: '',
    breakfastWaste: '',
    lunchIn: '',
    lunchOut: '',
    lunchWaste: '',
    dinnerIn: '',
    dinnerOut: '',
    dinnerWaste: '',
  });

  const handleOpenModal = () => {
    setFormData({
      date: new Date().toISOString().split('T')[0],
      breakfastIn: '',
      breakfastOut: '',
      breakfastWaste: '',
      lunchIn: '',
      lunchOut: '',
      lunchWaste: '',
      dinnerIn: '',
      dinnerOut: '',
      dinnerWaste: '',
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      date: new Date().toISOString().split('T')[0],
      breakfastIn: '',
      breakfastOut: '',
      breakfastWaste: '',
      lunchIn: '',
      lunchOut: '',
      lunchWaste: '',
      dinnerIn: '',
      dinnerOut: '',
      dinnerWaste: '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const breakfastIn = parseInt(formData.breakfastIn) || 0;
    const breakfastOut = parseInt(formData.breakfastOut) || 0;
    const breakfastWaste = parseInt(formData.breakfastWaste) || 0;
    const lunchIn = parseInt(formData.lunchIn) || 0;
    const lunchOut = parseInt(formData.lunchOut) || 0;
    const lunchWaste = parseInt(formData.lunchWaste) || 0;
    const dinnerIn = parseInt(formData.dinnerIn) || 0;
    const dinnerOut = parseInt(formData.dinnerOut) || 0;
    const dinnerWaste = parseInt(formData.dinnerWaste) || 0;
    
    // Calculate total boxes (previous day's total + in - out - waste)
    const previousRecord = stockRecords
      .filter(r => r.date < formData.date)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    
    const previousTotal = previousRecord ? previousRecord.totalBoxes : 0;
    const totalIn = breakfastIn + lunchIn + dinnerIn;
    const totalOut = breakfastOut + lunchOut + dinnerOut;
    const totalWaste = breakfastWaste + lunchWaste + dinnerWaste;
    const totalBoxes = previousTotal + totalIn - totalOut - totalWaste;

    const newRecord: StockRecord = {
      id: Date.now().toString(),
      date: formData.date,
      breakfast: {
        id: `b${Date.now()}`,
        mealType: 'breakfast',
        boxesIn: breakfastIn,
        boxesOut: breakfastOut,
        boxesWaste: breakfastWaste,
      },
      lunch: {
        id: `l${Date.now()}`,
        mealType: 'lunch',
        boxesIn: lunchIn,
        boxesOut: lunchOut,
        boxesWaste: lunchWaste,
      },
      dinner: {
        id: `d${Date.now()}`,
        mealType: 'dinner',
        boxesIn: dinnerIn,
        boxesOut: dinnerOut,
        boxesWaste: dinnerWaste,
      },
      totalBoxes: Math.max(0, totalBoxes),
    };

    setStockRecords([...stockRecords, newRecord].sort((a, b) => b.date.localeCompare(a.date)));
    handleCloseModal();
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this record?')) {
      setStockRecords(stockRecords.filter(r => r.id !== id));
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Stock Management</h1>
        <p className="text-gray-600 dark:text-gray-400">Daily box tracking - Income, Out, and Waste</p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex-1" />
          <button
            onClick={handleOpenModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Daily Record
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  S.No.
                </th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Meal Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Boxes In
                </th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Boxes Out
                </th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Boxes Waste
                </th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Total Boxes
                </th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {stockRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                    No stock records found
                  </td>
                </tr>
              ) : (
                stockRecords.map((record, recordIndex) => (
                  <>
                    <tr key={`${record.id}-breakfast`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400" rowSpan={3}>
                        {recordIndex + 1}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {record.date}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-blue-600 dark:text-blue-400">
                        Breakfast
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 dark:text-green-400 font-medium">
                        +{record.breakfast.boxesIn}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 dark:text-red-400 font-medium">
                        -{record.breakfast.boxesOut}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-orange-600 dark:text-orange-400 font-medium">
                        -{record.breakfast.boxesWaste}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900 dark:text-white">
                        {record.totalBoxes}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleDelete(record.id)}
                          className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                          title="Delete"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </td>
                    </tr>
                    <tr key={`${record.id}-lunch`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {record.date}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-yellow-600 dark:text-yellow-400">
                        Lunch
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 dark:text-green-400 font-medium">
                        +{record.lunch.boxesIn}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 dark:text-red-400 font-medium">
                        -{record.lunch.boxesOut}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-orange-600 dark:text-orange-400 font-medium">
                        -{record.lunch.boxesWaste}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900 dark:text-white">
                        {record.totalBoxes}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleDelete(record.id)}
                          className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                          title="Delete"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </td>
                    </tr>
                    <tr key={`${record.id}-dinner`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {record.date}
                    </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-purple-600 dark:text-purple-400">
                        Dinner
                      </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 dark:text-green-400 font-medium">
                        +{record.dinner.boxesIn}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 dark:text-red-400 font-medium">
                        -{record.dinner.boxesOut}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-orange-600 dark:text-orange-400 font-medium">
                        -{record.dinner.boxesWaste}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900 dark:text-white">
                      {record.totalBoxes}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleDelete(record.id)}
                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                        title="Delete"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    </td>
                  </tr>
                  </>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Stock Record Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Add Daily Stock Record"
        description="Enter box counts for each meal type"
        maxWidth="lg"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="stock-form"
              className="px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors shadow-sm"
            >
              Add Record
            </button>
          </div>
        }
      >
        <form id="stock-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            />
          </div>

          {(['breakfast', 'lunch', 'dinner'] as const).map((meal) => (
            <div key={meal} className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">
                {meal.charAt(0).toUpperCase() + meal.slice(1)} Boxes
              </p>
              <div className="grid grid-cols-3 gap-4">
                {(['In', 'Out', 'Waste'] as const).map((type) => {
                  const key = `${meal}${type}` as keyof typeof formData;
                  return (
                    <div key={type}>
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Boxes {type}
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={formData[key]}
                        onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </form>
      </Modal>
    </div>
  );
}

