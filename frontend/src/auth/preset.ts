import { useQuery } from "@tanstack/react-query";

import { getPresets, type TradePreset } from "../api/business";
import { useBusiness } from "./session";

/** The trade preset of the logged-in business (sizes, what the asset is called, ...). */
export function usePreset(): TradePreset | undefined {
  const { data: business } = useBusiness();
  const { data: presets } = useQuery({
    queryKey: ["presets"],
    queryFn: getPresets,
    staleTime: Infinity, // presets only change with a deploy
  });
  return presets?.find((preset) => preset.key === business?.trade_preset);
}

export function sizeLabel(preset: TradePreset | undefined, key: string): string {
  return preset?.sizes.find((size) => size.key === key)?.label ?? key;
}
