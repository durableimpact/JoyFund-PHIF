"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

type ParamValue = string | number | boolean | undefined;
type Params = Record<string, ParamValue>;
type ParamType = NumberConstructor | BooleanConstructor | readonly string[];
type Types = Record<string, ParamType | undefined>;

function serializeValue(value: ParamValue): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

function deserializeValue(raw: string, type: ParamType | undefined): ParamValue {
  if (type === Number) return Number(raw);
  if (type === Boolean) return raw === "true";
  return raw;
}

function readParams(initial: Params, types: Types): Params {
  if (typeof window === "undefined") return { ...initial };
  const search = new URLSearchParams(window.location.search);
  const result: Params = { ...initial };
  for (const key of Object.keys(initial)) {
    const raw = search.get(key);
    if (raw !== null) {
      result[key] = deserializeValue(raw, types[key]);
    }
  }
  return result;
}

function writeParams(next: Params, initial: Params): void {
  const url = new URL(window.location.href);

  for (const [key, value] of Object.entries(next)) {
    const serialized = serializeValue(value);
    const defaultVal = serializeValue(initial[key]);

    if (serialized === null || serialized === defaultVal) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, serialized);
    }
  }

  const newSearch = url.searchParams.toString();
  const currentSearch = new URLSearchParams(window.location.search).toString();

  if (newSearch !== currentSearch) {
    window.history.pushState({}, "", url.toString());
  }
}

export function useUrlSearchParams(
  initial: Params = {},
  types: Types = {},
): [Params, (next: Params) => void] {
  const [, forceUpdate] = useState(0);
  const [configuration] = useState(() => ({ initial, types }));
  const { initial: defaultParams, types: paramTypes } = configuration;
  const search =
    typeof window !== "undefined" ? window.location.search : "";

  const params = useMemo(
    () => readParams(defaultParams, paramTypes),
    [search, defaultParams, paramTypes],
  );

  const setParams = useCallback(
    (next: Params) => {
      writeParams(next, defaultParams);
      forceUpdate((n) => n + 1);
    },
    [defaultParams],
  );

  useEffect(() => {
    const onPopState = () => forceUpdate((n) => n + 1);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return [params, setParams];
}
