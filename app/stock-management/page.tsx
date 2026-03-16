'use client';

import { useState } from 'react';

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
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
              onClick={handleCloseModal}
            ></div>
            <div className="relative inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full z-[101]">
              <div className="bg-white dark:bg-gray-800 px-6 pt-6 pb-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add Daily Stock Record</h3>
                  <button
                    onClick={handleCloseModal}
                    className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                  </div>

                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Breakfast Boxes</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Boxes In
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={formData.breakfastIn}
                          onChange={(e) => setFormData({ ...formData, breakfastIn: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Boxes Out
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={formData.breakfastOut}
                          onChange={(e) => setFormData({ ...formData, breakfastOut: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                  <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Boxes Waste
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                          value={formData.breakfastWaste}
                          onChange={(e) => setFormData({ ...formData, breakfastWaste: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Lunch Boxes</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Boxes In
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={formData.lunchIn}
                          onChange={(e) => setFormData({ ...formData, lunchIn: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                  <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Boxes Out
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                          value={formData.lunchOut}
                          onChange={(e) => setFormData({ ...formData, lunchOut: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Boxes Waste
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={formData.lunchWaste}
                          onChange={(e) => setFormData({ ...formData, lunchWaste: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Dinner Boxes</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Boxes In
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={formData.dinnerIn}
                          onChange={(e) => setFormData({ ...formData, dinnerIn: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Boxes Out
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={formData.dinnerOut}
                          onChange={(e) => setFormData({ ...formData, dinnerOut: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                  <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Boxes Waste
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                          value={formData.dinnerWaste}
                          onChange={(e) => setFormData({ ...formData, dinnerWaste: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                    >
                      Add Record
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

