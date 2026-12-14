import { useEffect, useState } from 'react';

export interface DailyForecastItem {
  date: string;
  dayLabel: string; // e.g. "Hôm nay", "Thứ Ba 15/12"
  emoji: string;
  conditionLabel: string;
  tempMin: number;
  tempMax: number;
  precipProb: number;
}

export interface WeatherInfo {
  temperatureC: number;
  humidity: number;
  weatherCode: number;
  conditionLabel: string;
  conditionEmoji: string;
  locationLabel: string;
  isHotWeather: boolean; // > 32°C
  isColdWeather: boolean; // < 20°C
  dailyForecast: DailyForecastItem[];
  loading: boolean;
}

const DEFAULT_COORDS = {
  lat: 22.6657,
  lon: 106.2579,
  label: 'Cao Bằng, VN',
};

function interpretWeatherCode(code: number): { label: string; emoji: string } {
  if (code === 0) return { label: 'Trời nắng quang', emoji: '☀️' };
  if (code >= 1 && code <= 3) return { label: 'Có mây nhẹ', emoji: '⛅' };
  if (code === 45 || code === 48) return { label: 'Sương mù', emoji: '🌫️' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'Có mưa', emoji: '🌧️' };
  }
  if (code >= 95) return { label: 'Mưa dông', emoji: '⛈️' };
  return { label: 'Nhiều mây', emoji: '☁️' };
}

function formatDayLabel(isoDate: string, index: number): string {
  if (index === 0) return 'Hôm nay';
  const d = new Date(`${isoDate}T00:00:00`);
  const weekday = d.toLocaleDateString('vi-VN', { weekday: 'short' });
  const [, m, day] = isoDate.split('-');
  return `${weekday} ${day}/${m}`;
}

export function useWeather() {
  const [weather, setWeather] = useState<WeatherInfo>({
    temperatureC: 24,
    humidity: 72,
    weatherCode: 1,
    conditionLabel: 'Có mây nhẹ',
    conditionEmoji: '⛅',
    locationLabel: DEFAULT_COORDS.label,
    isHotWeather: false,
    isColdWeather: false,
    dailyForecast: [],
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;

    async function fetchWeather(lat: number, lon: number, label: string) {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=Asia%2FBangkok`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Open-Meteo error');
        const data = await res.json();
        const cur = data?.current;
        if (!cur || cancelled) return;

        const temp = Math.round(Number(cur.temperature_2m));
        const humidity = Math.round(Number(cur.relative_humidity_2m));
        const code = Number(cur.weather_code) || 0;
        const { label: conditionLabel, emoji } = interpretWeatherCode(code);

        const daily = data?.daily;
        const dailyForecast: DailyForecastItem[] = Array.isArray(daily?.time)
          ? daily.time.map((dateStr: string, idx: number) => {
              const dCode = Number(daily.weathercode?.[idx] ?? 0);
              const dInfo = interpretWeatherCode(dCode);
              return {
                date: dateStr,
                dayLabel: formatDayLabel(dateStr, idx),
                emoji: dInfo.emoji,
                conditionLabel: dInfo.label,
                tempMin: Math.round(Number(daily.temperature_2m_min?.[idx] ?? temp - 3)),
                tempMax: Math.round(Number(daily.temperature_2m_max?.[idx] ?? temp + 3)),
                precipProb: Math.round(Number(daily.precipitation_probability_max?.[idx] ?? 0)),
              };
            })
          : [];

        setWeather({
          temperatureC: temp,
          humidity,
          weatherCode: code,
          conditionLabel,
          conditionEmoji: emoji,
          locationLabel: label,
          isHotWeather: temp > 32,
          isColdWeather: temp < 20,
          dailyForecast,
          loading: false,
        });
      } catch {
        if (!cancelled) {
          setWeather((prev) => ({ ...prev, loading: false }));
        }
      }
    }

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          fetchWeather(pos.coords.latitude, pos.coords.longitude, 'Vị trí hiện tại');
        },
        () => {
          fetchWeather(DEFAULT_COORDS.lat, DEFAULT_COORDS.lon, DEFAULT_COORDS.label);
        },
        { timeout: 5000 }
      );
    } else {
      fetchWeather(DEFAULT_COORDS.lat, DEFAULT_COORDS.lon, DEFAULT_COORDS.label);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  return weather;
}
