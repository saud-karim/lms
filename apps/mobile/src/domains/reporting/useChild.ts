import { create } from './childStore';
import { useSessionUser } from '@/domains/identity/AuthContext';

/** Selected child for a parent, shared between the report and dues tabs. */
export function useSelectedChild() {
  const user = useSessionUser();
  const [id, setId] = create.use();
  const child = user.children.find((c) => c.id === id) ?? user.children[0];
  return { child, children: user.children, select: setId };
}
