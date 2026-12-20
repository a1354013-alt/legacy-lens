import { useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";

export function useProjectRefresh(jobKey: string, polling: boolean) {
  const utils = trpc.useUtils();
  const previousJob = useRef(jobKey);
  useEffect(() => {
    if (previousJob.current === jobKey) return;
    previousJob.current = jobKey;
    if (polling) return;
    void utils.analysis.invalidate();
    void utils.projects.list.invalidate();
  }, [jobKey, polling, utils]);
}
