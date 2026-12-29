import { Analytics } from '@segment/analytics-node';
import { IdentifyOperation, Middleware, SpecialEventType } from '@amplitude/types';
import { SegmentIdentityOptions } from '../types';

/**
 * getSegmentMiddleware
 *
 * Initializes Segment tracker and returns Segment Middleware
 */
export function getSegmentMiddleware(writeKey: string): Middleware {
  // Create Segment tracker
  const segment = new Analytics({ writeKey, flushAt: 1 });

  // Create Segment Middleware
  const segmentMiddleware: Middleware = (payload, next) => {
    const { event, extra } = payload;
    const { event_type, event_properties, user_properties, groups } = event;
    const segmentIdentity: SegmentIdentityOptions | undefined = extra?.segment;
    const userId = segmentIdentity?.userId ?? event.user_id;
    // identifyGroup generates a new device ID for each update.
    const deviceId = event_type === SpecialEventType.GROUP_IDENTIFY ? undefined : event.device_id;
    const anonymousId = segmentIdentity?.anonymousId ?? deviceId;

    const identity = userId ? { userId, anonymousId } : anonymousId ? { anonymousId } : undefined;
    if (!identity) {
      next(payload);
      return;
    }

    switch (event_type) {
      case SpecialEventType.IDENTIFY:
      case SpecialEventType.GROUP_IDENTIFY: {
        if (event_type === SpecialEventType.IDENTIFY) {
          segment.identify({
            ...identity,
            traits: user_properties?.[IdentifyOperation.SET] ?? user_properties,
          });
        }

        const traits = 'group_properties' in event ? event.group_properties?.[IdentifyOperation.SET] : undefined;
        // Segment identifies groups by ID alone, so distinct groups need unique IDs across types.
        const groupIds = new Set(Object.values(groups ?? {}).flat());
        for (const groupId of groupIds) {
          segment.group({ ...identity, groupId, traits });
        }
        break;
      }

      case 'Page': {
        const { name, category, ...properties } = event_properties ?? {};
        segment.page({ ...identity, name, category, properties });
        break;
      }

      default:
        segment.track({
          ...identity,
          event: event_type,
          properties: event_properties,
        })
        break;
    }

    next(payload);
  };

  // Return middleware
  return segmentMiddleware;
}
