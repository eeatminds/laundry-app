import { View } from 'react-native';
import { Badge, Btn, C, Card, directions, Empty, Load, MapBox, plural, Row, Screen, Skeleton, T, useApi } from '@laundry/shared';

export default function Busy() {
  const list = useApi<any[]>('/driver/busy', { poll: 30000 });
  return (
    <Screen title="Busy places" back onRefresh={list.reload}>
      <Load of={list} wait={<Skeleton rows={4} height={110} />}>{(rows) => rows.length ? (
        <>
          <View style={{ marginBottom: 14 }}><MapBox height={270} markers={rows.map((x: any) => ({ id: String(x.id), kind: x.waiting ? 'driver' : 'shop', lat: x.lat, lng: x.lng }))} /></View>
          <T v="small" style={{ marginBottom: 12 }}>Yellow places have a trip waiting for a driver now or in the next two hours.</T>
          {rows.map((x: any) => (
            <Card key={x.id}>
              <Row between gap={12}>
                <View style={{ flex: 1 }}><T v="strong">{x.name}</T><T v="small" lines={1}>{x.address}</T><T v="small" color={C.ink}>{x.km != null ? `${x.km} km away · ` : ''}{plural(x.recent, 'order')} this week</T></View>
                {x.waiting ? <Badge text={`${plural(x.waiting, 'trip')} waiting`} tone="amber" /> : null}
              </Row>
              <Btn title="Directions" icon="nav" small kind="soft" onPress={() => directions(x)} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
            </Card>
          ))}
        </>
      ) : <Empty icon="pin" art="bag" title="Quiet around here" text="When shops near you get orders, they show up on this map." />}</Load>
    </Screen>
  );
}
