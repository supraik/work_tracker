import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { EventItem } from '../lib/types';
import { getEvents } from '../api/events';
import { useSettings } from '../context/AppContext';
import { formatIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { EventForm } from '../components/EventForm';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Icon } from '../components/Icon';
import { differenceInCalendarDays, parseISO } from 'date-fns';

export const Events: React.FC = () => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const settings = useSettings();
  const [loading, setLoading] = useState(true);

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [evList] = await Promise.all([getEvents()]);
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
    <div className="page">
      <div>
        <Link to="/history" aria-label="Back to History" className="icon-btn -ml-3 mb-1">
          <Icon name="chevronLeft" size={22} />
        </Link>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="page-title">Events</h1>
            <p className="text-sm text-ink-3 mt-1">Multi-day work with fixed hours per day</p>
          </div>
          <button type="button" onClick={() => setShowAddForm(true)} className="btn-primary h-11 px-4 shrink-0">
            <Icon name="plus" size={18} />
            New event
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading events" />
      ) : events.length === 0 ? (
        <div className="py-14 text-center">
          <p className="font-display text-2xl text-ink">No events yet</p>
          <p className="text-sm text-ink-3 mt-1">Log expos, festivals or any multi-day booking in one step.</p>
          <button type="button" onClick={() => setShowAddForm(true)} className="btn-secondary mt-5">
            <Icon name="plus" size={18} />
            Create an event
          </button>
        </div>
      ) : (
        <div className="list">
          {events.map((event) => {
            const daysCount = differenceInCalendarDays(parseISO(event.end_date), parseISO(event.start_date)) + 1;
            const totalHours = daysCount * Number(event.hours_per_day);
            const rate = event.rate !== null && event.rate !== undefined ? Number(event.rate) : settings.hourly_rate || 0;
            const totalAmount = Math.round(totalHours * rate * 100) / 100;
            const sameDay = event.start_date === event.end_date;

            return (
              <button
                type="button"
                key={event.id}
                onClick={() => setEditingEvent(event)}
                className="w-full text-left flex items-center gap-3.5 px-4 py-4 hover:bg-sunken/60 active:bg-sunken transition-colors"
              >
                <span aria-hidden="true" className="w-1 self-stretch rounded-full bg-event" />
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-medium text-ink truncate">{event.name}</p>
                  <p className="text-xs text-ink-3 mt-0.5">
                    {sameDay
                      ? formatIST(event.start_date, 'd MMM yyyy')
                      : `${formatIST(event.start_date, 'd MMM')} – ${formatIST(event.end_date, 'd MMM yyyy')}`}
                  </p>
                  <p className="num text-xs text-ink-2 mt-1">
                    {daysCount} {daysCount === 1 ? 'day' : 'days'} × {Number(event.hours_per_day)}h
                  </p>
                  {event.notes && <p className="text-xs text-ink-3 mt-1 truncate">{event.notes}</p>}
                </div>
                <div className="text-right shrink-0">
                  <p className="num text-[15px] text-ink">{formatHoursDecimal(totalHours)}h</p>
                  <p className="num text-xs text-ink-3 mt-0.5">{formatCurrency(totalAmount)}</p>
                </div>
                <Icon name="chevronRight" size={16} className="text-ink-3/60 -mr-1" />
              </button>
            );
          })}
        </div>
      )}

      <EventForm isOpen={showAddForm} settings={settings} onClose={() => setShowAddForm(false)} onSaved={loadData} />

      {editingEvent && (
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
