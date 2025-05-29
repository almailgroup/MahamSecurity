import React, { useState } from "react";

type Segment = {
  type: "work" | "break";
  start: number; // percent (0-100)
  end: number;   // percent (0-100)
  fillTime?: string;
};

const segments: Segment[] = [
  { type: "work", start: 0, end: 35, fillTime: "09:15 AM - 12:30 PM" },
  { type: "break", start: 35, end: 45 },
  { type: "work", start: 45, end: 100, fillTime: "01:30 PM - 06:00 PM" },
];

const RenderTimelin: React.FC = () => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  return (
    <div className="relative w-[220px] h-4 bg-[#E5E8F2] rounded-full overflow-visible">
      {segments.map((segment, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === segments.length - 1;
        const left = `${segment.start}%`;
        const width = `${segment.end - segment.start}%`;
        const color =
          segment.type === "work"
            ? "bg-primary"
            : "bg-primary/30";

        return (
          <React.Fragment key={idx}>
            <div
              className={`absolute h-full ${color} cursor-pointer`}
              style={{
                left,
                width,
                borderTopLeftRadius: isFirst ? "8px" : "0",
                borderBottomLeftRadius: isFirst ? "8px" : "0",
                borderTopRightRadius: isLast ? "8px" : "0",
                borderBottomRightRadius: isLast ? "8px" : "0",
                zIndex: 1,
                transition: "background 0.2s",
              }}
              onMouseEnter={() => segment.type === "work" && setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
            {segment.type === "work" && hoveredIdx === idx && (
              <div
                className="absolute z-50 px-3 py-1 bg-white border border-gray-300 rounded shadow text-xs text-gray-800"
                style={{
                  left: `calc(${left} + 10px)`,
                  top: "150%",
                  whiteSpace: "nowrap",
                  pointerEvents: "auto",
                }}
              >
                {segment.fillTime ? `Fill Time: ${segment.fillTime}` : ""}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default RenderTimelin;



