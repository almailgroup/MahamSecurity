import UserInfoCart from "@/components/common/cart/UserInfoCart";
import { ContentLayout } from "@/components/layout/contentLayout";

type Props = {};

// export const data = [
//     {
//         cardHeading:'Website Design',
//         userName:'Square Dashboard',
//         userEmail:'karson123@gmail.com',
//         button1:'UX Design',
//         button2:'3D Design',
//         rank: {
//             rank1:12,
//             rank1Name:'Ussues',
//             rank2:12,
//             rank2Name:'Resolved',
//             rank3:12,
//             rank3Name:'Comment',
//         },
//         progress:60
//     }
// ]

const Page = (props: Props) => {
    return (
        <ContentLayout title="Carts">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                <UserInfoCart />
            </div>
        </ContentLayout>
    );
};

export default Page;
