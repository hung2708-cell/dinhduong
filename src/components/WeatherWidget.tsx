import { useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, MapPin } from 'lucide-react';
import type { WeatherInfo } from '../hooks/useWeather';

interface WeatherWidgetProps {
  weather: WeatherInfo;
}

export function WeatherWidget({ weather }: WeatherWidgetProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="glass-card rounded-3xl px-4 py-3 space-y-2.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-50 text-2xl shrink-0">
            {weather.conditionEmoji}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold text-slate-800">
                {weather.temperatureC}°C
              </span>
              <span className="text-xs font-semibold text-slate-600 truncate">
                • {weather.conditionLabel}
              </span>
            </div>
            <p className="flex items-center gap-1 text-[11px] text-slate-500 truncate">
              <MapPin className="h-3 w-3 text-emerald-600 shrink-0" />
              <span>{weather.locationLabel}</span>
              <span>• Độ ẩm {weather.humidity}%</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {weather.isHotWeather ? (
            <div className="flex items-center gap-1 rounded-2xl bg-amber-50 border border-amber-200 px-2.5 py-1 text-[10px] font-bold text-amber-700">
              <Droplets className="h-3 w-3 text-sky-500" />
              <span>+300ml</span>
            </div>
          ) : (
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
              7 ngày
            </span>
          )}
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </div>
      </button>

      {/* 7-day Forecast Accordion */}
      {expanded && weather.dailyForecast.length > 0 && (
        <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
            Dự báo 7 ngày tới
          </p>
          <div className="space-y-1">
            {weather.dailyForecast.map((item) => (
              <div
                key={item.date}
                className="flex items-center justify-between rounded-2xl bg-white/75 px-3 py-1.5 text-xs"
              >
                <span className="w-24 font-bold text-slate-700 truncate">{item.dayLabel}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-base">{item.emoji}</span>
                  <span className="text-[11px] text-slate-500 hidden sm:inline">
                    {item.conditionLabel}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-sky-600 w-12 text-right">
                  💧 {item.precipProb}%
                </span>
                <span className="font-extrabold text-slate-800 w-20 text-right tabular-nums">
                  {item.tempMin}° – {item.tempMax}°C
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
