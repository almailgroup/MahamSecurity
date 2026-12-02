import MahamCore
import MahamFeatures
import SwiftUI

/// A policy in full, in a sheet over its list: its facts, its title and text in each of
/// the four languages, and the files attached to it.
struct PolicyDetailsSheet: View {
    let details: PolicyDetails

    @Environment(Localizer.self) private var localizer
    @State private var language: AppLanguage = .english
    @State private var document: WebDocumentRequest?

    var body: some View {
        MahamSheet(localizer(.policyDetails)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                PolicyFactsBox(
                    audience: details.audience,
                    createdText: details.createdText,
                    templateTitle: details.templateTitle,
                    isActive: details.isActive,
                    roleNames: details.roleNames
                )
                MahamRowDivider()
                languageContent
                if !details.attachments.isEmpty {
                    MahamRowDivider()
                    attachments
                }
            }
        }
        .sheet(item: $document) { (request: WebDocumentRequest) in
            WebDocumentView(url: request.url)
                .ignoresSafeArea()
        }
    }

    private var languageContent: some View {
        let content: PolicyDetails.Content = details.content(in: language)
        return VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.contentByLanguage))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Picker(localizer(.contentByLanguage), selection: $language) {
                ForEach(PolicyDetails.languages) { (option: AppLanguage) in
                    Text(option.tabLabel).tag(option)
                }
            }
            .pickerStyle(.segmented)
            PolicySheetSection(title: localizer(.title)) {
                Text(content.title)
                    .font(MahamFont.body.weight(.medium))
                    .foregroundStyle(MahamColor.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
            }
            PolicySheetSection(title: localizer(.description)) {
                if let text = content.text {
                    RichTextView(document: text, language: language)
                } else {
                    Text(verbatim: "-")
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                }
            }
        }
    }

    private var attachments: some View {
        PolicySheetSection(title: localizer(.documents)) {
            ForEach(details.attachments) { (attachment: PolicyDetails.Attachment) in
                Button {
                    if let url = attachment.url {
                        document = WebDocumentRequest(url: url)
                    }
                } label: {
                    Label(attachment.name, systemImage: "paperclip")
                        .font(MahamFont.label)
                        .foregroundStyle(attachment.url == nil ? MahamColor.textSecondary : MahamColor.brand)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .frame(minHeight: MahamSize.minimumTapTarget)
                        .padding(.horizontal, MahamSpacing.medium)
                        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
                }
                .buttonStyle(.plain)
                .disabled(attachment.url == nil)
            }
        }
    }
}

/// A titled part of the policy sheet.
private struct PolicySheetSection<Content: View>: View {
    let title: String
    let content: Content

    init(title: String, @ViewBuilder content: () -> Content) {
        self.title = title
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
