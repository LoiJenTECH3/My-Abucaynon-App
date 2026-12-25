import { BellRing } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InfoButton } from "@/components/ui/InfoButton";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Text } from "@/components/ui/Text";
import { colors, spacing } from "@/theme";

import { useCanAskForPush, useEnablePush, usePushPrefs } from "../push";

/**
 * Home card that asks for notification permission after onboarding (never on
 * first launch), explaining why before the system prompt. Hidden once the
 * phone has answered, or after "Not now".
 */
export function PushPromptCard() {
  const { t } = useTranslation();
  const [canAsk, setCanAsk] = useCanAskForPush();
  const dismissed = usePushPrefs((s) => s.promptDismissed);
  const dismiss = usePushPrefs((s) => s.dismissPrompt);
  const enable = useEnablePush();
  const [busy, setBusy] = useState(false);

  if (!canAsk || dismissed) return null;
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <BellRing size={26} color={colors.primary} />
        <Text variant="sectionTitle" color="navy" style={{ flex: 1 }}>
          {t("push.promptTitle")}
        </Text>
        <InfoButton title={t("push.promptTitle")} body={t("push.promptBody")} />
      </View>
      <PrimaryButton
        label={t("push.enable")}
        loading={busy}
        onPress={() => {
          setBusy(true);
          // Whatever the answer, the system won't ask again: hide the card.
          void enable().finally(() => {
            setBusy(false);
            setCanAsk(false);
          });
        }}
      />
      <Button variant="text" label={t("push.notNow")} onPress={dismiss} />
    </Card>
  );
}
