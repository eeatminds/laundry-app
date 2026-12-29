import { useLocalSearchParams } from 'expo-router';
import { ChatScreen } from '@laundry/shared';

export default function Chat() {
  const { order, channel } = useLocalSearchParams<{ order: string; channel: string }>();
  return <ChatScreen orderId={order} channel={channel} />;
}
