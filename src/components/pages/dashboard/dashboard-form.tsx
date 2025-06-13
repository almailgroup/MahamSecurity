"use client";
import ProjectInfoCard from "@/components/common/dashboard/ProjectInfoCard";
import { ContentLayout } from "@/components/layout/contentLayout";
import {
  Building2,
  Users,
  MapPin,
  ClipboardList,
  UserRound,
} from "lucide-react";
import { useQuery } from "react-query";
import { useMemo, useState } from "react";
import { dashboardCards, packageRevenue } from "@/actions/authAction";
import { authStore } from "@/context/AuthProvider";
import CompanyTable from "@/components/common/dashboard/companyTable";
import Loading from "@/components/common/loader"
import SiteTable from "@/components/common/dashboard/siteTable";
import TaskTable from "@/components/common/dashboard/taskTable";
import { AreaChartCompo } from "@/components/common/chat/AreaChartCompo";
import moment from "moment";

const DashboardPage = ({ t }: { t: (key: string) => string }) => {
  const [loading, setLoading] = useState(false);
  const [packageRevenueYear, setPackageRevenueYear] = useState(moment().year().toString());
  const { adminData } = authStore();
  const userType = adminData?.userType;

  const { data: cardData } = useQuery(
    useMemo(() => ["dashboardCard"], []),
    async () => {
      setLoading(true);
      const response = await dashboardCards();
      setLoading(false);
      return response?.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  );

  const { data: packageRevenueData } = useQuery(
    useMemo(() => ["packageRevenue", packageRevenueYear], [packageRevenueYear]),
    async () => {
      setLoading(true);
      const response = await packageRevenue({ year: packageRevenueYear });
      setLoading(false);
      return response?.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  ); 
  const renderDashboardCards = () => {
    switch (userType) {
      case 1:
      case 2: // Admin
        return (
          <>
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<Building2 size={28} />}
              title={t("dashboard.total_companies")}
              count={cardData?.company?.totalCompanies ?? 0}
              badgeCount={`${cardData?.company?.todayCompanies ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_companies_today")}
              href={"company/list"}
            />
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<MapPin size={28} />}
              title={t("dashboard.total_sites")}
              count={cardData?.sites?.totalSites ?? 0}
              badgeCount={`${cardData?.sites?.todaySites ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_sites_today")}
              href={"site/list"}
            />
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<Users size={28} />}
              title={t("dashboard.total_guards")}
              count={cardData?.guard?.totalGuard ?? 0}
              badgeCount={`${cardData?.guard?.todayGuard ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_guards_today")}
              href={"guard/list"}
            />
          </>
        );
      case 3:
      case 4: // Company
        return (
          <>
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<MapPin size={28} />}
              title={t("dashboard.total_sites")}
              count={cardData?.sites?.totalSites ?? 0}
              badgeCount={`${cardData?.sites?.todaySites ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_sites_today")}
              href={"site/list"}
            />
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<Users size={28} />}
              title={t("dashboard.total_guards")}
              count={cardData?.guard?.totalGuard ?? 0}
              badgeCount={`${cardData?.guard?.todayGuard ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_guards_today")}
              href={"guard/list"}
            />
          </>
        );
      case 8: // Site
        return (
          <>
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<Users size={28} />}
              title={t("dashboard.total_guards")}
              count={cardData?.guard?.totalGuard ?? 0}
              badgeCount={`${cardData?.guard?.todayGuard ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_guards_today")}
              href={"guard/list"}
            />
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<UserRound size={28} />}
              title={t("dashboard.total_visitors")}
              count={cardData?.visitor?.totalVisitors ?? 0}
              badgeCount={`${cardData?.visitor?.todayVisitors ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_visitors_today")}
              href={"visitor/list"}
            />
            <ProjectInfoCard
              className={"!border-s-primary"}
              countClassName={"text-primary"}
              iconClassName={"bg-primary/20 text-primary"}
              icon={<ClipboardList size={28} />}
              title={t("dashboard.total_tasks")}
              count={cardData?.task?.totalTasks ?? 0}
              badgeCount={`${cardData?.task?.todayTasks ?? 0} ${t(
                "dashboard.today"
              )}`}
              badgeVariant={"lightPrimary"}
              text={t("dashboard.new_tasks_today")}
              href={"task/list"}
            />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <ContentLayout title={t("general_module.dashboard")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xxl:grid-cols-4 gap-4 2xl:gap-6 mb-6">
        {renderDashboardCards()}
      </div>
      <div className="mb-6">
        {userType === 1 || userType === 2 ? (
          <AreaChartCompo
            rightGraph={packageRevenueData}
            selectedYear={packageRevenueYear}
            onYearChange={(year) => setPackageRevenueYear(year)}
          />
        ) : null}
      </div>
      <div>
        {userType === 1 || userType === 2 ? <CompanyTable t={t} /> : userType === 3 || userType === 4 ? <SiteTable t={t} /> : <TaskTable t={t} />}
      </div>
    </ContentLayout>
  );
};

export default DashboardPage;
