# @buildtrack/mobile

Mobile application for field engineers, foremen, and owner-builders built with React Native and Expo.

## Features

- **Field Photo Capture**: Capture geotagged site photos with instant camera integration.
- **Offline / Field Synchronization**: Queue photos and inspection notes when cellular signal is poor.
- **AI Feedback**: Direct feedback from YOLO and Vision LLM on structural progress and safety compliance.
- **Shared Code**: Shares API client and types with the web application via `@buildtrack/api-client` and `@buildtrack/shared-types`.

## Running the App

```bash
# Start Expo development server
pnpm start

# Run on Android emulator / device
pnpm android

# Run on iOS simulator / device
pnpm ios
```
