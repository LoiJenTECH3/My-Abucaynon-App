import { REPORT_CATEGORY_CODES } from "@abucaynon/shared";
import { TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { ServiceModule } from "../components/ServiceModule";

export function ReportsScreen() {
  const { t } = useTranslation();
  return (
    <ServiceModule
      intro={t("services.reports.intro")}
      optionsTitle={t("services.reports.optionsTitle")}
      options={REPORT_CATEGORY_CODES.map((code) => ({
        key: code,
        label: t(`reports.categories.${code}`),
        icon: TriangleAlert,
      }))}
      actionLabel={t("services.reports.action")}
      permission="reports.create"
      kinds={["report"]}
      emptyTitle={t("services.reports.empty")}
    />
  );
}
