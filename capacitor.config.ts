import type { CapacitorConfig } from '@capacitor/cli';

// MealLens ships its entire web app as bundled offline assets (webDir: 'dist').
// There is intentionally NO server.url pointing at a remote site — App Store
// guideline 4.2 (minimum functionality) rejects thin web wrappers that just
// load a website. Same pattern as the other apps in this Apple account.
const config: CapacitorConfig = {
  appId: 'com.ecbtx.meallens',
  appName: 'MealLens',
  webDir: 'dist',
  ios: {
    contentInset: 'automatic',
  },
  android: {
    // targetSdk 36 draws edge-to-edge on Android 15+; keep the web view inside
    // the system bars so the tab bar and header are never under them.
    adjustMarginsForEdgeToEdge: 'auto',
  },
  // NOTE: the local FoundationModelsAnalyzer plugin is NOT registered via
  // packageClassList — `cap sync` regenerates that list from node_modules and
  // wipes manual entries. It is registered in ios/App/App/MainViewController.swift
  // (CAPBridgeViewController.capacitorDidLoad + registerPluginInstance).
};

export default config;
