import { useQuery } from "@tanstack/react-query";
import { currentProfileQueryOptions } from "@/lib/current-profile-query";

export function useCurrentProfile() {
  return useQuery(currentProfileQueryOptions);
}
