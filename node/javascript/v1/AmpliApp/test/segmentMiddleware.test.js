const { Identify } = require('@amplitude/identify');
const { Analytics } = require('@segment/analytics-node');
const { getSegmentMiddleware } = require('../src/middleware/segmentMiddleware');

jest.mock('@segment/analytics-node');

function setup() {
  jest.clearAllMocks();
  const middleware = getSegmentMiddleware('test-key');
  const segment = Analytics.mock.instances[0];
  return { middleware, segment, next: jest.fn() };
}

test('uses the device ID for anonymous events and honors an explicit Segment ID', () => {
  const { middleware, segment, next } = setup();
  const event = { event_type: 'Viewed', device_id: 'device' };
  middleware({ event }, next);
  middleware({ event, extra: { segment: { anonymousId: 'explicit' } } }, next);

  expect(segment.track).toHaveBeenNthCalledWith(1, { event: 'Viewed', anonymousId: 'device' });
  expect(segment.track).toHaveBeenNthCalledWith(2, { event: 'Viewed', anonymousId: 'explicit' });
  expect(next).toHaveBeenCalledTimes(2);
});

test('keeps the same Segment user across membership and group trait updates', () => {
  const { middleware, segment, next } = setup();
  const userId = 'user';
  middleware({ event: new Identify().setGroup('team', 'red').identifyUser(userId) }, next);

  for (const active of [true, false]) {
    const event = new Identify().set('active', active).identifyGroup('team', 'red');
    middleware({ event, extra: { segment: { userId } } }, next);
  }

  expect(segment.group).toHaveBeenCalledTimes(3);
  expect(segment.group).toHaveBeenNthCalledWith(1, { userId, groupId: 'red' });
  expect(segment.group).toHaveBeenNthCalledWith(2, { userId, groupId: 'red', traits: { active: true } });
  expect(segment.group).toHaveBeenNthCalledWith(3, { userId, groupId: 'red', traits: { active: false } });
  expect(next).toHaveBeenCalledTimes(3);
});

test('passes a group update through without sending its generated device ID to Segment', () => {
  const { middleware, segment, next } = setup();
  const event = new Identify().set('requiredBoolean', true).identifyGroup('team', 'red');
  middleware({ event }, next);

  expect(segment.group).not.toHaveBeenCalled();
  expect(segment.identify).not.toHaveBeenCalled();
  expect(segment.track).not.toHaveBeenCalled();
  expect(next).toHaveBeenCalledTimes(1);
  expect(next).toHaveBeenCalledWith({ event });
});

test('forwards group traits with an explicit Segment anonymous ID', () => {
  const { middleware, segment, next } = setup();
  const event = new Identify().set('requiredBoolean', true).identifyGroup('team', 'red');
  const payload = { event, extra: { segment: { anonymousId: 'explicit' } } };
  middleware(payload, next);

  expect(segment.group).toHaveBeenCalledWith({
    anonymousId: 'explicit',
    groupId: 'red',
    traits: { requiredBoolean: true },
  });
  expect(next).toHaveBeenCalledWith(payload);
});

test('forwards each membership and keeps the user traits', () => {
  const { middleware, segment, next } = setup();
  const event = new Identify().setGroup('team', 'red').setGroup('region', 'west').identifyUser('user');
  middleware({ event }, next);

  expect(segment.group).toHaveBeenCalledTimes(2);
  expect(segment.group).toHaveBeenCalledWith({ userId: 'user', groupId: 'red' });
  expect(segment.group).toHaveBeenCalledWith({ userId: 'user', groupId: 'west' });
  expect(segment.identify).toHaveBeenCalledWith({ userId: 'user', traits: { team: 'red', region: 'west' } });
  expect(next).toHaveBeenCalledTimes(1);
});

test('sends a shared group ID once and keeps both membership traits', () => {
  const { middleware, segment, next } = setup();
  const event = new Identify().setGroup('team', '123').setGroup('region', '123').identifyUser('user');
  middleware({ event }, next);

  expect(segment.group).toHaveBeenCalledTimes(1);
  expect(segment.group).toHaveBeenCalledWith({ userId: 'user', groupId: '123' });
  expect(segment.identify).toHaveBeenCalledWith({ userId: 'user', traits: { team: '123', region: '123' } });
  expect(next).toHaveBeenCalledWith({ event });
});
