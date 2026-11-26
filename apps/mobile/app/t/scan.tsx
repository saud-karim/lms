import { useRef, useState } from 'react';
import { View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from '@react-navigation/native';
import { useGroups, useScanAttendance } from '@/domains/people/api';
import { errorMessage } from '@/shared/api/client';
import { Button, Card, Field, QueryView, Row, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

/** QR payload = the student's code (as printed on the student card). */
export default function ScanScreen() {
  const groups = useGroups();
  const scan = useScanAttendance();
  const [perm, requestPerm] = useCameraPermissions();
  const focused = useIsFocused();
  const { c } = useTheme();
  const [groupId, setGroupId] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [log, setLog] = useState<{ ok: boolean; text: string }[]>([]);
  const lastCode = useRef<{ code: string; at: number } | null>(null);

  function submit(code: string) {
    if (!groupId || !code) return;
    const now = Date.now();
    if (lastCode.current && lastCode.current.code === code && now - lastCode.current.at < 4000) return; // camera fires repeatedly
    lastCode.current = { code, at: now };
    scan.mutate({ groupId, studentCode: code }, {
      onSuccess: (r) => setLog((l) => [{ ok: true, text: `✓ ${r.studentName} اتسجل حضوره` }, ...l].slice(0, 20)),
      onError: (e) => setLog((l) => [{ ok: false, text: `${code}: ${errorMessage(e)}` }, ...l].slice(0, 20)),
    });
  }

  return (
    <Screen title="تسجيل الحضور" onRefresh={groups.refetch}>
      <QueryView q={groups} isEmpty={(g) => g.length === 0} empty={{ title: 'مفيش مجموعات', hint: 'اعمل مجموعة من لوحة التحكم على الويب الأول.' }}>
        {(gs) => (
          <>
            <Txt v="small" style={{ marginBottom: 6 }}>اختار المجموعة</Txt>
            <Row style={{ flexWrap: 'wrap', marginBottom: 12 }}>
              {gs.map((g) => <Button key={g.id} label={g.name} kind={g.id === groupId ? 'primary' : 'ghost'} onPress={() => setGroupId(g.id)} style={{ minHeight: 40 }} />)}
            </Row>
            {groupId ? (
              <>
                {!perm ? null : perm.granted ? (
                  <View style={{ height: 280, borderRadius: 18, overflow: 'hidden', marginBottom: 12, borderWidth: 3, borderColor: c.saffron }}>
                    {focused ? (
                      <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={(r) => submit(r.data.trim())} />
                    ) : null}
                  </View>
                ) : (
                  <Card>
                    <Txt v="body">محتاجين إذن الكاميرا عشان نقرا كود الطالب.</Txt>
                    <Button label="اسمح بالكاميرا" onPress={() => void requestPerm()} style={{ marginTop: 8 }} />
                  </Card>
                )}
                <Row>
                  <View style={{ flex: 1 }}><Field label="أو اكتب الكود" value={manual} onChangeText={setManual} autoCapitalize="characters" /></View>
                  <Button label="سجّل" onPress={() => { submit(manual.trim()); setManual(''); }} loading={scan.isPending} style={{ marginTop: 14 }} />
                </Row>
                {log.map((l, i) => <Txt key={i} v="bold" color={l.ok ? c.mintText : c.coralText}>{l.text}</Txt>)}
              </>
            ) : null}
          </>
        )}
      </QueryView>
    </Screen>
  );
}
