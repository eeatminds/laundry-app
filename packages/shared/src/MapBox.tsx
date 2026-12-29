// Map on Android and iPhone: the same page as on the web, inside a WebView.

import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { server } from './api';
import { mapMessage, MapProps } from './map-types';

export function MapBox(props: MapProps) {
  const ref = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const message = mapMessage(props);
  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.setMap(${JSON.stringify(message)});true;`);
  }, [ready, message]);
  return (
    <View style={{ height: props.height || 220, borderRadius: props.flat ? 0 : 18, overflow: 'hidden' }}>
      <WebView<object>
        ref={ref} source={{ uri: `${server()}/map.html${props.flat ? '#under' : ''}` }} scrollEnabled={false} nestedScrollEnabled
        onMessage={(e) => {
          const m = JSON.parse(e.nativeEvent.data);
          if (m.type === 'ready') setReady(true);
          if (m.type === 'pick') props.onPick?.({ lat: m.lat, lng: m.lng });
        }}
      />
    </View>
  );
}
