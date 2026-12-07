"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeImpact, ChangeProposal } from "../domain/changeImpact";
import { previewChangeImpactAction } from "./changeImpactActions";

export function useChangeImpact(proposal: ChangeProposal | null) {
  const key = JSON.stringify(proposal);
  const [revision, setRevision] = useState(0);
  const query = useMemo(() => ({ key, revision }), [key, revision]);
  const [state, setState] = useState<{
    query: typeof query | null;
    impact: ChangeImpact | null;
  }>({ query: null, impact: null });
  useEffect(() => {
    if (query.key === "null") return;
    let active = true;
    const timer = setTimeout(() => {
      previewChangeImpactAction(JSON.parse(query.key))
        .then((impact) => {
          if (active) setState({ query, impact });
        })
        .catch(() => {
          if (active) setState({ query, impact: null });
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);
  const current = state.query === query;
  const impact = current ? state.impact : null;
  return {
    impact,
    pending: proposal !== null && !current,
    ready: Boolean(impact?.complete && !impact.issues.some((i) => i.severity === "block")),
    refresh: () => setRevision((n) => n + 1),
  };
}
