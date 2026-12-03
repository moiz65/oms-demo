import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchTrackingSettings } from "@/lib/api";

export function useTrackingSettings() {
  const query = useQuery({
    queryKey: ["tracking-settings"],
    queryFn: fetchTrackingSettings,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (query.error) console.error("Unable to load restaurant settings", query.error);
  }, [query.error]);

  return query;
}
