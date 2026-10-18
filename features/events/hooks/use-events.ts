import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { eventsService } from "../api/events.service";
import type { EventFilters, EventInput } from "../types";

export const eventKeys = {
  all: ["events"] as const,
  overview: (from: string, to: string) => [...eventKeys.all, "overview", from, to] as const,
  list: (f: EventFilters) => [...eventKeys.all, "list", f] as const,
  live: () => [...eventKeys.all, "live"] as const,
  range: (from: string, to: string) => [...eventKeys.all, "range", from, to] as const,
  detail: (id: string) => [...eventKeys.all, "detail", id] as const,
  attendees: (id: string) => [...eventKeys.all, "attendees", id] as const,
};

export function useEventsOverview(range: { from: string; to: string }) {
  return useQuery({
    queryKey: eventKeys.overview(range.from, range.to),
    queryFn: () => eventsService.overview(range),
    placeholderData: keepPreviousData,
  });
}

export function useEventList(f: EventFilters) {
  return useQuery({
    queryKey: eventKeys.list(f),
    queryFn: () => eventsService.list(f),
    // Keep rows while paging/searching, but not across buckets — each bucket has different columns.
    placeholderData: (prev, prevQuery) => {
      const prevFilters = prevQuery?.queryKey[2] as EventFilters | undefined;
      return prevFilters?.bucket === f.bucket ? prev : undefined;
    },
  });
}

export function useLiveEvents() {
  return useQuery({ queryKey: eventKeys.live(), queryFn: () => eventsService.live() });
}

export function useEventRange(from: string, to: string) {
  return useQuery({
    queryKey: eventKeys.range(from, to),
    queryFn: () => eventsService.range(from, to),
    placeholderData: keepPreviousData,
  });
}

export function useEvent(id: string) {
  return useQuery({ queryKey: eventKeys.detail(id), queryFn: () => eventsService.get(id) });
}

export function useAttendees(id: string | null) {
  return useQuery({
    queryKey: eventKeys.attendees(id ?? ""),
    queryFn: () => eventsService.attendees(id ?? ""),
    enabled: Boolean(id),
  });
}

/** Every events query derives from the same store, so mutations invalidate the whole module. */
function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: eventKeys.all });
}

export function useCreateEvent() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (input: EventInput) => eventsService.create(input), onSuccess });
}

export function usePublishEvent() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (id: string) => eventsService.publish(id), onSuccess });
}

export function useDeleteEvent() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (id: string) => eventsService.remove(id), onSuccess });
}

export function useEndEvent() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (id: string) => eventsService.end(id), onSuccess });
}

export function useRestartEvent() {
  const onSuccess = useInvalidate();
  return useMutation({ mutationFn: (id: string) => eventsService.restart(id), onSuccess });
}
