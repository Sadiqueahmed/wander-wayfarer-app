/** Contributor credit (P8.3) for any rider: what they added and confirmed. */
import { useQuery } from "@tanstack/react-query";
import { fetchContributions } from "@/lib/contributions";

export function useContributions(userId: string | undefined) {
  return useQuery({
    queryKey: ["contributions", userId],
    queryFn: () => fetchContributions(userId!),
    enabled: !!userId,
    staleTime: 60_000,
  });
}
