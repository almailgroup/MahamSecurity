import Flutter
import UIKit
import GoogleMaps
import Firebase

@main
@objc class AppDelegate: FlutterAppDelegate {

    private var faceFrameObserver: FaceFrameObserver?

    override func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        FirebaseApp.configure()

        if #available(iOS 10.0, *) {
            UNUserNotificationCenter.current().delegate = self as? UNUserNotificationCenterDelegate
        }

        GMSServices.provideAPIKey("AIzaSyAA_DTZQIpCwUwf3nG6Q6VphUX7re0FuJk")

        GeneratedPluginRegistrant.register(with: self)

        if let controller = window?.rootViewController as? FlutterViewController {
            let faceDetectionChannel = FlutterMethodChannel(
                name: "face_detection",
                binaryMessenger: controller.binaryMessenger
            )

            faceFrameObserver = FaceFrameObserver()

            faceDetectionChannel.setMethodCallHandler { [weak self] call, result in
                guard let self = self else { return }
                switch call.method {
                case "detectFaceInImage":
                    guard let args = call.arguments as? [String: Any],
                          let filePath = args["filePath"] as? String else {
                        result(FlutterError(code: "INVALID_ARGUMENT", message: "filePath is required", details: nil))
                        return
                    }
                    self.faceFrameObserver?.detectFaceInImage(filePath: filePath, result: result)
                default:
                    result(FlutterMethodNotImplemented)
                }
            }
        }

        return super.application(application, didFinishLaunchingWithOptions: launchOptions)
    }
}
