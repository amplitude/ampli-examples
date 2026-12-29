# Ampli Browser SDK (JavaScript)
An example React app using the Ampli Browser SDK. Built with Vite.

# Usage

### Setup the project
Use Yarn Classic and a Node.js version supported by jsdom (`^22.22.2 || ^24.15.0 || >=26`).
1. Create a `.env` with your API keys
    1. `cp .env.example .env`
    2. Set your Amplitude API key
    3. (Optional) To forward events to Segment, set `REACT_APP_SEGMENT_WRITE_KEY` and uncomment the `getSegmentMiddleware` block in [src/App.jsx](src/App.jsx).
2. `yarn install`

### Run the app
You can run the app using the events from our sample tracking plan.
This will log events to your Amplitude project.
* `yarn start`

Run `yarn test` for the Vitest suite and `yarn build` to create the production files in `build/`.

### Pull your Ampli SDK
If you want to use your own tracking plan and Ampli SDK
1. `npm i -g @amplitude/ampli`
2. `ampli pull`
3. Update `App.jsx` to use the events from your tracking plan

# Project structure
* README.md - you are here *
* * src/
* [App.jsx](src/App.jsx) - Example user app using Ampli SDK. A good place to start.
* ampli/
   * [index.js](src/ampli/index.js) - Generated SDK, don't modify by hand. Update with `ampli pull`
   * [schema.json](src/ampli/schema.json) - The full event schema for the tracking plan
* [middleware/*](src/middleware) - Example middlewares for Segment and Event filtering
