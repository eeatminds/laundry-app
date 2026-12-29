import { goBack, Screen } from '@laundry/shared';
import { NewShop } from '../../partner-setup';

export default function New() {
  return <Screen title="New outlet" back="/partner"><NewShop onDone={() => goBack('/partner')} /></Screen>;
}
