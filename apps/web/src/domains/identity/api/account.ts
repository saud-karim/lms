import { useMutation } from '@tanstack/react-query';
import type { ChangePasswordRequest } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const useChangePassword = () => useMutation({ mutationFn: (b: ChangePasswordRequest) => api('changePassword', { body: b }) });
