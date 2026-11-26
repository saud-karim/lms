import { useQuery } from '@tanstack/react-query';
import { Leaderboard, ParentWeekly, StudentHome, TeacherDashboard } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const useTeacherDashboard = () => useQuery({ queryKey: ['reports', 'teacher'], queryFn: () => api('teacherDashboard', { schema: TeacherDashboard }) });
export const useStudentHome = () => useQuery({ queryKey: ['reports', 'student'], queryFn: () => api('studentHome', { schema: StudentHome }) });
export const useParentWeekly = (childId: string) =>
  useQuery({ queryKey: ['reports', 'parent', childId], enabled: !!childId, queryFn: () => api('parentWeekly', { params: { childId }, schema: ParentWeekly }) });
export const useLeaderboard = () => useQuery({ queryKey: ['reports', 'leaderboard'], queryFn: () => api('leaderboard', { schema: Leaderboard }) });
