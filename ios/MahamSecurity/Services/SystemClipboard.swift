import MahamFeatures
import UIKit

/// The device's general pasteboard.
struct SystemClipboard: TextClipboard {
    @MainActor
    func copy(_ text: String) {
        UIPasteboard.general.string = text
    }
}
