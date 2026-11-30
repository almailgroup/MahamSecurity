// swift-tools-version: 6.0
import PackageDescription

// MahamKit holds everything in the iOS app that does not need UIKit or SwiftUI.
//
//   MahamCore      models, API client, payload encryption, repositories, validation rules
//   MahamFeatures  screen logic: observable view models, navigation state, localization keys
//
// Neither target imports an Apple-only UI framework, so both build and run their tests on
// Linux as well as on a Mac. The app target contains only SwiftUI views, the design system
// and the platform services (camera, location, keychain, push, sockets).

var dependencies: [Package.Dependency] = []
var coreDependencies: [Target.Dependency] = []

#if os(Linux)
// CryptoKit and CommonCrypto do not exist on Linux. swift-crypto supplies the same
// primitives there. On Apple platforms the package has no third-party dependencies.
dependencies.append(.package(url: "https://github.com/apple/swift-crypto.git", "3.0.0"..<"4.0.0"))
coreDependencies.append(.product(name: "Crypto", package: "swift-crypto"))
coreDependencies.append(.product(name: "_CryptoExtras", package: "swift-crypto"))
#endif

let package = Package(
    name: "MahamKit",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "MahamKit", targets: ["MahamCore", "MahamFeatures"]),
    ],
    dependencies: dependencies,
    targets: [
        .target(name: "MahamCore", dependencies: coreDependencies),
        .target(name: "MahamFeatures", dependencies: ["MahamCore"]),
        .testTarget(name: "MahamCoreTests", dependencies: ["MahamCore"]),
        .testTarget(name: "MahamFeaturesTests", dependencies: ["MahamFeatures", "MahamCore"]),
    ],
    swiftLanguageModes: [.v6]
)
