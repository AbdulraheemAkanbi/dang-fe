import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { directoryService } from "../api/directory.service";
import type { Business, BusinessFilters, Service, ServiceFilters, VerificationFilters } from "../types";

export const directoryKeys = {
  all: ["directory"] as const,
  stats: () => [...directoryKeys.all, "stats"] as const,
  businesses: (f: BusinessFilters) => [...directoryKeys.all, "businesses", f] as const,
  verification: (f: VerificationFilters) => [...directoryKeys.all, "verification", f] as const,
  business: (id: string) => [...directoryKeys.all, "business", id] as const,
  services: (f: ServiceFilters) => [...directoryKeys.all, "services", f] as const,
  official: () => [...directoryKeys.all, "official"] as const,
  using: (id: string) => [...directoryKeys.all, "using", id] as const,
};

export const useDirectoryStats = () => useQuery({ queryKey: directoryKeys.stats(), queryFn: () => directoryService.getStats() });

export const useBusinesses = (f: BusinessFilters) =>
  useQuery({ queryKey: directoryKeys.businesses(f), queryFn: () => directoryService.listBusinesses(f), placeholderData: keepPreviousData });

export const useVerificationQueue = (f: VerificationFilters) =>
  useQuery({ queryKey: directoryKeys.verification(f), queryFn: () => directoryService.listVerification(f), placeholderData: keepPreviousData });

export const useBusiness = (id: string) => useQuery({ queryKey: directoryKeys.business(id), queryFn: () => directoryService.getBusiness(id) });

export const useServices = (f: ServiceFilters) =>
  useQuery({ queryKey: directoryKeys.services(f), queryFn: () => directoryService.listServices(f), placeholderData: keepPreviousData });

export const useOfficialServices = (enabled = true) =>
  useQuery({ queryKey: directoryKeys.official(), queryFn: () => directoryService.officialServices(), enabled });

export const useBusinessesUsing = (id: string | null) =>
  useQuery({ queryKey: directoryKeys.using(id ?? ""), queryFn: () => directoryService.businessesUsing(id ?? ""), enabled: id !== null });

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

export const useVerifyBusiness = () => useDirectoryMutation((id: string) => directoryService.verify(id));
export const useAskForChanges = () =>
  useDirectoryMutation((v: { id: string; reason: string; note: string }) => directoryService.askForChanges(v.id, v.reason, v.note));
export const useUndoChanges = () =>
  useDirectoryMutation((v: { id: string; previous: NonNullable<Business["verification"]> }) => directoryService.undoChanges(v.id, v.previous));
export const useRejectBusiness = () =>
  useDirectoryMutation((v: { id: string; reason: string; note: string }) => directoryService.reject(v.id, v.reason, v.note));
export const useRemoveTick = () => useDirectoryMutation((v: { id: string; note: string }) => directoryService.removeTick(v.id, v.note));
export const useArchiveBusiness = () => useDirectoryMutation((id: string) => directoryService.archive(id));
export const useRestoreBusiness = () => useDirectoryMutation((id: string) => directoryService.restore(id));
export const useDeleteBusiness = () => useDirectoryMutation((id: string) => directoryService.remove(id));
export const useMessageOwner = () => useDirectoryMutation((v: { id: string; message: string }) => directoryService.messageOwner(v.id, v.message));

export const useAddService = () => useDirectoryMutation((v: { name: string; category: string }) => directoryService.addService(v.name, v.category));
export const useUpdateService = () =>
  useDirectoryMutation((v: { id: string; name?: string; category?: string; status?: Service["status"] }) => directoryService.updateService(v.id, v));
export const useMergeServices = () =>
  useDirectoryMutation((v: { ids: string[]; keepId: string; name: string }) => directoryService.merge(v.ids, v.keepId, v.name));
export const useDeleteService = () => useDirectoryMutation((id: string) => directoryService.deleteService(id));
