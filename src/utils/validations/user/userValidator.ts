import { z } from "zod"

const registerValidator = z
    .object({
        name: z
            .string({ required_error: 'Name is required!' })
            .min(1, "Name is required!"),
        mobile: z
            .string({ required_error: 'Mobile number is required!' })
            .min(8, { message: 'Mobile number must be at least 8 digits' })
            .max(16, { message: 'Mobile number cannot exceed 16 digits' })
            .regex(/^\+?[1-9]\d{1,14}$/, { message: 'Please enter valid mobile number' }),
        email: z
            .string({ required_error: 'Email is required!' })
            .email({ message: 'Please enter a valid email address' }),
        password: z
            .string({ required_error: 'Password is required!' })
            .min(8, "Password must be at least 8 characters long")
            .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
            .regex(/[a-z]/, "Password must contain at least one lowercase letter")
            .regex(/\d/, "Password must contain at least one number")
            .regex(/[!@#$%^&*(),.?":{}|<>]/, "Password must contain at least one special character"),
        confirmPassword: z
            .string({ required_error: 'Confirm password is required!' }),
    })
    .superRefine((data, ctx: any) => {
        if (data.password !== data.confirmPassword) {
            ctx.addIssue({
                path: ['confirmPassword'],
                message: 'Passwords must match!',
            });
        }
    });


export default {
    registerValidator,
}

