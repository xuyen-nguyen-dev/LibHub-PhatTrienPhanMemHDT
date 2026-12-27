import { z } from 'zod';
import { PERMISSIONS, type Permission, type UserRole } from '@/shared/constants/permissions';

const permissionValues = Object.values(PERMISSIONS) as [Permission, ...Permission[]];

export const authUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  fullName: z.string(),
  email: z.string().email(),
  role: z.enum(['Admin', 'Librarian', 'Reader'] satisfies [UserRole, ...UserRole[]]),
  permissions: z.array(z.enum(permissionValues)).default([]),
  readerId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  cardNumber: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
});

export const authResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number(),
  user: authUserSchema,
});

export const loginFormSchema = z.object({
  username: z.string().min(3, 'Tên đăng nhập tối thiểu 3 ký tự'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

export const registerFormSchema = z
  .object({
    username: z.string().min(3, 'Tên đăng nhập tối thiểu 3 ký tự'),
    fullName: z.string().min(2, 'Vui lòng nhập họ và tên'),
    email: z.string().email('Email không hợp lệ'),
    studentCode: z.string().min(3, 'Mã sinh viên / giảng viên tối thiểu 3 ký tự'),
    className: z.string().min(2, 'Vui lòng nhập lớp hoặc đơn vị'),
    phone: z.string().min(9, 'Số điện thoại không hợp lệ'),
    password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'Vui lòng xác nhận mật khẩu'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(6, 'Nhập mật khẩu hiện tại'),
    newPassword: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự'),
    confirmNewPassword: z.string().min(6, 'Xác nhận mật khẩu mới'),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    message: 'Mật khẩu mới không khớp',
    path: ['confirmNewPassword'],
  });

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;
export type AuthResponseDto = z.infer<typeof authResponseSchema>;
