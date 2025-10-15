import cron from "node-cron";
import { Attendance } from "../models/attendanceModel";
import moment from "moment";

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

let autoCheckoutJob: cron.ScheduledTask | null = null;

export const startAutoCheckoutJob = () => {
    if (!autoCheckoutJob) {
        autoCheckoutJob = cron.schedule("*/5 * * * *", async () => {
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

                if (activeAttendances.length === 0) {
                    console.log("No active attendance records found");
                    return;
                }

                console.log(`Found ${activeAttendances.length} active attendance records`);

                const now = moment().utc().toDate();
                const updatePromises = activeAttendances.map(async (attendance) => {
                    const scheduling = attendance.schedulingId as any;
                    if (!scheduling || !scheduling.shiftId) {
                        console.log(`No scheduling or shift found for attendance ID: ${attendance._id}`);
                        return;
                    }

                    const shift = scheduling.shiftId;
                    const checkInDate = moment(attendance.checkIn).utc().toDate();

                    // Calculate the expected checkout time based on shift end time
                    const expectedCheckout = moment(checkInDate).utc().toDate();
                    const [shiftEndHours, shiftEndMinutes] = shift.endTime.split(":").map(Number);
                    expectedCheckout.setHours(shiftEndHours, shiftEndMinutes, 0, 0);

                    // If shift end time is before check-in time, add 24 hours to make it the next day
                    if (expectedCheckout < checkInDate) {
                        expectedCheckout.setDate(expectedCheckout.getDate() + 1);
                    }

                    // Add 8 hours to shift end time for auto checkout
                    const autoCheckoutTime = moment(expectedCheckout).utc().toDate();
                    autoCheckoutTime.setHours(autoCheckoutTime.getHours() + 8);

                    console.log("Current time:", now);
                    console.log("Check-in time:", checkInDate);
                    console.log("Shift end time:", expectedCheckout);
                    console.log("Auto checkout time:", autoCheckoutTime);

                    // Check if current time is after auto checkout time
                    if (now > autoCheckoutTime) {
                        attendance.checkOut = expectedCheckout; // Set to shift end time
                        attendance.autoCheckedOut = true;
                        attendance.checkOutLocation = {
                            address: {
                                fullAddress: "Automatic checkout - Missed manual checkout",
                                country: "N/A",
                                state: "N/A",
                                city: "N/A",
                                street: "N/A",
                                zipCode: "N/A",
                            },
                            countryId: null,
                            stateId: null,
                            cityId: null,
                            location: {
                                type: "Point",
                                coordinates: [0, 0],
                            },
                        };

                        return attendance.save();
                    }
                });

                await Promise.all(updatePromises.filter(Boolean));
                console.log("Auto checkout completed successfully");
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
        attendance.checkOutLocation = {
            address: {
                fullAddress: "Automatic checkout - Scheduling deleted",
                country: "N/A",
                state: "N/A",
                city: "N/A",
                street: "N/A",
                zipCode: "N/A",
            },
            countryId: null,
            stateId: null,
            cityId: null,
            location: {
                type: "Point",
                coordinates: [0, 0],
            },
        };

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
