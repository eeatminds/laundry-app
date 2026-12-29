import { useLocalSearchParams } from 'expo-router';
import { goBack, Notice, Screen } from '@laundry/shared';
import { DetailsForm, Part, PARTS } from '../details';

export default function Details() {
  const part = (useLocalSearchParams<{ part: string }>().part || 'you') as Part;
  return (
    <Screen title={PARTS.find((p) => p.id === part)?.title || 'Details'} back="/account">
      {part !== 'emergency' ? <Notice tone="amber" text="If you change this, our office checks it again. You cannot take trips until then." /> : null}
      <DetailsForm part={part} onSaved={() => goBack('/account')} />
    </Screen>
  );
}
