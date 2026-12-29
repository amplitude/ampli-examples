# Ampli Node SDK (TypeScript)
An example app using the Ampli Node SDK

# Usage

### Setup the project
Use Node.js 20 or later and Yarn Classic.
1. Create a `.env` with your API keys
   1. `cp .env.example .env`
   2. Set your Amplitude API key
   3. (Optional) To forward events to Segment, set `SEGMENT_WRITE_KEY` and uncomment the `getSegmentMiddleware` block in [src/app.ts](src/app.ts).
2. `yarn install`

### Segment group IDs
This example assumes group IDs are unique across group types. If `team` and `region` both use `"123"`, the adapter sends one Segment group call for that ID per event. Later events can still update its traits.

For distinct groups, use IDs such as `team:123` and `region:123` consistently for membership and trait updates.

### Run the app
You can run the app using the events from our sample tracking plan.
This will log events to your Amplitude project.
* `yarn start`

### Pull your Ampli SDK
If you want to use your own tracking plan and Ampli SDK
1. `npm i -g @amplitude/ampli`
2. `ampli pull`
3. Update `app.ts` to use the events from your tracking plan

# Project structure
* README.md - you are here *
* src/ 
  * [app.ts](src/app.ts) - Example user app using Amply SDK. A good place to start.
  * ampli/
    * [index.ts](src/ampli/index.ts) - Generated SDK, don't modify by hand. Update with `ampli pull`
    * [schema.json](src/ampli/schema.json) - The full event schema for the tracking plan
  * [middleware/*](src/middleware) - Example middlewares for Segment and Event filtering
