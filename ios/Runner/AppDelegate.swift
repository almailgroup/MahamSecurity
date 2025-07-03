import Flutter
import UIKit
import GoogleMaps
import Firebase

@main
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
     // Initialize Firebase
     FirebaseApp.configure()

     // Provide API key for Google Maps
     GMSServices.provideAPIKey("AIzaSyAnKbHzij1JaG3AVFfeiNkpmKa2aIy44fY")

    GeneratedPluginRegistrant.register(with: self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
