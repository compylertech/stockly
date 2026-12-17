// @ts-nocheck
import { useOutletContext } from "../../compat/router";
import ReportsView from "../../reports/Reports";

export default function Reports() {
  const { selectedReport } = useOutletContext();
  return <ReportsView report={selectedReport} />;
}
