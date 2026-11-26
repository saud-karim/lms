import { RoleTabs } from '@/shared/ui/RoleTabs';

export default function StudentLayout() {
  return (
    <RoleTabs
      area="s"
      tabs={[
        { name: 'index', title: 'الرئيسية', icon: 'home-outline' },
        { name: 'courses', title: 'كورساتي', icon: 'play-circle-outline' },
        { name: 'exams', title: 'الامتحانات', icon: 'document-text-outline' },
        { name: 'wallet', title: 'المحفظة', icon: 'wallet-outline' },
        { name: 'more', title: 'المزيد', icon: 'grid-outline' },
      ]}
    />
  );
}
