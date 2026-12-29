# React Native example toolchain

The four apps use React Native 0.77.3 to keep React 18 and the native
bridge used by the v1 and v2 SDK examples. This React Native release is
outside upstream support. Revisit it when migrating the examples to React 19.

Use Node.js 22 and Yarn Classic 1.22. From any `AmpliApp` directory, follow
the app README to configure your keys, then run `yarn install --frozen-lockfile`.

## Segment dependency

Yarn Classic warns that `shell-quote` 1.12.1 differs from the 1.8.0 pin in
`@segment/sovran-react-native` 1.1.2. Each app limits its resolution to that
dependency. Remove it when upgrading to a Sovran release without the pin.
Sovran 1.1.5 drops the dependency but expects AsyncStorage 2.x, while the
analytics SDKs in these examples use AsyncStorage 1.x.

## iOS

Use Xcode 26.3 and the Ruby version in `.ruby-version`. The app targets iOS 15.1
or later. React Native 0.77 pins `fmt` 11.0.2, which
[fails to compile with Xcode 26.4 and later](https://github.com/react/react-native/issues/55601).
Xcode 27 also rejects the iOS 9 deployment target on the resource bundle in
AsyncStorage 1.x, which the current analytics SDKs depend on.

```sh
bundle install
(cd ios && bundle exec pod install --deployment)
yarn ios
```

When changing native dependencies, run `bundle exec pod install` from `ios`
and commit the updated `Podfile.lock` with the dependency change.

## Android

Use JDK 17, Android SDK Platform 34, Build Tools 35.0.0 and NDK 27.1.12297006.
Run `yarn android` with an emulator or device running Android 7.0 or later.
To check the build without a device, run the following from `AmpliApp`.

```sh
(cd android && ./gradlew :app:assembleDebug :app:createBundleReleaseJsAndAssets)
```
