import { Types } from '@amplitude/analytics-node';
import SegmentPlugin from './plugins/segmentPlugin';

jest.mock('@segment/analytics-node');

test('sends one call per distinct group ID and reports a failure even when another group succeeds first', async () => {
  const plugin = new SegmentPlugin('test-key');
  const group = jest.mocked(plugin.segment.group);
  const event = {
    event_type: Types.SpecialEventType.IDENTIFY,
    user_id: 'user',
    groups: { team: ['red', 'blue', 'red'], region: 'west', office: 'blue' },
  };

  const result = plugin.execute(event);
  expect(group.mock.calls.map(([message]) => message.groupId)).toEqual(['red', 'blue', 'west']);
  group.mock.calls[0][1]?.();
  group.mock.calls[2][1]?.();
  group.mock.calls[1][1]?.(new Error('failed to send blue'));

  await expect(result).resolves.toEqual({ event, code: 0, message: 'failed to send blue' });
});

test('forwards a single group with its traits and device ID', async () => {
  const plugin = new SegmentPlugin('test-key');
  const group = jest.mocked(plugin.segment.group);
  const event = {
    event_type: Types.SpecialEventType.GROUP_IDENTIFY,
    device_id: 'device',
    groups: { team: 'red' },
    group_properties: { $set: { active: true } },
  };

  const result = plugin.execute(event);
  expect(group).toHaveBeenCalledWith({
    anonymousId: 'device',
    groupId: 'red',
    traits: { active: true },
  }, expect.any(Function));
  group.mock.calls[0][1]?.();

  await expect(result).resolves.toEqual({ event, code: 200, message: '' });
});
