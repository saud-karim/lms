import { useQuery } from '@tanstack/react-query';
import { Leaderboard, ParentWeekly, StudentHome, TeacherDashboard } from '@hessa/contracts';
import { api } from '@/shared/api';

export const useStudentHome = () => useQuery({ queryKey: ['reports', 'student'], queryFn: () => api('studentHome', { schema: StudentHome }) });
export const useTeacherDashboard = () => useQuery({ queryKey: ['reports', 'teacher'], queryFn: () => api('teacherDashboard', { schema: TeacherDashboard }) });
export const useParentWeekly = (childId: string | undefined) =>
  useQuery({
    queryKey: ['reports', 'parent', childId],
    enabled: !!childId,
    queryFn: () => api('parentWeekly', { params: { childId: childId! }, schema: ParentWeekly }),
  });
export const useLeaderboard = () => useQuery({ queryKey: ['reports', 'leaderboard'], queryFn: () => api('leaderboard', { schema: Leaderboard }) });
