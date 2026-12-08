import { DOCUMENT_TYPE_CODES } from "@abucaynon/shared";
import { FileText } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { ServiceModule } from "../components/ServiceModule";

export function RequestsScreen() {
  const { t } = useTranslation();
  return (
    <ServiceModule
      intro={t("services.documents.intro")}
      optionsTitle={t("services.documents.optionsTitle")}
      options={DOCUMENT_TYPE_CODES.map((code) => ({
        key: code,
        label: t(`documents.${code}`),
        description: t(`documents.descriptions.${code}`),
        icon: FileText,
      }))}
      actionLabel={t("services.documents.action")}
      permission="requests.create"
      kinds={["request"]}
      emptyTitle={t("services.documents.empty")}
    />
  );
}
