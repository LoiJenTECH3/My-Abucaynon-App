import { zodResolver } from "@hookform/resolvers/zod";
import {
  ID_TYPES,
  verifyResidentSchema,
  type ResidentDetail,
  type VerifyResidentData,
  type VerifyResidentInput,
} from "@abucaynon/shared";
import { useLocalSearchParams } from "expo-router";
import { CircleCheck, Flag, LockKeyhole, ShieldCheck } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SelectField } from "@/components/ui/SelectField";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { useCan, useMe } from "@/features/me/api";
import { errorMessageKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

import { useFlagResident, useResident, useVerifyResident } from "../api";
import { FlagDialog } from "../components/FlagDialog";
import { DESKTOP_MAX_WIDTH, useStaffGrid } from "./StaffDesktopDashboard";

function fullName(r: ResidentDetail) {
  return [r.firstName, r.middleName, r.lastName, r.suffix].filter(Boolean).join(" ");
}

/** `half`: on the desktop, fields sit two to a row. */
function Field({ label, value, half }: { label: string; value: string; half?: boolean }) {
  return (
    <View style={{ gap: 2, ...(half ? { flexBasis: "45%", flexGrow: 1 } : null) }}>
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

function Note({ icon: Icon, tone, text }: { icon: typeof ShieldCheck; tone: "info" | "success" | "error"; text: string }) {
  return (
    <View
      accessibilityRole={tone === "success" ? "alert" : undefined}
      style={{ flexDirection: "row", gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors[`${tone}-surface`] }}
    >
      <Icon size={22} color={colors[tone]} />
      <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{text}</Text>
    </View>
  );
}

/**
 * Staff → Residents → one record. Opening it is audited by the API (resident PII).
 * Staff with `residents.verify` record the ID type and last 4 characters, then
 * confirm; the resident is notified.
 */
export function ResidentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resident = useResident(id);

  if (resident.isPending) return <LoadingState fullScreen />;
  if (resident.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(resident.error)} onRetry={() => void resident.refetch()} />;
  }
  return <ResidentView resident={resident.data} onRefresh={() => void resident.refetch()} refreshing={resident.isRefetching} />;
}

function ResidentView({ resident, onRefresh, refreshing }: { resident: ResidentDetail; onRefresh: () => void; refreshing: boolean }) {
  const { t } = useTranslation();
  const canVerify = useCan("residents.verify");
  const canFlag = useCan("reports.assign");
  const flag = useFlagResident(resident.id);
  const [flagging, setFlagging] = useState(false);
  const { data: me } = useMe();
  const [justVerified, setJustVerified] = useState(false);
  const name = fullName(resident);
  const wide = Boolean(useStaffGrid().columns);

  const notes = (
    <>
      <Note icon={LockKeyhole} tone="info" text={t("staff.residents.privacyNote")} />
      {justVerified ? <Note icon={CircleCheck} tone="success" text={t("staff.residents.verifiedDone", { name })} /> : null}
      {resident.flaggedAt ? (
        <Note
          icon={Flag}
          tone="error"
          text={t("staff.flag.flaggedOn", { date: formatDate(resident.flaggedAt), reason: resident.flagReason ?? "—" })}
        />
      ) : null}
      {canFlag && resident.id !== me?.id ? (
        <Button
          label={t(resident.flaggedAt ? "staff.flag.unflag" : "staff.flag.flag")}
          icon={Flag}
          variant={resident.flaggedAt ? "secondary" : "text"}
          onPress={() => setFlagging(true)}
        />
      ) : null}
      {flagging ? (
        <FlagDialog
          flagged={resident.flaggedAt !== null}
          loading={flag.isPending}
          onSubmit={(input, done) => flag.mutate(input, done)}
          onClose={() => setFlagging(false)}
        />
      ) : null}
    </>
  );
  const verify =
    resident.verifiedAt || !canVerify ? null : resident.id === me?.id ? (
      <Note icon={ShieldCheck} tone="info" text={t("staff.residents.selfNote")} />
    ) : (
      <VerifyForm resident={resident} name={name} onVerified={() => setJustVerified(true)} />
    );
  const record = (
    <Card style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.navy }]}>
          {name}
        </Text>
        <View style={{ alignSelf: "flex-start" }}>
          <VerificationBadge state={resident.verifiedAt ? "verified" : "pending"} />
        </View>
        {resident.verifiedAt ? (
          <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
            {resident.verifiedByName
              ? t("staff.residents.verifiedOn", { date: formatDate(resident.verifiedAt), name: resident.verifiedByName })
              : t("staff.residents.verifiedOnNoName", { date: formatDate(resident.verifiedAt) })}
          </Text>
        ) : null}
      </View>
      <View style={{ gap: spacing.md, ...(wide ? { flexDirection: "row", flexWrap: "wrap" } : null) }}>
        <Field half={wide} label={t("profileForm.birthdate")} value={formatDate(`${resident.birthdate}T00:00:00+08:00`)} />
        <Field half={wide} label={t("profileForm.sex")} value={t(`profileForm.${resident.sex}`)} />
        {resident.civilStatus ? (
          <Field half={wide} label={t("profileForm.civilStatus")} value={t(`profileForm.civilStatuses.${resident.civilStatus}`)} />
        ) : null}
        <Field half={wide} label={t("profileForm.purok")} value={resident.purokName} />
        <Field half={wide} label={t("profileForm.address")} value={resident.addressLine} />
        <Field half={wide} label={t("profileForm.phone")} value={resident.phone} />
        {resident.email ? <Field half={wide} label={t("profileForm.email")} value={resident.email} /> : null}
        <Field half={wide} label={t("staff.residents.role")} value={t(`roles.${resident.role}`)} />
        <Field half={wide} label={t("staff.residents.registered")} value={formatDate(resident.createdAt)} />
      </View>
    </Card>
  );

  return (
    <Screen
      edges={[]}
      onRefresh={onRefresh}
      refreshing={refreshing}
      contentStyle={wide ? { paddingLeft: spacing.xl, paddingRight: spacing.xl } : undefined}
    >
      {wide ? (
        // Hall desktop: the record on the left, the privacy note and the verify form beside it.
        <View style={{ width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", flexDirection: "row", alignItems: "flex-start", gap: spacing.lg }}>
          <View style={{ flex: 3, gap: spacing.md }}>{record}</View>
          <View style={{ flex: 2, gap: spacing.md }}>
            {notes}
            {verify}
          </View>
        </View>
      ) : (
        <>
          {notes}
          {record}
          {verify}
        </>
      )}
    </Screen>
  );
}

function VerifyForm({ resident, name, onVerified }: { resident: ResidentDetail; name: string; onVerified: () => void }) {
  const { t } = useTranslation();
  const verify = useVerifyResident(resident.id);
  const [pending, setPending] = useState<VerifyResidentData | null>(null);
  const { control, handleSubmit, formState } = useForm<VerifyResidentInput, unknown, VerifyResidentData>({
    resolver: zodResolver(verifyResidentSchema),
    defaultValues: { idLast4: "" },
  });
  const err = (field: keyof VerifyResidentInput) => {
    const message = formState.errors[field]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  return (
    <View style={{ gap: spacing.md }}>
      <SectionHeader title={t("staff.residents.verifyTitle")} />
      <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("staff.residents.verifyIntro")}</Text>
      <Controller
        control={control}
        name="idType"
        render={({ field }) => (
          <SelectField
            label={t("staff.residents.idType")}
            placeholder={t("staff.residents.idTypePlaceholder")}
            searchable
            options={ID_TYPES.map((type) => ({ value: type, label: t(`staff.idTypes.${type}`) }))}
            value={field.value}
            onChange={field.onChange}
            error={err("idType")}
          />
        )}
      />
      <Controller
        control={control}
        name="idLast4"
        render={({ field }) => (
          <FormField
            label={t("staff.residents.idLast4")}
            hint={t("staff.residents.idLast4Hint")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("idLast4")}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={4}
          />
        )}
      />
      {verify.isError ? <ErrorState messageKey={errorMessageKey(verify.error)} /> : null}
      <PrimaryButton label={t("staff.residents.verifyAction")} onPress={() => void handleSubmit(setPending)()} />

      <ConfirmationDialog
        visible={pending !== null}
        title={t("staff.residents.confirmTitle", { name })}
        message={t("staff.residents.confirmBody")}
        confirmLabel={t("staff.residents.verifyAction")}
        cancelLabel={t("common.cancel")}
        loading={verify.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return;
          verify.mutate(pending, {
            onSuccess: onVerified,
            onSettled: () => setPending(null),
          });
        }}
      />
    </View>
  );
}
