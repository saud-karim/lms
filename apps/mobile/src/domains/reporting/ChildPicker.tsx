import { Button, Row } from '@/shared/ui/kit';
import { useSelectedChild } from './useChild';

export function ChildPicker() {
  const { child, children, select } = useSelectedChild();
  if (children.length < 2) return null;
  return (
    <Row style={{ marginBottom: 12, flexWrap: 'wrap' }}>
      {children.map((ch) => (
        <Button key={ch.id} label={ch.name.split(' ')[0]!} kind={ch.id === child?.id ? 'primary' : 'ghost'} onPress={() => select(ch.id)} style={{ minHeight: 40 }} />
      ))}
    </Row>
  );
}
