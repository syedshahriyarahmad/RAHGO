# RAHGO Mobile (iOS and Android)

React Native application built with Expo SDK 59 / React Native 0.89.

## Features connected to the shared RAHGO API

- Native account sign-in through a bearer-token API; access token is stored in iOS Keychain / Android Keystore through `expo-secure-store`.
- Account registration, email verification, home, category browsing and search.
- Opportunity detail view, save, application tracker, compare selected listings and open the provider's official website.
- User profile, documents upload / scan state / download / delete, and in-app notifications.
- Native calendar event creation for tracked opportunity deadlines.
- Expo push notification permission/token registration when an EAS project ID and development-build credentials are configured.

## Setup

1. Install Node.js 22.13 or newer and npm.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_RAHGO_API_URL` to the HTTPS URL of the deployed FastAPI service.
3. Set `EXPO_PUBLIC_EAS_PROJECT_ID` after creating/linking the RAHGO app in EAS.
4. Install dependencies: `npm install`.
5. Start: `npx expo start`.

## Native development builds

Remote push notifications on Android require a development or production build; they are not supported by Expo Go on Android. Device calendar integration also requires a native development build. Configure EAS credentials for APNs and Firebase Cloud Messaging before testing remote delivery.

- Android: `npx expo run:android` or `eas build --profile development --platform android`.
- iOS: `npx expo run:ios` or `eas build --profile development --platform ios`.

The iOS build requires macOS/Xcode for local builds; EAS cloud builds can build from a supported development environment after Apple credentials are configured.

## Important

The mobile client does not contain fake opportunity records. It displays records returned by the RAHGO API. If no database/API is configured, the app shows connection errors rather than sample listings.

The native app project is source code until an EAS build is produced, tested on real devices, and released to app stores.
