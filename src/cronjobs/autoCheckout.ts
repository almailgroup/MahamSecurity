import cron from 'node-cron';
import { Attendance } from '../models/attendanceModel';

const isWithinShiftHours = (currentTime: Date, shiftStart: string, shiftEnd: string): boolean => {
    const [startHour, startMinute] = shiftStart.split(':').map(Number);
    const [endHour, endMinute] = shiftEnd.split(':').map(Number);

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
        autoCheckoutJob = cron.schedule('*/5 * * * *', async () => {
            try {
                console.log('Running auto checkout job...');
                
                const activeAttendances = await Attendance.find({
                    checkOut: null,
                    isDeleted: 0
                }).populate('shiftId');

                if (activeAttendances.length === 0) {
                    console.log('No active attendance records found');
                    return;
                }

                console.log(`Found ${activeAttendances.length} active attendance records`);

                const now = new Date();
                const updatePromises = activeAttendances.map(async (attendance) => {
                    const shift = attendance.shiftId as any;
                    if (!shift || !shift.startTime || !shift.endTime) {
                        console.log(`No shift timing found for attendance ID: ${attendance._id}`);
                        return;
                    }

                    if (!isWithinShiftHours(now, shift.startTime, shift.endTime)) {
                        const [endHour, endMinute] = shift.endTime.split(':').map(Number);
                        const checkoutTime = new Date();
                        
                        if (endHour < 12) { 
                            checkoutTime.setDate(checkoutTime.getDate() - 1);
                        }
                        
                        checkoutTime.setHours(endHour, endMinute, 59, 999);

                        attendance.checkOut = checkoutTime;
                        attendance.autoCheckedOut = true;
                        attendance.checkOutLocation = {
                            address: {
                                fullAddress: 'Automatic checkout - Missed manual checkout',
                                country: 'N/A',
                                state: 'N/A',
                                city: 'N/A',
                                street: 'N/A',
                                zipCode: 'N/A'
                            },
                            countryId: null,
                            stateId: null,
                            cityId: null,
                            location: {
                                type: 'Point',
                                coordinates: [0, 0]
                            }
                        };

                        return attendance.save();
                    }
                });

                await Promise.all(updatePromises.filter(Boolean));
                console.log('Auto checkout completed successfully');

            } catch (error) {
                console.error('Error in auto checkout job:', error);
            }
        });
    }
    return autoCheckoutJob;
};

export const stopAutoCheckoutJob = () => {
    if (autoCheckoutJob) {
        autoCheckoutJob.stop();
        autoCheckoutJob = null;
    }
}; 