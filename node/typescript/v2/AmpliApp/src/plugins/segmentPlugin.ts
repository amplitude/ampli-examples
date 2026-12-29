import { Analytics } from '@segment/analytics-node';
import { Types } from '@amplitude/analytics-node';

export default class SegmentPlugin implements Types.DestinationPlugin {
  name = 'segment';
  readonly type = Types.PluginType.DESTINATION;
  segment: Analytics;

  constructor(writeKey: string) {
    // Create Segment tracker
    this.segment = new Analytics({ writeKey, flushAt: 1 });
  }

  async setup(config: Types.Config): Promise<undefined> {
    return undefined;
  }

  async execute(context: Types.Event): Promise<Types.Result> {
    const {
      event_type,
      event_properties,
      user_id,
      device_id,
      user_properties,
      groups,
      group_properties
    } = context;

    const identity = user_id ? { userId: user_id } : device_id ? { anonymousId: device_id } : undefined;
    if (!identity) {
      return { event: context, code: 0, message: 'Segment requires a user ID or a device ID.' };
    }

    const send = (dispatch: (callback: (err?: unknown) => void) => void) =>
      new Promise<Types.Result>(resolve => {
        dispatch(err => {
          const message = err instanceof Error ? err.message : String(err ?? '');
          resolve({ event: context, code: err ? 0 : 200, message });
        });
      });

    switch (event_type) {
      case Types.SpecialEventType.IDENTIFY:
      case Types.SpecialEventType.GROUP_IDENTIFY: {
        // Segment identifies groups by ID alone, so distinct groups need unique IDs across types.
        const groupIds = [...new Set(Object.values(groups ?? {}).flat())];
        if (groupIds.length === 0) {
          return send(done => this.segment.identify({
            ...identity,
            traits: user_properties?.[Types.IdentifyOperation.SET],
          }, done));
        }

        // Segment accepts a single group ID per call. Wait for every delivery.
        const results = await Promise.all(groupIds.map(groupId =>
          send(done => this.segment.group({
            ...identity,
            groupId,
            traits: group_properties?.[Types.IdentifyOperation.SET],
          }, done))
        ));
        return results.find(result => result.code !== 200) ?? results[0];
      }

      case 'page': {
        const { name, category, ...properties } = event_properties ?? {};
        return send(done => this.segment.page({ ...identity, category, name, properties }, done));
      }

      default:
        return send(done => this.segment.track({
          ...identity,
          event: event_type,
          properties: event_properties,
        }, done));
    }
  }

  async flush(): Promise<void> {
    await this.segment.flush();
  }
}
