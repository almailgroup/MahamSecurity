"use client";
// import { AreaChartCompo } from "@/components/common/chart/AreaChartCompo";
// import { Barchart } from "@/components/common/chart/Barchart";
import OrdersTable from "@/components/common/dashboard/OrdersTable";
import ProjectInfoCard from "@/components/common/dashboard/ProjectInfoCard";
import TransactionsHistory from "@/components/common/dashboard/TransactionsHistory";
import { ContentLayout } from "@/components/layout/contentLayout";
import { CircleDotDashed, Users, Package2, } from "lucide-react";
import { useQuery } from "react-query";
import { useMemo, useState } from "react";
import moment from "moment"
import PermissionDenied from "@/components/common/PermissionDenied";
// import {
//   dashboardCards,
//   dashboardLeftGraph,
//   dashboardPaymentHistory,
//   dashboardRightGraph,
//   dashboardTransactionHistory,
// } from "@/actions/authAction";

const DashboardPage = ({ t }: { t: (key: string) => string }) => {
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(moment().year().toString());
  const [rightGraphYear, setRightGraphYear] = useState(moment().year().toString());

  //   const {
  //     data: cardData,
  //   } = useQuery(
  //     useMemo(() => ["dashboardCard"], []),
  //     async () => {
  //       setLoading(true);
  //       const response = await dashboardCards();
  //       setLoading(false);
  //       return response?.data;
  //     },
  //     {
  //       enabled: true,
  //       refetchOnWindowFocus: false,
  //     }
  //   );

  //   const {
  //     data: rightGraph,
  //   } = useQuery(
  //     useMemo(() => ["dashboardRightGraph", rightGraphYear], [rightGraphYear]),
  //     async () => {
  //       setLoading(true);
  //       const response = await dashboardRightGraph({
  //         params: {
  //           year: rightGraphYear,
  //         },
  //       });
  //       setLoading(false);
  //       return response?.data;
  //     },
  //     {
  //       enabled: true,
  //       refetchOnWindowFocus: false,
  //     }
  //   );

  //   const {
  //     data: leftGraph,
  //   } = useQuery(
  //     // Include selectedYear in the query key to trigger refetch when year changes
  //     useMemo(() => ["dashboardLeftGraph", selectedYear], [selectedYear]),
  //     async () => {
  //       setLoading(true);
  //       const response = await dashboardLeftGraph({
  //         params: {
  //           year: selectedYear,
  //         },
  //       });
  //       setLoading(false);
  //       return response?.data;
  //     },
  //     {
  //       enabled: true,
  //       refetchOnWindowFocus: false,
  //     }
  //   );

  //   const {
  //     data: paymentHistory,
  //     // refetch,
  //     // isFetching: isLoading,
  //   } = useQuery(
  //     useMemo(() => ["dashboardPaymentHistory"], []),
  //     async () => {
  //       setLoading(true);
  //       const response = await dashboardPaymentHistory({
  //         params: {
  //           type: 1,
  //         },
  //       });
  //       setLoading(false);
  //       return response?.data;
  //     },
  //     {
  //       enabled: true,
  //       refetchOnWindowFocus: false,
  //     }
  //   );

  //   const {
  //     data: transactionHistory,
  //     // refetch,
  //     // isFetching: isLoading,
  //   } = useQuery(
  //     useMemo(() => ["transactionHistory"], []),
  //     async () => {
  //       setLoading(true);
  //       const response = await dashboardTransactionHistory();
  //       setLoading(false);
  //       return response?.data;
  //     },
  //     {
  //       enabled: true,
  //       refetchOnWindowFocus: false,
  //     }
  //   );

  return (
    <ContentLayout title={t("general_module.dashboard")}>
      {/* <PermissionDenied /> */}
      {/* <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xxl:grid-cols-4 gap-4 2xl:gap-6 mb-6"> */}
        {/* <ProjectInfoCard
          className={"!border-s-primary"}
          countClassName={"text-primary"}
          iconClassName={"bg-primary/20 text-primary"}
          icon={<Users size={28} />}
          title={"Doctors"}
          //   count={cardData?.newDoctor ?? 0}
          //   badgeCount={
          //     typeof cardData?.newDoctorsPercentage === "number"
          //       ? `${cardData.newDoctorsPercentage.toFixed(2)}%`
          //       : `${parseFloat(cardData?.newDoctorsPercentage || "0").toFixed(
          //         2
          //       )}%`
          //   }
          badgeVariant={"lightPrimary"}
          text={"New Doctors This Month"}
          href={"doctor/list"}
        /> */}

        {/* <ProjectInfoCard
          className={"!border-s-primary"}
          countClassName={"text-primary"}
          iconClassName={"bg-primary/20 text-primary"}
          icon={<Users size={28} />}
          title={"Patients"}
          //   count={cardData?.newPatient ?? 0}
          //   badgeCount={
          //     typeof cardData?.newPatientsPercentage === "number"
          //       ? `${cardData.newPatientsPercentage.toFixed(2)}%`
          //       : `${parseFloat(cardData?.newPatientsPercentage || "0").toFixed(
          //         2
          //       )}%`
          //   }
          badgeVariant={"lightPrimary"}
          text={"New Patients This Month"}
          href={"patient/list"}
        /> */}

        {/* <ProjectInfoCard
          className={"!border-s-primary"}
          countClassName={"text-primary"}
          iconClassName={"bg-primary/20 text-primary"}
          icon={<Package2 size={28} />}
          title={"Products"}
          //   count={cardData?.newSoldProduct ?? 0}
          //   badgeCount={
          //     typeof cardData?.newSoldProductPercentage === "number"
          //       ? `${cardData.newSoldProductPercentage.toFixed(2)}%`
          //       : `${parseFloat(cardData?.newSoldProductPercentage || "0").toFixed(
          //         2
          //       )}%`
          //   }
          badgeVariant={"lightPrimary"}
          text={"Product Sold This Month"}
          href={"product/list"}
        />
        <ProjectInfoCard
          className={"!border-s-primary"}
          // countClassName={"text-primary"}
          // iconClassName={"bg-primary/20 text-primary"}
          icon={<CircleDotDashed size={28} />}
          title={"Total Revenue"}
          //   count={cardData?.totalRevenue ?? 0}
          // count={220}
          badgeCount={"2.10%"}
          badgeVariant={"lightPrimary"}
          // text={"Revenue This Month"}
          // text={"Total Revenue"}
          href={"finance/doctor/transaction-list"}
        /> */}
      {/* </div> */}
      {/* <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 2xl:gap-6 mb-6">
        <Barchart
          leftGraph={leftGraph}
          selectedYear={selectedYear}
          onYearChange={(year) => setSelectedYear(year)}
        />
        <AreaChartCompo
          rightGraph={rightGraph}
          selectedYear={rightGraphYear}
          onYearChange={(year) => setRightGraphYear(year)}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-7 xxl:grid-cols-3 gap-y-4 lg:gap-4 2xl:gap-6 mb-6">
        <OrdersTable
          paymentHistory={paymentHistory}
          className="lg:col-span-4 xxl:col-span-2"
        />
        <TransactionsHistory
          transactionHistory={transactionHistory}
          className="col-span-3 xxl:col-span-1"
        />
      </div> */}
    </ContentLayout>  
  );
}
export default DashboardPage;
