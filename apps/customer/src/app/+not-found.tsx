import { router } from 'expo-router';
import { Empty, Screen } from '@laundry/shared';

export default function NotFound() {
  return <Screen title="Page not found" back><Empty icon="help" title="This page does not exist" action="Go home" onAction={() => router.replace('/')} /></Screen>;
}
