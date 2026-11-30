"use client";

import React, { useState } from "react";
import moment from "moment";

interface Attendance {
  _id: string;
  checkIn: string;
  checkOut: string;
  manualCheckIn: boolean;
  manualCheckOut: boolean;
}

interface Segment {
  type: "work" | "break";
  start: number;
  end: number;
  fillTime?: string;
}

interface RenderTimelinProps {
  attendances: Attendance[];
}

const RenderTimelin: React.FC<RenderTimelinProps> = ({ attendances }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Generate segments based on attendance data
  const generateSegments = (): Segment[] => {
    if (!attendances || attendances.length === 0) {
      return [];
    }

    const segments: Segment[] = [];
    const dayStart = moment().startOf("day").hour(9); // Assuming 9 AM start
    const dayEnd = moment().startOf("day").hour(18); // Assuming 6 PM end
    const totalDayMinutes = dayEnd.diff(dayStart, "minutes");

    let currentPosition = 0;

    attendances.forEach((attendance, index) => {
      const checkIn = moment(attendance.checkIn);
      const checkOut = attendance.checkOut ? moment(attendance.checkOut) : moment();

      // Calculate position as percentage of the day
      const checkInMinutes = checkIn.diff(dayStart, "minutes");
      const checkOutMinutes = checkOut.diff(dayStart, "minutes");

      const startPercent = Math.max(0, (checkInMinutes / totalDayMinutes) * 100);
      const endPercent = Math.min(100, (checkOutMinutes / totalDayMinutes) * 100);

      // Add break segment if there's a gap
      if (index > 0 && startPercent > currentPosition) {
        segments.push({
          type: "break",
          start: currentPosition,
          end: startPercent,
        });
      }

      // Add work segment
      segments.push({
        type: "work",
        start: startPercent,
        end: endPercent,
        fillTime: `${checkIn.format("hh:mm A")} - ${checkOut.format("hh:mm A")}`,
      });

      currentPosition = endPercent;
    });

    return segments;
  };

  const segments = generateSegments();

  if (segments.length === 0) {
    return (
      <div className="relative w-[220px] h-4 bg-[#E5E8F2] rounded-full overflow-visible">
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xs text-gray-500">No data</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-[220px] h-4 bg-[#E5E8F2] rounded-full overflow-visible">
      {segments.map((segment, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === segments.length - 1;
        const left = `${segment.start}%`;
        const width = `${segment.end - segment.start}%`;
        const color = segment.type === "work" ? "bg-primary" : "bg-primary/30";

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
            {segment.type === "work" && hoveredIdx === idx && segment.fillTime && (
              <div
                className="absolute z-50 px-3 py-1 bg-white border border-gray-300 rounded shadow text-xs text-gray-800"
                style={{
                  left: `calc(${left} + 10px)`,
                  top: "150%",
                  whiteSpace: "nowrap",
                  pointerEvents: "auto",
                }}
              >
                {segment.fillTime}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default RenderTimelin;
