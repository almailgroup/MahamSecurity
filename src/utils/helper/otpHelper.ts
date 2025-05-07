import redisClient from "./redisHelper";

export function generateRandomOTP(length: number = 4) {
    return Math.floor(1000 + Math.random() * 9000);
}

export function sendOtp(mobile: string): string {
    // Apply Otp logic
    return "1111";
}

export async function generateOtpToken(
    data: string,
    type?: number,
    serviceType?: number,
    verifyType?: number
): Promise<string | null> {
    const otp = sendOtp(data);

    // if (type == 1 && serviceType !== 3) {
    //   await smsController.sendSMS(data, otp);
    // }

    if (type == 2) {
        // await sendMailOtp(data, otp, serviceType)
    }

    const token: string = generateUniqueToken(serviceType);
    if (token) {
        let dataString = JSON.stringify({ data, otp, type, serviceType, verifyType });
        // let time = 86400 it will 24 hours × 60 minutes × 60 seconds = 86,400 seconds
        let time = 10 * 60;
        await redisClient.set(token, dataString, "EX", time as number);
    }
    return token ?? null;
}

export function generateUniqueToken(serviceType?: number): string {
    const datePart = Date.now().toString(36); // Convert current timestamp to base 36
    const randomPart = Math.random().toString(36).substring(2, 8); // Random string with 6 characters
    return serviceType
        ? `${datePart}-${randomPart}-${serviceType}`
        : `${datePart}-${randomPart}`;
}