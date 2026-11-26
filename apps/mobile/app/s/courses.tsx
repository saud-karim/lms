import { View } from 'react-native';
import { router } from 'expo-router';
import { useCourses } from '@/domains/learning/api';
import { Card, QueryView, Row, Screen, Txt } from '@/shared/ui/kit';

export default function StudentCourses() {
  const q = useCourses();
  return (
    <Screen title="كورساتي" onRefresh={q.refetch}>
      <QueryView q={q} isEmpty={(d) => d.length === 0} empty={{ title: 'لسه مش مشترك في كورسات', hint: 'ادخل على المتجر من "المزيد" واشترك.' }}>
        {(courses) => courses.map((co) => (
          <Card key={co.id} onPress={() => router.push(`/course/${co.id}`)}>
            <Row gap={12}>
              <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: co.coverColor, alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="title" color="#fff">{co.coverSymbol}</Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="bold">{co.title}</Txt>
                <Txt v="muted">{co.grade} · {co.lessonsCount} درس</Txt>
              </View>
            </Row>
          </Card>
        ))}
      </QueryView>
    </Screen>
  );
}
