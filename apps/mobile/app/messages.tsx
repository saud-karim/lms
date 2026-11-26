import { Stack } from 'expo-router';
import { MessagesList } from '@/domains/communication/MessagesList';

export default function MessagesRoute() {
  return <><Stack.Screen options={{ title: '' }} /><MessagesList /></>;
}
