import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

export interface Country {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

export interface State {
  id: string;
  name: string;
  code?: string;
  countryId: string;
  country?: Country;
  isActive: boolean;
}

export interface GeoResponse<T> {
  data?: T;
  error?: string;
}

export async function getCountries(): Promise<GeoResponse<Country[]>> {
  try {
    const res = await axiosInstance.get('/geo/countries');
    const payload = res.data;
    const countries: Country[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
      ? payload.data
      : [];
    return { data: countries };
  } catch (err: any) {
    return { error: extractApiErrorMessage(err) };
  }
}

export async function getStatesByCountry(countryIdentifier: string): Promise<GeoResponse<State[]>> {
  try {
    const res = await axiosInstance.get(`/geo/countries/${countryIdentifier}/states`);
    const payload = res.data;
    const states: State[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
      ? payload.data
      : [];
    return { data: states };
  } catch (err: any) {
    return { error: extractApiErrorMessage(err) };
  }
}
