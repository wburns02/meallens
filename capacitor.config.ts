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
  // NOTE: the local FoundationModelsAnalyzer plugin is NOT registered via
  // packageClassList — `cap sync` regenerates that list from node_modules and
  // wipes manual entries. It is registered in ios/App/App/MainViewController.swift
  // (CAPBridgeViewController.capacitorDidLoad + registerPluginInstance).
};

export default config;
