import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { directoryService } from "@/services/directory.service";
import type { BusinessFilters, MessageChannel, ServiceFilters, VerificationFilters } from "../types";

export const directoryKeys = {
  all: ["directory"] as const,
  stats: () => [...directoryKeys.all, "stats"] as const,
  filters: () => [...directoryKeys.all, "filters"] as const,
  reasons: () => [...directoryKeys.all, "reasons"] as const,
  businesses: (f: BusinessFilters) => [...directoryKeys.all, "businesses", f] as const,
  verification: (f: VerificationFilters) => [...directoryKeys.all, "verification", f] as const,
  business: (id: string, request: boolean) => [...directoryKeys.all, request ? "request" : "business", id] as const,
  services: (f: ServiceFilters) => [...directoryKeys.all, "services", f] as const,
  official: () => [...directoryKeys.all, "official"] as const,
  using: (name: string) => [...directoryKeys.all, "using", name] as const,
};

export const useDirectoryStats = () => useQuery({ queryKey: directoryKeys.stats(), queryFn: () => directoryService.stats() });
export const useDirectoryFilters = () => useQuery({ queryKey: directoryKeys.filters(), queryFn: () => directoryService.filters(), staleTime: 5 * 60_000 });
export const useDirectoryReasons = () => useQuery({ queryKey: directoryKeys.reasons(), queryFn: () => directoryService.reasons(), staleTime: 30 * 60_000 });

export const useBusinesses = (f: BusinessFilters) =>
  useQuery({ queryKey: directoryKeys.businesses(f), queryFn: () => directoryService.listBusinesses(f), placeholderData: keepPreviousData });

export const useVerificationQueue = (f: VerificationFilters) =>
  useQuery({ queryKey: directoryKeys.verification(f), queryFn: () => directoryService.listVerification(f), placeholderData: keepPreviousData });

/** `request` = the id is a verification request (opened from the Verification tab). */
export const useBusiness = (id: string, request = false) =>
  useQuery({ queryKey: directoryKeys.business(id, request), queryFn: () => (request ? directoryService.getRequest(id) : directoryService.getBusiness(id)) });

export const useServices = (f: ServiceFilters) =>
  useQuery({ queryKey: directoryKeys.services(f), queryFn: () => directoryService.listServices(f), placeholderData: keepPreviousData });

export const useOfficialServices = (enabled = true) =>
  useQuery({ queryKey: directoryKeys.official(), queryFn: () => directoryService.officialServices(), enabled });

export const useBusinessesUsing = (name: string | null) =>
  useQuery({ queryKey: directoryKeys.using(name ?? ""), queryFn: () => directoryService.businessesUsing(name ?? ""), enabled: name !== null });

function useDirectoryMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: directoryKeys.all });
      // Directory decisions are written to the Settings audit log.
      void qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });
}

export const useVerifyBusiness = () => useDirectoryMutation((requestId: string) => directoryService.verify(requestId));
export const useAskForChanges = () =>
  useDirectoryMutation((v: { requestId: string; reason: string; note: string }) => directoryService.askForChanges(v.requestId, v.reason, v.note));
export const useRejectBusiness = () =>
  useDirectoryMutation((v: { requestId: string; reason: string; note: string }) => directoryService.reject(v.requestId, v.reason, v.note));
export const useRemoveTick = () => useDirectoryMutation((v: { id: string; note: string }) => directoryService.removeTick(v.id, v.note));
export const useArchiveBusiness = () => useDirectoryMutation((id: string) => directoryService.archive(id));
export const useRestoreBusiness = () => useDirectoryMutation((id: string) => directoryService.restore(id));
export const useDeleteBusiness = () => useDirectoryMutation((id: string) => directoryService.remove(id));
export const useMessageOwner = () =>
  useDirectoryMutation((v: { id: string; channel: MessageChannel; subject: string; body: string }) => directoryService.messageOwner(v.id, v));

export const useAddService = () => useDirectoryMutation((v: { name: string; category: string }) => directoryService.addService(v.name, v.category));
export const useUpdateService = () => useDirectoryMutation((v: { id: string; name?: string; category?: string }) => directoryService.updateService(v.id, v));
export const useMakeOfficial = () => useDirectoryMutation((v: { id: string; name?: string; category?: string }) => directoryService.makeOfficial(v.id, v));
export const useRetireService = () => useDirectoryMutation((id: string) => directoryService.retire(id));
export const useUnretireService = () => useDirectoryMutation((id: string) => directoryService.unretire(id));
export const useMergeServices = () =>
  useDirectoryMutation((v: { ids: string[]; keepId: string; name?: string }) => directoryService.merge(v.ids, v.keepId, v.name));
export const useDeleteService = () => useDirectoryMutation((id: string) => directoryService.deleteService(id));
