import MahamFeatures
import SwiftUI

/// Shows rich text that the company wrote (a policy, an instruction) as native text:
/// paragraphs, headings, lists, bold, italic, underline, strikethrough and links. It follows
/// the text size and the colours of the current appearance.
///
/// ```swift
/// RichTextView(document: card.text, lineLimit: 6)
/// RichTextView(document: content.text, language: .arabic)
/// ```
///
/// A tapped web, mail or phone link asks before it leaves the app, as in the Flutter app;
/// other links do nothing.
struct RichTextView: View {
    let document: RichTextDocument
    var lineLimit: Int? = nil
    /// The language the text is written in, when it is known: its reading direction is
    /// used whatever the app's language is.
    var language: AppLanguage? = nil

    @Environment(Localizer.self) private var localizer
    @Environment(\.openURL) private var openURL
    @State private var pendingLink: URL?

    var body: some View {
        text
            .environment(\.openURL, OpenURLAction { (url: URL) -> OpenURLAction.Result in
                if LegalHTML.isOpenable(url) {
                    pendingLink = url
                }
                return .handled
            })
            .alert(
                localizer(.openLink),
                isPresented: asksAboutLink,
                presenting: pendingLink,
                actions: { (url: URL) in
                    Button(localizer(.openLink)) {
                        openURL(url)
                    }
                    Button(localizer(.cancel), role: .cancel) {}
                },
                message: { (url: URL) in
                    Text(url.absoluteString)
                }
            )
    }

    @ViewBuilder
    private var text: some View {
        if let language {
            styledText
                .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
        } else {
            styledText
        }
    }

    private var styledText: some View {
        Text(RichTextFormatter.attributedString(from: document))
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textPrimary)
            .tint(MahamColor.brand)
            .lineLimit(lineLimit)
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var asksAboutLink: Binding<Bool> {
        Binding(
            get: { pendingLink != nil },
            set: { (isShown: Bool) in
                if !isShown {
                    pendingLink = nil
                }
            }
        )
    }
}

/// Turns a rich text document into the attributed text SwiftUI draws. Bold and italic are
/// presentation intents, so they follow whatever font the text view is given.
enum RichTextFormatter {
    static func attributedString(from document: RichTextDocument) -> AttributedString {
        var result = AttributedString()
        let markers: [String?] = document.markers
        for (index, block) in document.blocks.enumerated() {
            if index > 0 {
                result.append(AttributedString("\n"))
            }
            if let marker = markers[index] {
                let indent: String = String(repeating: "    ", count: block.listDepth ?? 0)
                result.append(AttributedString(indent + marker + " "))
            }
            for run in block.runs {
                result.append(part(for: run, isHeading: isHeading(block)))
            }
        }
        return result
    }

    private static func isHeading(_ block: RichTextBlock) -> Bool {
        if case .heading = block.kind {
            return true
        }
        return false
    }

    private static func part(for run: RichTextRun, isHeading: Bool) -> AttributedString {
        var part = AttributedString(run.text)
        var intent: InlinePresentationIntent = []
        if run.style.contains(.bold) || isHeading {
            intent.insert(.stronglyEmphasized)
        }
        if run.style.contains(.italic) {
            intent.insert(.emphasized)
        }
        if !intent.isEmpty {
            part[AttributeScopes.FoundationAttributes.InlinePresentationIntentAttribute.self] = intent
        }
        if run.style.contains(.underline) {
            part[AttributeScopes.SwiftUIAttributes.UnderlineStyleAttribute.self] = Text.LineStyle.single
        }
        if run.style.contains(.strikethrough) {
            part[AttributeScopes.SwiftUIAttributes.StrikethroughStyleAttribute.self] = Text.LineStyle.single
        }
        if let link = run.link, let url = URL(string: link.trimmingCharacters(in: .whitespacesAndNewlines)) {
            part[AttributeScopes.FoundationAttributes.LinkAttribute.self] = url
        }
        return part
    }
}
