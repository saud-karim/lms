import { Alert, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useBuyCourse, useStore } from '@/domains/billing/api';
import { errorMessage } from '@/shared/api/client';
import { egp } from '@/shared/format';
import { Button, Card, QueryView, Row, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function StoreScreen() {
  const q = useStore();
  const buy = useBuyCourse();
  const { c } = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'المتجر' }} />
      <Screen onRefresh={q.refetch}>
        <QueryView q={q}>
          {(s) => (
            <>
              <Card tone="saffron"><Txt v="small" color={c.onSaffron}>رصيد المحفظة</Txt><Txt v="title" color={c.onSaffron}>{egp(s.balancePiastres)}</Txt></Card>
              {s.courses.length === 0 ? <Txt v="muted">إنت مشترك في كل الكورسات المتاحة 👌</Txt> : s.courses.map((co) => (
                <Card key={co.id}>
                  <Row gap={12} style={{ marginBottom: 8 }}>
                    <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: co.coverColor, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt v="title" color="#fff">{co.coverSymbol}</Txt>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt v="bold">{co.title}</Txt>
                      <Txt v="muted">{co.grade} · {co.lessonsCount} درس</Txt>
                    </View>
                  </Row>
                  {co.description ? <Txt v="body" numberOfLines={3}>{co.description}</Txt> : null}
                  <Button
                    style={{ marginTop: 10 }}
                    label={`اشترك بـ ${egp(co.pricePiastres)}${co.billing === 'MONTHLY' ? ' / شهر' : ''}`}
                    disabled={buy.isPending}
                    onPress={() => Alert.alert('تأكيد الاشتراك', `هيتخصم ${egp(co.pricePiastres)} من محفظتك.`, [
                      { text: 'لأ', style: 'cancel' },
                      {
                        text: 'اشترك', onPress: () => buy.mutate(co.id, {
                          onSuccess: () => Alert.alert('مبروك 🎉', 'الكورس اتضاف لكورساتك', [{ text: 'افتحه', onPress: () => router.push(`/course/${co.id}`) }]),
                          onError: (e) => Alert.alert('مقدرناش نكمّل', errorMessage(e)),
                        }),
                      },
                    ])}
                  />
                </Card>
              ))}
            </>
          )}
        </QueryView>
      </Screen>
    </>
  );
}
