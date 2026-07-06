import { useState } from "react";

export const ToggleableTitle = ({ title, t }: { title: string; t: any }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    
    if (!title) return <span>-</span>;
    if (title.length <= 25) return <span className="break-words block max-w-full">{title}</span>;
    
    return (
        <div className="flex flex-col items-start max-w-[300px]">
            <span className="break-words whitespace-normal block w-full leading-relaxed">
                {isExpanded ? title : `${title.slice(0, 25)}...`}
                <button
                    type="button"
                    className="text-xs text-primary hover:underline font-medium ml-1 inline-flex shrink-0"
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsExpanded(!isExpanded);
                    }}
                >
                    {isExpanded ? (t("common.see_less") || "See less") : (t("common.see_more") || "See more")}
                </button>
            </span>
        </div>
    );
};
