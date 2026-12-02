import CoreMotion
import Foundation
import MahamFeatures

/// The accelerometer through Core Motion. Readings are in multiples of gravity; the SOS
/// shake rule is written in metres per second squared, as the Flutter sensor reports them.
@MainActor
final class SystemShakeSensor: ShakeSensor {
    private let manager: CMMotionManager = CMMotionManager()

    func start(onMagnitude: @escaping @MainActor (Double) -> Void) {
        guard manager.isAccelerometerAvailable, !manager.isAccelerometerActive else { return }
        // Ten readings a second are enough to tell two shakes apart.
        manager.accelerometerUpdateInterval = 0.1
        manager.startAccelerometerUpdates(to: OperationQueue.main) { (data: CMAccelerometerData?, _: Error?) in
            guard let acceleration: CMAcceleration = data?.acceleration else { return }
            MainActor.assumeIsolated {
                onMagnitude(SystemShakeSensor.metresPerSecondSquared(acceleration))
            }
        }
    }

    func stop() {
        guard manager.isAccelerometerActive else { return }
        manager.stopAccelerometerUpdates()
    }

    private static func metresPerSecondSquared(_ acceleration: CMAcceleration) -> Double {
        let gravities: Double = (acceleration.x * acceleration.x
            + acceleration.y * acceleration.y
            + acceleration.z * acceleration.z).squareRoot()
        return gravities * 9.80665
    }
}
