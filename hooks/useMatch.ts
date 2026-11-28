import { useContext, useMemo } from 'react';
import { MatchContext } from '@/contexts/MatchContext';
import { getCycle } from '@/services/matchService';
export function useMatch() {
  const context = useContext(MatchContext);
  if (!context) throw new Error('MatchProvider is required');
  const cycle = useMemo(() => getCycle(context.data, context.now), [context.data.openingDay, context.data.openingHour, context.data.openingMinute, context.now]);
  const open = !context.data.cancelled && !cycle.endedBooking && (context.data.mode === 'open' || (context.data.mode === 'auto' && cycle.isOpen));
  return { ...context, cycle, open, playing: context.data.bookings.slice(0, 10), waiting: context.data.bookings.slice(10), myBooking: context.data.bookings.find(b => !b.guest && b.userId === context.user?.id) };
}
