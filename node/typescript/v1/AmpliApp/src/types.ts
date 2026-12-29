// Segment Convenience Types
import { BaseEvent, MiddlewareExtra } from '@amplitude/types';

export type SegmentIdentityOptions = { userId?: string; anonymousId?: string; };

export type UserTrackExtra = MiddlewareExtra & {
  segment?: SegmentIdentityOptions,
}

export interface PageProperties {
  name: string;
  category: 'Registration' | 'Help' | 'Purchase';
  myPageProp: boolean;
}

export class Page implements BaseEvent {
  event_type = 'Page';
  event_id_in_plan = 'page';
  event_version = '1.0.0';
  event_properties: PageProperties;

  constructor(event_properties: PageProperties) {
    this.event_properties = event_properties;
  }
}
