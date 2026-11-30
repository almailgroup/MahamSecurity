import cron from "node-cron";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance, attendanceModelDoc } from "../models/attendanceModel";
import { getCompanyAttendanceTimezone } from "../utils/helper/userHelper";
import {
  getCompanyGraceSettings,
  getScheduledShiftWindow,
} from "../utils/helper/attendanceGraceHelper";

const AUTO_CHECKOUT_LOCATION: attendanceModelDoc["checkOutLocation"] = {
  address: {
    fullAddress: "Automatic checkout - Missed manual checkout",
    country: "N/A",
    state: "N/A",
    city: "N/A",
    street: "N/A",
    zipCode: "N/A",
  },
  countryId: null as unknown as mongoose.ObjectId,
  stateId: null as unknown as mongoose.ObjectId,
  cityId: null as unknown as mongoose.ObjectId,
  location: {
    type: "Point",
    coordinates: [0, 0],
  },
};

let autoCheckoutJob: cron.ScheduledTask | null = null;

const isWithinShiftHours = (currentTime: Date, shiftStart: string, shiftEnd: string): boolean => {
    const [startHour, startMinute] = shiftStart.split(":").map(Number);
    const [endHour, endMinute] = shiftEnd.split(":").map(Number);

    const currentHour = currentTime.getHours();
    const currentMinute = currentTime.getMinutes();

    const currentTimeInMinutes = currentHour * 60 + currentMinute;
    const startTimeInMinutes = startHour * 60 + startMinute;
    const endTimeInMinutes = endHour * 60 + endMinute;

    if (endTimeInMinutes < startTimeInMinutes) {
        return currentTimeInMinutes >= startTimeInMinutes || currentTimeInMinutes <= endTimeInMinutes;
    }

    return currentTimeInMinutes >= startTimeInMinutes && currentTimeInMinutes <= endTimeInMinutes;
};

async function processAutoCheckout(attendance: InstanceType<typeof Attendance>) {
  const scheduling = attendance.schedulingId as any;
  if (!scheduling?.shiftId || !scheduling?.companyId) {
    return null;
  }

  const companyId = String(scheduling.companyId);
  const companyTz = await getCompanyAttendanceTimezone(companyId);
  const graceSettings = await getCompanyGraceSettings(companyId);
  const checkInMoment = moment.utc(attendance.checkIn);
  const shiftWindow = await getScheduledShiftWindow(
    scheduling.shiftId._id,
    companyTz,
    checkInMoment
  );

  if (!shiftWindow) {
    return null;
  }

  const autoCheckoutTime = moment(shiftWindow.shiftEnd).add(
    graceSettings.autoCheckoutAfterShiftMinutes,
    "minutes"
  );
  const now = moment.utc();

  if (now.isSameOrBefore(autoCheckoutTime)) {
    return null;
  }

  attendance.checkOut = autoCheckoutTime.toDate();
  attendance.autoCheckedOut = true;
  attendance.checkOutLocation = AUTO_CHECKOUT_LOCATION;
  await attendance.save();

  return attendance;
}



export const startAutoCheckoutJob = () => {
    if (!autoCheckoutJob) {
        autoCheckoutJob = cron.schedule("*/15 * * * * *", async () => {
            try {
                console.log("Running auto checkout job...");

                const activeAttendances = await Attendance.find({
                    checkOut: null,
                    autoCheckedOut: false,
                    isDeleted: 0,
                }).populate({
                    path: "schedulingId",
                    populate: {
                        path: "shiftId",
                    },
                });

                if (!activeAttendances.length) {
                    console.log("No active attendance records found");
                    return;
                }

                console.log(`Found ${activeAttendances.length} active attendance records`);

        const results = await Promise.all(activeAttendances.map(processAutoCheckout));
        const processed = results.filter(Boolean).length;
        if (processed > 0) {
          console.log(`Auto checkout: processed ${processed} attendance record(s)`);
        }
      } catch (error) {
        console.error("Error in auto checkout job:", error);
      }
    });
  }
  return autoCheckoutJob;
};

export async function autoCheckoutOnDeleteScheduling(schedulingId: string) {
    const attendances = await Attendance.find({
        schedulingId,
        checkOut: null,
        autoCheckedOut: false,
        isDeleted: 0,
    });
    const now = moment().utc().toDate(); // Immediate checkout time

    const updates = attendances.map(async (attendance) => {
        attendance.checkOut = now;
        attendance.autoCheckedOut = true;
        attendance.checkOutLocation = AUTO_CHECKOUT_LOCATION;

        return attendance.save();
    });

    return Promise.all(updates);
}

// export const startAutoCheckoutJob = () => {
//     if (!autoCheckoutJob) {
//         autoCheckoutJob = cron.schedule('*/5 * * * *', async () => {
//             try {
//                 console.log('Running auto checkout job...');

//                 const activeAttendances = await Attendance.find({
//                     checkOut: null,
//                     isDeleted: 0
//                 }).populate('shiftId');

//                 if (activeAttendances.length === 0) {
//                     console.log('No active attendance records found');
//                     return;
//                 }

//                 console.log(`Found ${activeAttendances.length} active attendance records`);

//                 const now = new Date();
//                 const updatePromises = activeAttendances.map(async (attendance) => {
//                     const shift = attendance.shiftId as any;
//                     if (!shift || !shift.startTime || !shift.endTime) {
//                         console.log(`No shift timing found for attendance ID: ${attendance._id}`);
//                         return;
//                     }

//                     if (!isWithinShiftHours(now, shift.startTime, shift.endTime)) {
//                         const [endHour, endMinute] = shift.endTime.split(':').map(Number);
//                         const checkoutTime = new Date();

//                         if (endHour < 12) {
//                             checkoutTime.setDate(checkoutTime.getDate() - 1);
//                         }

//                         checkoutTime.setHours(endHour, endMinute, 59, 999);

//                         attendance.checkOut = checkoutTime;
//                         attendance.autoCheckedOut = true;
//                         attendance.checkOutLocation = {
//                             address: {
//                                 fullAddress: 'Automatic checkout - Missed manual checkout',
//                                 country: 'N/A',
//                                 state: 'N/A',
//                                 city: 'N/A',
//                                 street: 'N/A',
//                                 zipCode: 'N/A'
//                             },
//                             countryId: null,
//                             stateId: null,
//                             cityId: null,
//                             location: {
//                                 type: 'Point',
//                                 coordinates: [0, 0]
//                             }
//                         };

//                         return attendance.save();
//                     }
//                 });

//                 await Promise.all(updatePromises.filter(Boolean));
//                 console.log('Auto checkout completed successfully');

//             } catch (error) {
//                 console.error('Error in auto checkout job:', error);
//             }
//         });
//     }
//     return autoCheckoutJob;
// };

export const stopAutoCheckoutJob = () => {
    if (autoCheckoutJob) {
        autoCheckoutJob.stop();
        autoCheckoutJob = null;
    }
};
