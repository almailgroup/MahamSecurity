import MahamCore
import MahamFeatures
import SwiftUI

/// "Site Details": the site's contact and position, its check-in QR code for a role that
/// may see it, and the site's own lists.
struct SiteDetailsScreen: View {
    let site: Site

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SiteDetailsModel?

    var body: some View {
        Group {
            if let model {
                SiteDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSiteDetailsModel(site: site)
            }
        }
    }

    /// The site's name, as the Flutter screen titles it, else "Site Details".
    private var title: String {
        let name: String = site.name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return name.isEmpty ? localizer(.siteDetails) : name
    }
}

private struct SiteDetailsContent: View {
    let model: SiteDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        if model.canView {
            MahamScreen {
                SiteHeaderCard(header: model.header)
                if model.showsQRCode {
                    SiteQRCodeCard(model: model, onRegenerate: askToRegenerate)
                }
                Text(localizer(.mainFeatures))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                SiteModuleGrid { (module: SiteModule) in
                    model.open(module)
                }
            }
            .mahamConfirmation($confirmation)
            .sheet(item: exportedFile) { (file: ExportedFile) in
                ShareSheet(items: [file.url])
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var exportedFile: Binding<ExportedFile?> {
        Binding(
            get: { model.exportedFile },
            set: { (file: ExportedFile?) in model.exportedFile = file }
        )
    }

    /// The old code stops working at once, so the user is asked first.
    private func askToRegenerate() {
        let question: EmployeeQuestion = model.regenerateQuestion
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.regenerate()
            }
        }
    }
}

/// The site's name and status, and its phone, email, address and allowed radius.
private struct SiteHeaderCard: View {
    let header: SiteHeader

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .center, spacing: MahamSpacing.medium) {
                    SiteBadge(size: 52)
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(header.name)
                            .font(MahamFont.heading)
                            .foregroundStyle(MahamColor.textPrimary)
                            .accessibilityAddTraits(.isHeader)
                        StatusChip(localizer(header.statusTitle), tone: header.isActive ? .success : .danger)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                if hasLines {
                    MahamRowDivider()
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        if let mobile = header.mobile {
                            SiteLine(text: DirectionalText.leftToRight(mobile), systemImage: "phone")
                                .phoneNumberLayout()
                        }
                        if let email = header.email {
                            SiteLine(text: email, systemImage: "envelope")
                        }
                        if let address = header.address {
                            SiteLine(text: address, systemImage: "mappin.and.ellipse")
                        }
                        if let radius = header.radius {
                            SiteLine(text: localizer(.allowedRadiusLabel) + ": " + radius, systemImage: "dot.radiowaves.left.and.right")
                        }
                    }
                }
            }
        }
    }

    private var hasLines: Bool {
        header.mobile != nil || header.email != nil || header.address != nil || header.radius != nil
    }
}

/// "Site QR Code": the code guards scan to check in at the site, the buttons that save it
/// and make a new one, when it was made, and what a new one does to the old.
private struct SiteQRCodeCard: View {
    let model: SiteDetailsModel
    let onRegenerate: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                CardHeading(localizer(.siteQrCode), systemImage: "qrcode")
                code
                    .frame(width: 220, height: 220)
                    .frame(maxWidth: .infinity)
                buttons
                generatedAt
                SiteQRWarning(text: localizer(.regenerateQrWarning))
            }
        }
    }

    @ViewBuilder
    private var code: some View {
        if let key = model.qrKey {
            QRCodeView(text: key)
                .accessibilityLabel(localizer(.siteQrCode))
        } else if model.isLoadingQR {
            ProgressView()
        } else {
            Image(systemName: "qrcode")
                .font(.system(size: 48))
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
        }
    }

    /// Side by side where they fit, else one above the other.
    private var buttons: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.small) {
                downloadButton
                regenerateButton
            }
            VStack(spacing: MahamSpacing.small) {
                downloadButton
                regenerateButton
            }
        }
    }

    private var downloadButton: some View {
        MahamButton(localizer(.downloadQrCode), systemImage: "arrow.down.circle", kind: .secondary) {
            guard let key = model.qrKey, let png: Data = QRCodeRenderer.png(key) else { return }
            model.saveQRCode(png: png)
        }
        .disabled(!model.canDownload)
    }

    private var regenerateButton: some View {
        MahamButton(
            localizer(.regenerateQr),
            systemImage: "arrow.clockwise",
            kind: .secondary,
            isLoading: model.isRegenerating,
            action: onRegenerate
        )
        .disabled(!model.canRegenerate)
    }

    private var generatedAt: some View {
        HStack(spacing: MahamSpacing.medium) {
            Image(systemName: "calendar")
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(.generatedAt))
                    .font(MahamFont.caption.weight(.bold))
                    .foregroundStyle(MahamColor.textSecondary)
                Text(model.generatedAtText)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(MahamSpacing.normal)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.outline, lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
    }
}

/// A warning in the theme's error colour, such as what a new QR code does to the old one.
private struct SiteQRWarning: View {
    let text: String

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundStyle(MahamColor.error)
                .accessibilityHidden(true)
            Text(text)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.error)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(MahamSpacing.normal)
        .background(MahamColor.error.opacity(0.08), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.error.opacity(0.25), lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
    }
}

/// "Main Features": the site's lists, each opened on the site.
private struct SiteModuleGrid: View {
    let onOpen: (SiteModule) -> Void

    @Environment(Localizer.self) private var localizer
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    /// Two tiles a row, as on the home screen, so the words can be button-sized; one at the
    /// accessibility text sizes.
    private var columns: [GridItem] {
        let count: Int = dynamicTypeSize.isAccessibilitySize ? 1 : 2
        return Array(repeating: GridItem(.flexible(), spacing: MahamSpacing.medium, alignment: .top), count: count)
    }

    var body: some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.medium) {
            ForEach(SiteModule.allCases) { (module: SiteModule) in
                Button {
                    onOpen(module)
                } label: {
                    VStack(spacing: MahamSpacing.small) {
                        Image(systemName: Self.symbol(module))
                            .font(MahamFont.heading)
                            .foregroundStyle(MahamColor.brandText)
                            .frame(width: 44, height: 44)
                            .background(MahamColor.brand.opacity(0.12), in: Circle())
                            .accessibilityHidden(true)
                        Text(localizer(module.title))
                            .font(MahamFont.button)
                            .dynamicTypeSize(DynamicTypeSize.large...)
                            .foregroundStyle(MahamColor.textPrimary)
                            .multilineTextAlignment(.center)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(MahamSpacing.medium)
                    .frame(maxWidth: .infinity, minHeight: 110)
                    .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
                    .overlay {
                        RoundedRectangle.mahamRounded(MahamRadius.medium)
                            .strokeBorder(MahamColor.outline, lineWidth: 1)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }

    nonisolated static func symbol(_ module: SiteModule) -> String {
        switch module {
        case .employees: return "person.3"
        case .shifting: return "clock.arrow.2.circlepath"
        case .scheduling: return "calendar.badge.clock"
        case .tasks: return "checklist"
        case .leave: return "calendar.badge.minus"
        case .attendance: return "calendar"
        case .visitorLog: return "person.badge.clock"
        case .incidentReports: return "exclamationmark.bubble"
        case .notes: return "note.text"
        case .complaints: return "text.bubble"
        }
    }
}
