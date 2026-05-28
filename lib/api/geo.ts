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

export interface City {
  id: string;
  name: string;
  stateId: string;
  isActive: boolean;
}

export async function getCitiesByState(stateIdentifier: string, countryIdentifier?: string): Promise<GeoResponse<City[]>> {
  try {
    // Try endpoint 1: /geo/states/${stateIdentifier}/cities
    try {
      const res = await axiosInstance.get(`/geo/states/${stateIdentifier}/cities`);
      const payload = res.data;
      const cities = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
      if (cities.length > 0) return { data: cities };
    } catch (e) {}

    // Try endpoint 2: /geo/countries/${countryIdentifier}/states/${stateIdentifier}/cities
    if (countryIdentifier) {
      try {
        const res = await axiosInstance.get(`/geo/countries/${countryIdentifier}/states/${stateIdentifier}/cities`);
        const payload = res.data;
        const cities = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
        if (cities.length > 0) return { data: cities };
      } catch (e) {}
    }

    return { data: [] };
  } catch (err: any) {
    return { error: extractApiErrorMessage(err) };
  }
}
