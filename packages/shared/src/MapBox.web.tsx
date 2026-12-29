import { createElement, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { server } from './api';
import { mapMessage, MapProps } from './map-types';

export function MapBox(props: MapProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const pick = useRef(props.onPick);
  pick.current = props.onPick;
  const message = mapMessage(props);
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || typeof e.data !== 'string') return;
      const m = JSON.parse(e.data);
      if (m.type === 'ready') setReady(true);
      if (m.type === 'pick') pick.current?.({ lat: m.lat, lng: m.lng });
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, []);
  useEffect(() => {
    if (ready) ref.current?.contentWindow?.postMessage(message, '*');
  }, [ready, message]);
  return (
    <View style={{ height: props.height || 220, borderRadius: props.flat ? 0 : 18, overflow: 'hidden' }}>
      {createElement('iframe', { ref, src: `${server()}/map.html${props.flat ? '#under' : ''}`, title: 'Map', style: { border: 0, width: '100%', height: '100%' } })}
    </View>
  );
}
