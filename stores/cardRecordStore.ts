import { create } from 'zustand';

export interface CardRecord {
  id: number;
  staffId: number;
  staffNumber: string;
  enrollId: number;
  staffName: string;
  type: number;
  supplementId: string;
  arriveTime: string;
  arriveTimeStr: string;
  series: string;
  mode: number;
  inout: number;
  event: number;
  checkpointId: string;
  longitude: string;
  latitude: string;
  address: string;
  remark: string;
  customerId: number;
  logimage: string;
  temperature: number;
  temperatureFah: string;
  deptId: number;
  deptName: string;
}

export interface CardRecordResponse {
  result: number;
  errCode: number;
  msg: string;
  data: {
    total: number;
    rows: CardRecord[];
  };
}

interface CardRecordState {
  records: CardRecord[];
  total: number;
  loading: boolean;
  error: string | null;
  startDate: string;
  endDate: string;
  currentPage: number;
  pageSize: number;
  fetchRecords: (startDate: string, endDate: string, page?: number) => Promise<void>;
  setStartDate: (date: string) => void;
  setEndDate: (date: string) => void;
  setCurrentPage: (page: number) => void;
}

export const useCardRecordStore = create<CardRecordState>((set, get) => ({
  records: [],
  total: 0,
  loading: false,
  error: null,
  startDate: new Date().toISOString().split('T')[0],
  endDate: new Date().toISOString().split('T')[0],
  currentPage: 1,
  pageSize: 10,

  setStartDate: (date: string) => set({ startDate: date }),
  setEndDate: (date: string) => set({ endDate: date }),
  setCurrentPage: (page: number) => set({ currentPage: page }),

  fetchRecords: async (startDate: string, endDate: string, page: number = 1) => {
    set({ loading: true, error: null });

    try {
      // Yunatt API calls removed - using local data only
        set({
          loading: false,
        error: 'Yunatt API calls have been removed. Please use the attendance API instead.',
        records: [],
        total: 0,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
      set({
        loading: false,
        error: errorMessage,
        records: [],
        total: 0,
      });
    }
  },
}));

