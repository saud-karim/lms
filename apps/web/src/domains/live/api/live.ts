import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { LiveSession, Recording, Lesson, ScheduleLiveRequest } from '@hessa/contracts';
import { api } from '@/app/api/client';

export const useLiveSessions = () => useQuery({ queryKey: ['live'], queryFn: () => api('listLive', { schema: z.array(LiveSession) }) });

/** Polls while any recording is still processing so the progress bar moves. */
export const useRecordings = () =>
  useQuery({
    queryKey: ['recordings'],
    queryFn: () => api('listRecordings', { schema: z.array(Recording) }),
    refetchInterval: (q) => (q.state.data?.some((r) => r.status === 'PROCESSING') ? 700 : false),
  });

export function useScheduleLive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: z.input<typeof ScheduleLiveRequest>) => api('scheduleLive', { body: b, schema: LiveSession }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['live'] }),
  });
}
export const useStartLive = () => useMutation({ mutationFn: (id: string) => api('startLive', { params: { id }, schema: LiveSession }) });
export function useEndLive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api('endLive', { params: { id }, schema: Recording }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['recordings'] }); qc.invalidateQueries({ queryKey: ['live'] }); },
  });
}
export function useAttachRecording() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, chapterId, title }: { id: string; chapterId: string; title: string }) => api('attachRecording', { params: { id }, body: { chapterId, title }, schema: Lesson }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['recordings'] }); qc.invalidateQueries({ queryKey: ['courses'] }); },
  });
}

export function useCancelLive() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api('cancelLive', { params: { id }, schema: LiveSession }), onSuccess: () => qc.invalidateQueries({ queryKey: ['live'] }) });
}
export function useRescheduleLive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...b }: { id: string; startsAt: string; durationMin?: number }) => api('rescheduleLive', { params: { id }, body: b, schema: LiveSession }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['live'] }),
  });
}
