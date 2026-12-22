import { Link } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";

export function SiteLinks() {
  const { tr } = useI18n();
  return (
    <nav
      aria-label={tr("Platform information", "معلومات المنصة")}
      className="flex flex-wrap gap-x-5 gap-y-2"
    >
      <Link to="/demo">{tr("Interactive tour", "جولة تفاعلية")}</Link>
      <Link to="/privacy">{tr("Privacy", "الخصوصية")}</Link>
      <Link to="/terms">{tr("Learning boundaries", "حدود الاستخدام")}</Link>
      <Link to="/support">{tr("Help and feedback", "المساعدة والملاحظات")}</Link>
    </nav>
  );
}
