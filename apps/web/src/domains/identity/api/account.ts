import { useMutation } from '@tanstack/react-query';
import type { ChangePasswordRequest, ForgotPasswordRequest, ResetPasswordRequest } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const useChangePassword = () => useMutation({ mutationFn: (b: ChangePasswordRequest) => api('changePassword', { body: b }) });
export const useForgotPassword = () => useMutation({ mutationFn: (b: ForgotPasswordRequest) => api('forgotPassword', { body: b }) });
export const useResetPassword = () => useMutation({ mutationFn: (b: ResetPasswordRequest) => api('resetPassword', { body: b }) });
