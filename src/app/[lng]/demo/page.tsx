"use client";

import { useParams } from "next/navigation"


const DemoForm = () => {
    const { lng } = useParams();

    // console.log(lng, "lng@@@@@@@@@@@@@@@@@@@@@@@@@@@@");
    

    return (
        <span className="text-center text-2xl font-bold text-gray-900 dark:text-white">
            Demo Form
        </span>
    );
};

export default DemoForm;
