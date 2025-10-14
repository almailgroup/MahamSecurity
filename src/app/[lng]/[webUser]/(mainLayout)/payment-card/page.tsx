import COD from "@/components/common/payment-card/COD";
import CreditCard from "@/components/common/payment-card/CreditCard";
import DebitCard from "@/components/common/payment-card/DebitCard";
import EMI from "@/components/common/payment-card/EMI";
import NetBanking from "@/components/common/payment-card/NetBanking";
import { ContentLayout } from "@/components/layout/contentLayout";

type Props = {};

const Page = (props: Props) => {
  return (
    <ContentLayout title="Payment Details">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 xl:gap-6">
        <CreditCard />
        <DebitCard />
        <COD />
        <EMI />
        <NetBanking />
      </div>
    </ContentLayout>
  );
};

export default Page;
