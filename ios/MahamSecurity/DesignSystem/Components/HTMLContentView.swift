import SwiftUI
import WebKit

/// Shows a page of HTML that someone else wrote, such as a legal page or a policy: it
/// scrolls by itself, has no background of its own, runs no scripts, and never leaves the
/// page. A tapped link is handed to `onLinkTapped`, which decides what happens.
///
/// ```swift
/// HTMLContentView(html: page) { (url: URL) in model.linkTapped(url) }
/// ```
///
/// Pass a whole document. Its own style sheet decides the text size and the colours of the
/// light and dark appearance, because the web view does not inherit them from SwiftUI.
struct HTMLContentView: UIViewRepresentable {
    let html: String
    let onLinkTapped: (URL) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onLinkTapped: onLinkTapped)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration: WKWebViewConfiguration = WKWebViewConfiguration()
        configuration.defaultWebpagePreferences.allowsContentJavaScript = false
        let webView: WKWebView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = UIColor.clear
        webView.scrollView.backgroundColor = UIColor.clear
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.onLinkTapped = onLinkTapped
        // Loading again on every redraw would throw the reader back to the top.
        guard context.coordinator.loadedHTML != html else { return }
        context.coordinator.loadedHTML = html
        webView.loadHTMLString(html, baseURL: nil)
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var onLinkTapped: (URL) -> Void
        var loadedHTML: String?

        init(onLinkTapped: @escaping (URL) -> Void) {
            self.onLinkTapped = onLinkTapped
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction
        ) async -> WKNavigationActionPolicy {
            switch navigationAction.navigationType {
            case .other:
                // The page itself, loaded from the string.
                return .allow
            case .linkActivated:
                if let url = navigationAction.request.url {
                    onLinkTapped(url)
                }
                return .cancel
            default:
                return .cancel
            }
        }
    }
}
