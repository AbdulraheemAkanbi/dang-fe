import { z } from "zod";

/** The emailed sign-in code is 6 digits. */
export const OTP_LENGTH = 6;

const email = z
  .string()
  .trim()
  .min(1, "Email address is required")
  .email("Enter a valid email address");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required").max(72, "Passwords are at most 72 characters"),
  remember: z.boolean(),
  /** Authenticator code, asked for only when the account has two-factor on. */
  totp: z.union([z.literal(""), z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app")]),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const otpSchema = z.object({
  code: z
    .string()
    .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code`),
});
export type OtpValues = z.infer<typeof otpSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Use at least 8 characters")
      .max(72, "Use at most 72 characters")
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/\d/, "Include at least one number"),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

/** "Choose a new password" after signing in with the temporary one from an invite. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter the temporary password from your email"),
    password: z
      .string()
      .min(8, "Use at least 8 characters")
      .max(72, "Use at most 72 characters")
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/\d/, "Include at least one number"),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((v) => v.password === v.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] })
  .refine((v) => v.password !== v.currentPassword, { message: "Choose a password different from the temporary one", path: ["password"] });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
