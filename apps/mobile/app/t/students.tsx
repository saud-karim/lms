import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useStudents } from '@/domains/people/api';
import { STUDENT_STATUS as STATUS } from '@/domains/people/labels';
import { Badge, Field, ListItem, QueryView, Screen, Txt } from '@/shared/ui/kit';

export default function StudentsScreen() {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => setSearch(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  const q = useStudents(search);
  return (
    <Screen title="الطلاب" onRefresh={q.refetch}>
      <Field label="دوّر" value={text} onChangeText={setText} placeholder="الاسم أو الكود أو الموبايل" />
      <QueryView q={q} isEmpty={(d) => d.items.length === 0} empty={{ title: search ? 'مفيش نتايج' : 'مفيش طلاب لسه' }}>
        {(d) => (
          <>
            <Txt v="muted" style={{ marginBottom: 8 }}>{d.total} طالب</Txt>
            {d.items.map((s) => {
              const [label, tone] = STATUS[s.status];
              return (
                <ListItem key={s.id} title={s.name} subtitle={[s.code, s.groupName ?? s.centerName].filter(Boolean).join(' · ')}
                  right={<Badge label={label} tone={tone} />} onPress={() => router.push(`/student/${s.id}`)} />
              );
            })}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
