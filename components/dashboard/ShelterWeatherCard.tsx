import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Cloud, CloudRain, Sun, Snowflake, CloudFog, CloudLightning, MapPin, Loader2 } from "lucide-react";

interface WeatherData {
    temperature: number;
    windspeed: number;
    weathercode: number;
    city: string;
}

// WMO weather code mapping
const codeToInfo = (code: number): { label: string; Icon: typeof Sun } => {
    if (code === 0) return { label: "Clear", Icon: Sun };
    if ([1, 2, 3].includes(code)) return { label: "Partly Cloudy", Icon: Cloud };
    if ([45, 48].includes(code)) return { label: "Foggy", Icon: CloudFog };
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code))
        return { label: "Rainy", Icon: CloudRain };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snowy", Icon: Snowflake };
    if ([95, 96, 99].includes(code)) return { label: "Thunderstorm", Icon: CloudLightning };
    return { label: "Cloudy", Icon: Cloud };
};

interface Props {
    city?: string;
    shelterName?: string;
}

export function ShelterWeatherCard({ city = "New York", shelterName = "Primary Shelter" }: Props) {
    const [weather, setWeather] = useState<WeatherData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchWeather = async () => {
            try {
                setLoading(true);
                setError(null);
                // Geocode city
                const geoRes = await fetch(
                    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
                );
                const geo = await geoRes.json();
                if (!geo.results?.length) throw new Error("Location not found");
                const { latitude, longitude, name } = geo.results[0];

                // Current weather
                const wRes = await fetch(
                    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&temperature_unit=fahrenheit`
                );
                const w = await wRes.json();
                setWeather({
                    temperature: Math.round(w.current_weather.temperature),
                    windspeed: Math.round(w.current_weather.windspeed),
                    weathercode: w.current_weather.weathercode,
                    city: name,
                });
            } catch (e: any) {
                setError(e.message || "Failed to load weather");
            } finally {
                setLoading(false);
            }
        };
        fetchWeather();
    }, [city]);

    const info = weather ? codeToInfo(weather.weathercode) : null;
    const Icon = info?.Icon || Cloud;

    return (
        <Card className="bg-gradient-to-br from-primary via-chart-4 to-primary border-0 text-white overflow-hidden">
            <CardContent className="p-6">
                <div className="flex items-center justify-between mb-3">
                    <div>
                        <p className="text-xs uppercase tracking-wide text-white/80">Shelter Weather</p>
                        <div className="flex items-center gap-1 mt-1 text-sm text-white/90">
                            <MapPin className="w-3.5 h-3.5" />
                            <span className="truncate">{weather?.city || city}</span>
                        </div>
                        <p className="text-xs text-white/70 mt-0.5">{shelterName}</p>
                    </div>
                    {loading ? (
                        <Loader2 className="w-10 h-10 animate-spin text-white/80" />
                    ) : (
                        <Icon className="w-12 h-12 text-white" />
                    )}
                </div>

                {error ? (
                    <p className="text-sm text-white/90">{error}</p>
                ) : (
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <p className="text-4xl font-bold">{weather ? `${weather.temperature}°F` : "—"}</p>
                            <p className="text-sm text-white/90 mt-1">{info?.label || "Loading..."}</p>
                        </div>
                        {weather && (
                            <p className="text-xs text-white/80">Wind {weather.windspeed} mph</p>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
