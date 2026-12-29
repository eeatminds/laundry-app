import { useLocalSearchParams } from 'expo-router';
import { TicketScreen } from '@laundry/shared';

export default function Ticket() {
  return <TicketScreen id={useLocalSearchParams<{ id: string }>().id} />;
}
