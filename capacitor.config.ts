import type { CapacitorConfig } from "@capacitor/cli";

// Capacitor wraps this web app into native iOS/Android shells.
// Android APK flow (needs Android Studio / SDK on your machine):
//   npm run build && npx cap add android && npx cap sync android
//   npm run cap:open   -> opens Android Studio -> Build > Build APK(s)
const config: CapacitorConfig = {
  appId: "com.tutortwin.study",
  appName: "TutorTwin",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
