import { BOOKING_RULES, BOOKING_TERMS_VERSION, EQUIPMENT_CODES, type EquipmentCode } from "@abucaynon/shared";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { Building2, CircleAlert, Tent } from "lucide-react-native";
import { useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { useSideGutters } from "@/lib/layout";
import { ChairIcon } from "@/components/icons/ChairIcon";
import { TableIcon } from "@/components/icons/TableIcon";
import { MonthCalendar } from "@/components/ui/MonthCalendar";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FloatingFooter } from "@/components/ui/FloatingFooter";
import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { ApiError, errorMessageKey } from "@/lib/api";
import { manilaDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useCreateEquipmentBooking, useEquipmentAvailability } from "../api";
import { TermsAgreement } from "../components/TermsAgreement";
import { linesSummary } from "../components/BookingCard";
import { Stepper } from "../components/Stepper";
import { addDays, formatDay } from "../format";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const ICONS: Record<EquipmentCode, { icon: IconComponent; color: string; tint: string }> = {
  chairs: { icon: ChairIcon, color: "#1557B0", tint: "#E3EEFC" },
  tables: { icon: TableIcon, color: "#C25100", tint: "#FFE9D6" },
  tents: { icon: Tent, color: "#A15C00", tint: "#FFF4DC" },
};

type Quantities = Partial<Record<EquipmentCode, number>>;

/**
 * Equipment Rental (design: "Equipment Rental"): pick the first day and how
 * many days, then how many chairs, tables and tents. Shows what is free for
 * the whole range; pickup and return are at the hall.
 */
export function EquipmentBookingScreen() {
  const { t } = useTranslation();
  const gutters = useSideGutters();
  const minDate = manilaDate(-BOOKING_RULES.minDaysAhead);
  const maxDate = manilaDate(-BOOKING_RULES.maxDaysAhead);
  const [startDate, setStartDate] = useState(minDate);
  const [days, setDays] = useState(1);
  const [qty, setQty] = useState<Quantities>({});
  const [footerHeight, setFooterHeight] = useState(0);
  const [purpose, setPurpose] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => Crypto.randomUUID());
  const endDate = addDays(startDate, days - 1);
  const availability = useEquipmentAvailability(startDate, endDate);
  const create = useCreateEquipmentBooking();
  useRefreshOnFocus(availability.refetch);

  const items = availability.data?.items ?? [];
  const lines = EQUIPMENT_CODES.flatMap((code) => {
    const n = qty[code] ?? 0;
    const available = items.find((i) => i.code === code)?.available ?? 0;
    return n > 0 ? [{ itemCode: code, qty: Math.min(n, available) }] : [];
  }).filter((l) => l.qty > 0);
  const rangeLabel = days === 1 ? formatDay(startDate) : `${formatDay(startDate)} – ${formatDay(endDate)}`;

  const touched = () => {
    setError(null);
    setIdempotencyKey(Crypto.randomUUID());
  };

  const book = async () => {
    try {
      const booking = await create.mutateAsync({
        input: { startDate, endDate, lines, purpose: purpose.trim() || undefined, termsVersion: BOOKING_TERMS_VERSION },
        idempotencyKey,
      });
      setConfirming(false);
      router.replace({ pathname: "/services/bookings/[id]", params: { id: booking.id, sent: "1" } });
    } catch (err) {
      setConfirming(false);
      setError(errorMessageKey(err));
      if (err instanceof ApiError && err.code === "BOOKING_CONFLICT") void availability.refetch();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: spacing.screenX, ...gutters, gap: spacing.md, paddingBottom: footerHeight + spacing.md }}
        scrollIndicatorInsets={{ bottom: footerHeight }}
      >
        <SectionHeader title={t("bookings.equipmentForm.firstDay")} />
        <MonthCalendar
          value={startDate}
          rangeEnd={endDate}
          onChange={(next) => {
            setStartDate(next);
            touched();
          }}
          minDate={minDate}
          maxDate={maxDate}
        />

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radii.lg,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.background,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.label, { color: colors.navy }]}>{t("bookings.equipmentForm.howManyDays")}</Text>
            <Text style={[typography.caption, { color: colors.primary }]}>{rangeLabel}</Text>
          </View>
          <Stepper
            label={t("bookings.equipmentForm.days")}
            value={days}
            min={1}
            max={BOOKING_RULES.maxEquipmentDays}
            onChange={(next) => {
              setDays(next);
              touched();
            }}
          />
        </View>

        <SectionHeader title={t("bookings.equipmentForm.items")} />
        {availability.isPending ? (
          <LoadingState />
        ) : availability.isError ? (
          <ErrorState messageKey={errorMessageKey(availability.error)} onRetry={() => void availability.refetch()} />
        ) : (
          <View style={{ gap: spacing.sm }}>
            {items.map((item) => {
              const look = ICONS[item.code];
              const Icon = look.icon;
              const name = t(`bookings.${item.code}`);
              const value = Math.min(qty[item.code] ?? 0, item.available);
              return (
                <View
                  key={item.code}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm,
                    padding: spacing.md,
                    borderRadius: radii.lg,
                    borderWidth: 1.5,
                    borderColor: value > 0 ? colors.primary : colors.border,
                    backgroundColor: colors.background,
                  }}
                >
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 24,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: look.tint,
                    }}
                  >
                    <Icon size={26} color={look.color} strokeWidth={2.25} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[typography.label, { color: colors.navy }]}>{name}</Text>
                    <Text
                      style={[
                        typography.caption,
                        { color: item.available > 0 ? colors["text-secondary"] : colors.error },
                      ]}
                    >
                      {item.available > 0
                        ? t("bookings.equipmentForm.availableOf", {
                            available: item.available,
                            total: item.totalOwned,
                            rented: item.totalOwned - item.available,
                          })
                        : t("bookings.equipmentForm.noneLeft")}
                    </Text>
                  </View>
                  <Stepper
                    label={name}
                    value={value}
                    max={item.available}
                    step={item.code === "chairs" ? 5 : 1}
                    onChange={(next) => {
                      setQty((q) => ({ ...q, [item.code]: next }));
                      touched();
                    }}
                  />
                </View>
              );
            })}
          </View>
        )}

        <FormField
          label={t("bookings.equipmentForm.purpose")}
          optionalLabel={t("common.optional")}
          placeholder={t("bookings.equipmentForm.purposePlaceholder")}
          value={purpose}
          onChangeText={(v) => {
            setPurpose(v);
            touched();
          }}
          maxLength={BOOKING_RULES.purposeMax}
        />

        <View
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            padding: spacing.md,
            borderRadius: radii.md,
            backgroundColor: colors["accent-surface"],
          }}
        >
          <Building2 size={22} color={colors.warning} />
          <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>
            {t("bookings.equipmentForm.pickupNote")}
          </Text>
        </View>

        <TermsAgreement agreed={agreed} onChange={setAgreed} />

        {error ? (
          <View
            accessibilityRole="alert"
            style={{
              flexDirection: "row",
              gap: spacing.sm,
              padding: spacing.md,
              borderRadius: radii.md,
              backgroundColor: colors["error-surface"],
            }}
          >
            <CircleAlert size={20} color={colors.error} />
            <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{t(error)}</Text>
          </View>
        ) : null}
      </ScrollView>

      <FloatingFooter onHeight={setFooterHeight}>
        <PrimaryButton
          label={lines.length > 0 ? t("bookings.equipmentForm.submit") : t("bookings.equipmentForm.pickItems")}
          disabled={lines.length === 0 || !agreed}
          onPress={() => setConfirming(true)}
        />
      </FloatingFooter>

      <ConfirmationDialog
        visible={confirming}
        title={t("bookings.equipmentForm.confirmTitle")}
        message={t("bookings.equipmentForm.confirmBody", { items: linesSummary(t, lines), range: rangeLabel })}
        confirmLabel={t("bookings.equipmentForm.confirm")}
        cancelLabel={t("common.cancel")}
        loading={create.isPending}
        onConfirm={() => void book()}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
