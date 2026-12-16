import type { ReportLocation } from "@abucaynon/shared";

import { CoordinatesCard } from "./CoordinatesCard";

/** react-native-maps has no web build, so the hall desktop shows the pin as coordinates. */
export const MAPS_AVAILABLE = false;

export function ReportMap({ location }: { location: ReportLocation; onMove?: (location: ReportLocation) => void; height?: number }) {
  return <CoordinatesCard location={location} />;
}
