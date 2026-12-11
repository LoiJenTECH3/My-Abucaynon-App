import {
  bookingDetailSchema,
  bookingsPageSchema,
  courtAvailabilitySchema,
  courtMonthSchema,
  equipmentAvailabilitySchema,
  type BookingGroup,
  type CourtBookingCreateData,
  type EquipmentBookingCreateData,
} from "@abucaynon/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { meKeys } from "@/features/me/api";
import { useApi } from "@/lib/api";

export const bookingKeys = {
  all: ["bookings"] as const,
  list: (group: BookingGroup) => ["bookings", "list", group] as const,
  detail: (id: string) => ["bookings", "detail", id] as const,
  court: (date: string) => ["bookings", "court", date] as const,
  courtMonth: (month: string) => ["bookings", "court-month", month] as const,
  equipment: (from: string, to: string) => ["bookings", "equipment", from, to] as const,
};

/** One day's 16 court slots. Short stale time: other residents book too. */
export function useCourtAvailability(date: string) {
  const api = useApi();
  return useQuery({
    queryKey: bookingKeys.court(date),
    queryFn: ({ signal }) => api(`/bookings/court/availability?date=${date}`, { schema: courtAvailabilitySchema, signal }),
    staleTime: 15_000,
  });
}

/** Calendar markers for a month ("YYYY-MM"): fully booked days and days with some hours free. */
export function useCourtMonth(month: string) {
  const api = useApi();
  return useQuery({
    queryKey: bookingKeys.courtMonth(month),
    queryFn: ({ signal }) => api(`/bookings/court/month?month=${month}`, { schema: courtMonthSchema, signal }),
    staleTime: 30_000,
  });
}

/** How many chairs, tables and tents are free for the whole range. */
export function useEquipmentAvailability(from: string, to: string) {
  const api = useApi();
  return useQuery({
    queryKey: bookingKeys.equipment(from, to),
    queryFn: ({ signal }) =>
      api(`/bookings/equipment/availability?from=${from}&to=${to}`, { schema: equipmentAvailabilitySchema, signal }),
    staleTime: 15_000,
  });
}

/** Reservations (waiting for payment or approval, or closed) or Booked (paid and approved). */
export function useMyBookings(group: BookingGroup) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: bookingKeys.list(group),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20", group });
      if (pageParam) qs.set("cursor", pageParam);
      return api(`/bookings?${qs.toString()}`, { schema: bookingsPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useBooking(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: bookingKeys.detail(id),
    queryFn: ({ signal }) => api(`/bookings/${id}`, { schema: bookingDetailSchema, signal }),
  });
}

function useBookingMutationDone() {
  const queryClient = useQueryClient();
  return (booking: { id: string }) => {
    queryClient.setQueryData(bookingKeys.detail(booking.id), booking);
    void queryClient.invalidateQueries({ queryKey: bookingKeys.all });
    void queryClient.invalidateQueries({ queryKey: meKeys.activeItems });
  };
}

/** Books court hours (Pending until staff approve). One idempotency key per selection. */
export function useCreateCourtBooking() {
  const api = useApi();
  const done = useBookingMutationDone();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: CourtBookingCreateData; idempotencyKey: string }) =>
      api("/bookings/court", {
        method: "POST",
        body: input,
        headers: { "Idempotency-Key": idempotencyKey },
        schema: bookingDetailSchema,
      }),
    onSuccess: done,
  });
}

export function useCreateEquipmentBooking() {
  const api = useApi();
  const done = useBookingMutationDone();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: EquipmentBookingCreateData; idempotencyKey: string }) =>
      api("/bookings/equipment", {
        method: "POST",
        body: input,
        headers: { "Idempotency-Key": idempotencyKey },
        schema: bookingDetailSchema,
      }),
    onSuccess: done,
  });
}

export function useCancelBooking() {
  const api = useApi();
  const done = useBookingMutationDone();
  return useMutation({
    mutationFn: (id: string) => api(`/bookings/${id}/cancel`, { method: "POST", schema: bookingDetailSchema }),
    onSuccess: done,
  });
}
