import { RoleTabs } from '@/shared/ui/RoleTabs';

export default function ParentLayout() {
  return (
    <RoleTabs
      area="p"
      tabs={[
        { name: 'index', title: 'تقرير الأسبوع', icon: 'stats-chart-outline' },
        { name: 'dues', title: 'المصاريف', icon: 'card-outline' },
        { name: 'messages', title: 'الرسايل', icon: 'chatbubbles-outline' },
        { name: 'settings', title: 'الإعدادات', icon: 'settings-outline' },
      ]}
    />
  );
}
