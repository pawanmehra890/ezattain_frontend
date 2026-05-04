'use client';

import { useEffect, useState } from 'react';
import { Cloud, Sun, CloudRain, CloudSnow, CloudLightning, Wind, Droplets, Thermometer, Eye } from 'lucide-react';

interface WeatherData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  description: string;
  locationName: string;
}

interface WeatherCardProps {
  city?: string;
  state?: string;
  zipCode?: string;
}

function getWeatherInfo(code: number): { description: string; Icon: React.ElementType; color: string } {
  if (code === 0) return { description: 'Clear Sky', Icon: Sun, color: 'text-yellow-400' };
  if (code <= 2) return { description: 'Partly Cloudy', Icon: Cloud, color: 'text-blue-300' };
  if (code <= 3) return { description: 'Overcast', Icon: Cloud, color: 'text-gray-400' };
  if (code <= 67) return { description: 'Rainy', Icon: CloudRain, color: 'text-blue-400' };
  if (code <= 77) return { description: 'Snowy', Icon: CloudSnow, color: 'text-blue-200' };
  if (code <= 82) return { description: 'Rain Showers', Icon: CloudRain, color: 'text-blue-500' };
  if (code <= 99) return { description: 'Thunderstorm', Icon: CloudLightning, color: 'text-yellow-500' };
  return { description: 'Unknown', Icon: Cloud, color: 'text-gray-400' };
}

export function WeatherCard({ city, state, zipCode }: WeatherCardProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!city && !zipCode) {
      setLoading(false);
      setError('No location data');
      return;
    }
    fetchWeather();
  }, [city, state, zipCode]);

  const fetchWeather = async () => {
    setLoading(true);
    setError(null);
    try {
      // Geocode using Open-Meteo geocoding API (free, no key)
      const locationQuery = [city, state].filter(Boolean).join(', ');
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city || zipCode || '')}&count=1&language=en&format=json`
      );
      const geoData = await geoRes.json();

      if (!geoData.results?.length) {
        setError('Location not found');
        setLoading(false);
        return;
      }

      const { latitude, longitude, name, admin1, country } = geoData.results[0];

      // Fetch weather from Open-Meteo (free, no key)
      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&wind_speed_unit=mph&temperature_unit=fahrenheit`
      );
      const weatherData = await weatherRes.json();
      const cur = weatherData.current;
      const { description } = getWeatherInfo(cur.weather_code);

      setWeather({
        temperature: Math.round(cur.temperature_2m),
        feelsLike: Math.round(cur.apparent_temperature),
        humidity: cur.relative_humidity_2m,
        windSpeed: Math.round(cur.wind_speed_10m),
        weatherCode: cur.weather_code,
        description,
        locationName: [name, admin1].filter(Boolean).join(', '),
      });
    } catch (err) {
      setError('Weather unavailable');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl p-6 shadow-sm border border-border bg-linear-to-br from-sky-500 to-blue-600 animate-pulse">
        <div className="h-4 w-24 bg-white/20 rounded mb-3" />
        <div className="h-10 w-16 bg-white/20 rounded mb-2" />
        <div className="h-3 w-32 bg-white/20 rounded" />
      </div>
    );
  }

  if (error || !weather) {
    return null;
  }

  const { Icon, color } = getWeatherInfo(weather.weatherCode);

  return (
    <div className="rounded-xl p-6 shadow-sm border border-transparent bg-linear-to-br from-sky-500 to-blue-600 text-white animate-fade-in transition-all hover:shadow-md hover:-translate-y-0.5">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-white/80">Current Weather</p>
          <p className="text-xs text-white/60 mt-0.5 truncate">{weather.locationName}</p>
          <p className="text-3xl font-bold mt-2">{weather.temperature}°F</p>
          <p className="text-sm mt-1 font-medium text-white/90">{weather.description}</p>
          <div className="flex items-center gap-3 mt-3 text-xs text-white/70">
            <span className="flex items-center gap-1">
              <Thermometer className="w-3 h-3" />
              Feels {weather.feelsLike}°F
            </span>
            <span className="flex items-center gap-1">
              <Droplets className="w-3 h-3" />
              {weather.humidity}%
            </span>
            <span className="flex items-center gap-1">
              <Wind className="w-3 h-3" />
              {weather.windSpeed} mph
            </span>
          </div>
        </div>
        <div className="p-3 rounded-lg bg-white/20">
          <Icon className={`w-6 h-6 text-white`} />
        </div>
      </div>
    </div>
  );
}
