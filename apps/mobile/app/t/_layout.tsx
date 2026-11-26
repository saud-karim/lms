import { RoleTabs } from '@/shared/ui/RoleTabs';

export default function TeacherLayout() {
  return (
    <RoleTabs
      area="t"
      tabs={[
        { name: 'index', title: 'الرئيسية', icon: 'speedometer-outline' },
        { name: 'students', title: 'الطلاب', icon: 'people-outline' },
        { name: 'scan', title: 'الحضور', icon: 'qr-code-outline' },
        { name: 'live', title: 'لايف', icon: 'radio-outline' },
        { name: 'money', title: 'الفلوس', icon: 'cash-outline' },
        { name: 'messages', title: 'الرسايل', icon: 'chatbubbles-outline' },
      ]}
    />
  );
}
