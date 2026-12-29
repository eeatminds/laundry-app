import { useLocalSearchParams } from 'expo-router';
import { HelpScreen } from '@laundry/shared';

export default function Help() {
  const { orderId, code } = useLocalSearchParams<{ orderId?: string; code?: string }>();
  return <HelpScreen orderId={orderId} orderCode={code} />;
}
