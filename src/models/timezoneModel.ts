import { model, Schema } from "mongoose";
import AppStatic from "../utils/common/AppStatic";
import moment from "moment-timezone";
export interface timezoneModelDoc {
    name: string; // Full label e.g. (GMT+0:00) Africa/Abidjan (Greenwich Mean Time)
    value: string; // Optional raw value like 'Africa/Abidjan'
    isActive: number;
    isDeleted: number;
}

const timezoneModelSchema = new Schema<timezoneModelDoc>(
    {
        name: { type: String, required: true, trim: true },
        value: { type: String, trim: true },
        isActive: { type: Number, default: 1, comment: "1 -> Active | 2 -> In-Active" },
        isDeleted: { type: Number, default: 0, comment: "0 -> No | 1 -> Yes" },
    },
    { timestamps: true }
);

export const Timezone = model<timezoneModelDoc>(
    AppStatic.modelConstants.TimezoneModel,
    timezoneModelSchema
);
export async function insertTimezones() {
    const existingCount = await Timezone.countDocuments();
    if (existingCount > 0) {
        // console.log(`Timezone collection already contains ${existingCount} records. Skipping insertion.`);
        return;
    }

    const timezones = moment.tz.names();
    const timezoneDocs = timezones.map((zone) => {
        const offset = moment.tz(zone).utcOffset(); // in minutes
        const hours = Math.floor(offset / 60);
        const minutes = offset % 60;
        const sign = offset >= 0 ? "+" : "-";
        const pad = (n: number) => n.toString().padStart(2, "0");

        const label = `(GMT${sign}${pad(Math.abs(hours))}:${pad(Math.abs(minutes))}) ${zone} (${moment
            .tz(zone)
            .zoneAbbr()})`;

        return {
            name: label,
            value: zone,
            isActive: 1,
            isDeleted: 0,
        };
    });

    await Timezone.insertMany(timezoneDocs);
    // console.log('Timezones inserted successfully.');
}
