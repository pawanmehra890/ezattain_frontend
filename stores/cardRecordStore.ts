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

const API_TOKEN = 'b90fe4ac-3ad3-4141-96b3-3c064b6fd021';
const CUS_ID = '9085';
const API_BASE_URL = 'https://global.yunatt.com/api/v2/getCardRecord';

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
      const url = `${API_BASE_URL}?apiToken=${API_TOKEN}&cusId=${CUS_ID}&startdate=${startDate}&enddate=${endDate}`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: CardRecordResponse = await response.json();

      if (data.result === 200 && data.errCode === 0) {
        set({
          records: data.data.rows || [],
          total: data.data.total || 0,
          loading: false,
          error: null,
          currentPage: page,
        });
      } else if (data.result === 500 && data.errCode === 400005) {
        // Handle rate limiting
        throw new Error('Too many requests. Please try again later.');
      } else {
        throw new Error(data.msg || 'Failed to fetch records');
      }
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

