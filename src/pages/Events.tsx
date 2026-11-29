import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { EventItem, Settings } from '../lib/types';
import { getEvents } from '../api/events';
import { getSettings } from '../api/settings';
import { formatIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { EventForm } from '../components/EventForm';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { differenceInCalendarDays, parseISO } from 'date-fns';

export const Events: React.FC = () => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [s, evList] = await Promise.all([getSettings(), getEvents()]);
      setSettings(s);
      setEvents(evList);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="max-w-xl mx-auto px-4 py-5 space-y-4 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            to="/history"
            aria-label="Back to History"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            ←
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Events</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Multi-day assignments with fixed daily hours
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowAddForm(true)}
          className="text-xs font-bold px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-md transition-colors flex items-center gap-1"
        >
          <span>+</span> New Event
        </button>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading events..." />
      ) : events.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 text-slate-400 text-sm">
          No multi-day events created yet.
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => {
            const daysCount = differenceInCalendarDays(parseISO(event.end_date), parseISO(event.start_date)) + 1;
            const totalHours = daysCount * Number(event.hours_per_day);
            const rate = event.rate !== null && event.rate !== undefined ? Number(event.rate) : (settings?.hourly_rate || 0);
            const totalAmount = Math.round(totalHours * rate * 100) / 100;

            return (
              <div
                key={event.id}
                onClick={() => setEditingEvent(event)}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-purple-500/50 hover:shadow-sm cursor-pointer transition-all space-y-2"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                      {daysCount} {daysCount === 1 ? 'day' : 'days'}
                    </span>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white mt-1">
                      {event.name}
                    </h3>
                  </div>

                  <div className="text-right">
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {formatHoursDecimal(totalHours)} hrs
                    </p>
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(totalAmount)}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/60 pt-2">
                  <span>
                    📅 {formatIST(event.start_date, 'dd MMM')} – {formatIST(event.end_date, 'dd MMM yyyy')}
                  </span>
                  <span>{event.hours_per_day} hrs/day</span>
                </div>

                {event.notes && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    💬 {event.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Form Modal */}
      {settings && (
        <EventForm
          isOpen={showAddForm}
          settings={settings}
          onClose={() => setShowAddForm(false)}
          onSaved={loadData}
        />
      )}

      {/* Edit Form Modal */}
      {settings && editingEvent && (
        <EventForm
          isOpen={!!editingEvent}
          initialEvent={editingEvent}
          settings={settings}
          onClose={() => setEditingEvent(null)}
          onSaved={loadData}
        />
      )}
    </div>
  );
};
