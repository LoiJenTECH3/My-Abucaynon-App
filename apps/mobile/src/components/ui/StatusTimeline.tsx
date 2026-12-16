import { Check } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { formatDateTime } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

export type TimelineStep = {
  key: string;
  label: string;
  /** ISO time the step happened; missing for upcoming steps. */
  at?: string;
  state: "done" | "current" | "upcoming";
  /** Extra text (e.g. a Needs Info / Rejected reason). */
  note?: string | null;
};

/**
 * Turns a status history into timeline steps: past steps are done, the latest
 * is current (or done when it is a final status), and the usual next steps on
 * `path` are shown as upcoming so residents know what comes next.
 */
export function buildTimeline<S extends string>(
  history: { status: S; at: string; reason?: string | null }[],
  path: readonly S[],
  finals: readonly S[],
  label: (status: S) => string,
): TimelineStep[] {
  const steps: TimelineStep[] = history.map((entry, i) => {
    const last = i === history.length - 1;
    return {
      key: `${entry.status}-${entry.at}-${i}`,
      label: label(entry.status),
      at: entry.at,
      note: entry.reason ?? null,
      state: last && !finals.includes(entry.status) ? "current" : "done",
    };
  });
  const latest = history.at(-1)?.status;
  if (latest === undefined || finals.includes(latest)) return steps;
  // Continue from the furthest point on the usual path (Needs Info resumes after review).
  const reached = history.reduce((max, entry) => Math.max(max, path.indexOf(entry.status)), -1);
  for (const status of path.slice(reached + 1)) {
    steps.push({ key: `next-${status}`, label: label(status), state: "upcoming" });
  }
  return steps;
}

function Dot({ state }: { state: TimelineStep["state"] }) {
  if (state === "done") {
    return (
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: colors.success,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Check size={18} color="#FFFFFF" strokeWidth={3} />
      </View>
    );
  }
  if (state === "current") {
    return (
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: colors.primary,
          borderWidth: 4,
          borderColor: colors["primary-surface"],
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 3,
        borderColor: colors["field-border"],
        backgroundColor: colors.background,
      }}
    />
  );
}

/** Vertical status timeline: green check = done, blue = now, grey = still to come. */
export function StatusTimeline({ steps }: { steps: TimelineStep[] }) {
  const { t } = useTranslation();
  return (
    <View>
      {steps.map((step, i) => {
        const next = steps[i + 1];
        const stateLabel = t(`timeline.${step.state}`);
        const when = step.at ? formatDateTime(step.at) : t("timeline.waiting");
        return (
          <View
            key={step.key}
            accessible
            accessibilityLabel={[step.label, stateLabel, when, step.note].filter(Boolean).join(". ")}
            style={{ flexDirection: "row", gap: spacing.md }}
          >
            <View style={{ alignItems: "center", width: 28 }}>
              <Dot state={step.state} />
              {next ? (
                <View
                  style={{
                    flex: 1,
                    width: 3,
                    minHeight: 20,
                    backgroundColor: next.state === "upcoming" ? colors["field-border"] : colors.success,
                  }}
                />
              ) : null}
            </View>
            <View style={{ flex: 1, gap: 2, paddingBottom: next ? spacing.md : 0 }}>
              <Text
                style={[
                  typography.label,
                  { color: step.state === "upcoming" ? colors["text-secondary"] : step.state === "current" ? colors.primary : colors.navy },
                ]}
              >
                {step.label}
              </Text>
              <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{when}</Text>
              {step.note ? <Text style={[typography.body, { color: colors["text-primary"] }]}>{step.note}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
