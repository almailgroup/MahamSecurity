import { ImagePath } from "@/Constant";
import Image from "next/image";

type CongratulationPageProps = {};

const CongratulationPage = ({ }: CongratulationPageProps) => {
    return (
        <div className="flex flex-col items-center">
            <div className="">
                <Image src={`${ImagePath}/successful.gif"`} width={40} height={40} className="w-40 h-40" alt="" />
            </div>
            <p className="font-semibold text-lg my-2">Congratulations</p>
            <p className="text-base">Well done! You have successfully completed.</p>
        </div>
    );
};

export default CongratulationPage;
