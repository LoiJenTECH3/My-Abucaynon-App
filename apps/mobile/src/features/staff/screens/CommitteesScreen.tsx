import { COMMITTEE_NAME_MAX, REPORT_CATEGORY_CODES, type Committee, type ReportCategoryCode } from "@abucaynon/shared";
import { Pencil, Plus, Trash2, UserPlus, UsersRound } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View, useWindowDimensions } from "react-native";

import { DesktopPageShell } from "@/components/navigation/DesktopPageShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { CATEGORY_ICONS } from "@/features/reports/categoryIcons";
import { errorMessageKey } from "@/lib/api";
import { colors, spacing, typography } from "@/theme";

import {
  useCommitteeCandidates,
  useCommitteeMember,
  useCommittees,
  useDeleteCommittee,
  useSaveCommittee,
  useSetCategoryCommittee,
} from "../api";
import { DESKTOP_MAX_WIDTH, DESKTOP_WIDTH } from "./StaffDesktopDashboard";

type Pending = { kind: "add"; committee: Committee } | { kind: "remove"; committee: Committee; userId: string; name: string };
/** null = a new committee. */
type Naming = { committee: Committee | null };

/**
 * Super Admin → Committees: who sits on each committee. A report is assigned to a
 * member of its category's committee, so this decides who can be given what.
 */
export function CommitteesScreen() {
  const { t } = useTranslation();
  const committees = useCommittees();
  const wide = useWindowDimensions().width >= DESKTOP_WIDTH;
  const [pending, setPending] = useState<Pending | null>(null);
  const [naming, setNaming] = useState<Naming | null>(null);
  const [deleting, setDeleting] = useState<Committee | null>(null);
  const [mapping, setMapping] = useState<ReportCategoryCode | null>(null);

  return (
    <DesktopPageShell clock title={t("staff.committees.title")} subtitle={t("staff.committees.subtitle")}>
      <Screen
        edges={[]}
        background={wide ? "transparent" : undefined}
        onRefresh={() => void committees.refetch()}
        refreshing={committees.isRefetching}
        contentStyle={wide ? { paddingLeft: spacing.xl, paddingRight: spacing.xl } : { gap: spacing.md }}
      >
        <View style={wide ? { width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", marginBottom: spacing.md } : undefined}>
          <Button label={t("staff.committees.new")} icon={Plus} onPress={() => setNaming({ committee: null })} />
        </View>
        {committees.isPending ? (
          <LoadingState />
        ) : committees.isError ? (
          <ErrorState messageKey={errorMessageKey(committees.error)} onRetry={() => void committees.refetch()} />
        ) : committees.data.length === 0 ? (
          <EmptyState icon={UsersRound} title={t("staff.committees.emptyTitle")} body={t("staff.committees.emptyBody")} />
        ) : (
          <>
          <View style={wide ? { width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", marginBottom: spacing.lg } : undefined}>
            <ProblemTypes committees={committees.data} onChange={setMapping} />
          </View>
          <View
            style={
              wide
                ? { width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing.lg }
                : { gap: spacing.md }
            }
          >
            {committees.data.map((c) => (
              <View key={c.id} style={wide ? { flexBasis: "45%", flexGrow: 1 } : undefined}>
                <CommitteeCard
                  committee={c}
                  onAdd={() => setPending({ kind: "add", committee: c })}
                  onRemove={(userId, name) => setPending({ kind: "remove", committee: c, userId, name })}
                  onRename={() => setNaming({ committee: c })}
                  onDelete={() => setDeleting(c)}
                />
              </View>
            ))}
          </View>
          </>
        )}
      </Screen>
      {pending ? <MemberDialog pending={pending} onClose={() => setPending(null)} /> : null}
      {naming ? <NameDialog committee={naming.committee} onClose={() => setNaming(null)} /> : null}
      {deleting ? <DeleteDialog committee={deleting} onClose={() => setDeleting(null)} /> : null}
      {mapping && committees.data ? (
        <MappingDialog code={mapping} committees={committees.data} onClose={() => setMapping(null)} />
      ) : null}
    </DesktopPageShell>
  );
}

function CommitteeCard({
  committee,
  onAdd,
  onRemove,
  onRename,
  onDelete,
}: {
  committee: Committee;
  onAdd: () => void;
  onRemove: (userId: string, name: string) => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const covers = committee.categoryCodes.map((code) => t(`reports.categories.${code}`)).join(", ");
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flex: 1 }]}>
            {committee.name}
          </Text>
          <Button label={t("staff.committees.rename")} icon={Pencil} variant="text" onPress={onRename} />
        </View>
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
          {covers ? t("staff.committees.covers", { list: covers }) : t("staff.committees.coversNone")}
        </Text>
      </View>
      {committee.members.length === 0 ? (
        <Text style={[typography.body, { color: colors.warning }]}>{t("staff.committees.noMembers")}</Text>
      ) : (
        committee.members.map((m) => (
          <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.body, { color: colors["text-primary"] }]}>{m.name}</Text>
              <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t(`roles.${m.role}`)}</Text>
            </View>
            <Button
              label={t("staff.committees.remove")}
              variant="text"
              onPress={() => onRemove(m.id, m.name)}
            />
          </View>
        ))
      )}
      <Button label={t("staff.committees.add")} icon={UserPlus} variant="secondary" onPress={onAdd} />
      {/* Only a committee no problem type points to can go (the API refuses the rest). */}
      {committee.categoryCodes.length === 0 ? (
        <Button label={t("staff.committees.delete")} icon={Trash2} variant="text" onPress={onDelete} />
      ) : null}
    </Card>
  );
}

function MemberDialog({ pending, onClose }: { pending: Pending; onClose: () => void }) {
  const { t } = useTranslation();
  const change = useCommitteeMember();
  const adding = pending.kind === "add";
  const candidates = useCommitteeCandidates(adding);
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const memberIds = new Set(pending.committee.members.map((m) => m.id));
  const options = (candidates.data ?? []).filter((c) => !memberIds.has(c.id));

  return (
    <ConfirmationDialog
      visible
      title={adding ? t("staff.committees.addTitle", { name: pending.committee.name }) : t("staff.committees.removeTitle")}
      message={
        adding
          ? t("staff.committees.addBody")
          : t("staff.committees.removeBody", { name: pending.name, committee: pending.committee.name })
      }
      confirmLabel={adding ? t("staff.committees.add") : t("staff.committees.remove")}
      cancelLabel={t("common.cancel")}
      destructive={!adding}
      loading={change.isPending}
      confirmDisabled={adding && !userId}
      onConfirm={() => {
        const target = adding ? userId : pending.userId;
        if (!target) return;
        setError(null);
        change.mutate(
          { committeeId: pending.committee.id, userId: target, remove: !adding },
          { onSuccess: onClose, onError: (e) => setError(errorMessageKey(e)) },
        );
      }}
      onCancel={onClose}
    >
      {adding ? (
        candidates.isPending ? (
          <LoadingState />
        ) : options.length === 0 ? (
          <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("staff.committees.noCandidates")}</Text>
        ) : (
          <ChoiceGroup
            label={t("staff.committees.pick")}
            columns={1}
            options={options.map((c) => ({ value: c.id, label: `${c.name} · ${t(`roles.${c.role}`)}` }))}
            value={userId}
            onChange={setUserId}
          />
        )
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
          {t(error)}
        </Text>
      ) : null}
    </ConfirmationDialog>
  );
}

/** New committee (committee = null) or rename one. */
function NameDialog({ committee, onClose }: { committee: Committee | null; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveCommittee(committee?.id);
  const [name, setName] = useState(committee?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const trimmed = name.trim();
  return (
    <ConfirmationDialog
      visible
      title={committee ? t("staff.committees.renameTitle") : t("staff.committees.newTitle")}
      message={committee ? t("staff.committees.renameBody") : t("staff.committees.newBody")}
      confirmLabel={t("staff.committees.save")}
      cancelLabel={t("common.cancel")}
      loading={save.isPending}
      confirmDisabled={trimmed.length < 2 || trimmed === committee?.name}
      onConfirm={() => {
        setError(null);
        save.mutate(trimmed, { onSuccess: onClose, onError: (e) => setError(errorMessageKey(e)) });
      }}
      onCancel={onClose}
    >
      <FormField
        label={t("staff.committees.nameLabel")}
        placeholder={t("staff.committees.namePlaceholder")}
        value={name}
        onChangeText={setName}
        maxLength={COMMITTEE_NAME_MAX}
        autoFocus
      />
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
          {t(error)}
        </Text>
      ) : null}
    </ConfirmationDialog>
  );
}

function DeleteDialog({ committee, onClose }: { committee: Committee; onClose: () => void }) {
  const { t } = useTranslation();
  const remove = useDeleteCommittee();
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmationDialog
      visible
      title={t("staff.committees.deleteTitle", { name: committee.name })}
      message={t("staff.committees.deleteBody", { count: committee.members.length })}
      confirmLabel={t("staff.committees.delete")}
      cancelLabel={t("common.cancel")}
      destructive
      loading={remove.isPending}
      onConfirm={() => {
        setError(null);
        remove.mutate(committee.id, { onSuccess: onClose, onError: (e) => setError(errorMessageKey(e)) });
      }}
      onCancel={onClose}
    >
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
          {t(error)}
        </Text>
      ) : null}
    </ConfirmationDialog>
  );
}

const committeeOf = (committees: Committee[], code: ReportCategoryCode) => committees.find((c) => c.categoryCodes.includes(code));

/** Which committee each problem type's reports go to. */
function ProblemTypes({ committees, onChange }: { committees: Committee[]; onChange: (code: ReportCategoryCode) => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("staff.committees.problemTypes")} info={t("staff.committees.problemTypesInfo")} />
      <Card style={{ gap: spacing.sm }}>
        {REPORT_CATEGORY_CODES.map((code) => {
          const Icon = CATEGORY_ICONS[code];
          const label = t(`reports.categories.${code}`);
          const committee = committeeOf(committees, code);
          return (
            <View key={code} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <Icon size={22} color={colors.warning} />
              <View style={{ flex: 1 }}>
                <Text style={[typography.body, { color: colors["text-primary"] }]}>{label}</Text>
                <Text style={[typography.caption, { color: committee ? colors["text-secondary"] : colors.warning }]}>
                  {committee ? committee.name : t("staff.committees.noCommittee")}
                </Text>
              </View>
              <Button label={t("staff.committees.change")} variant="text" onPress={() => onChange(code)} />
            </View>
          );
        })}
      </Card>
    </View>
  );
}

function MappingDialog({ code, committees, onClose }: { code: ReportCategoryCode; committees: Committee[]; onClose: () => void }) {
  const { t } = useTranslation();
  const set = useSetCategoryCommittee();
  const current = committeeOf(committees, code)?.id;
  const [committeeId, setCommitteeId] = useState<number | undefined>(current);
  const [error, setError] = useState<string | null>(null);
  const label = t(`reports.categories.${code}`);
  return (
    <ConfirmationDialog
      visible
      title={t("staff.committees.mappingTitle", { type: label })}
      message={t("staff.committees.mappingBody")}
      confirmLabel={t("staff.committees.save")}
      cancelLabel={t("common.cancel")}
      loading={set.isPending}
      confirmDisabled={committeeId === undefined || committeeId === current}
      onConfirm={() => {
        if (committeeId === undefined) return;
        setError(null);
        set.mutate({ code, committeeId }, { onSuccess: onClose, onError: (e) => setError(errorMessageKey(e)) });
      }}
      onCancel={onClose}
    >
      <ChoiceGroup
        label={t("staff.committees.committee")}
        columns={1}
        options={committees.map((c) => ({ value: c.id, label: c.name }))}
        value={committeeId}
        onChange={setCommitteeId}
      />
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
          {t(error)}
        </Text>
      ) : null}
    </ConfirmationDialog>
  );
}
