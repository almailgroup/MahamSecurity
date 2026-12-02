import CoreImage
import CoreImage.CIFilterBuiltins
import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// One visitor in full: the visitor, the duty information, the documents and vehicles,
/// the pass's QR code and the scans of the pass. A guard can change the visitor.
struct VisitorDetailsScreen: View {
    let visitor: Visitor

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: VisitorDetailsModel?

    var body: some View {
        Group {
            if let model {
                VisitorDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.visitorEntryTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeVisitorDetailsModel(visitor: visitor)
            }
        }
    }
}

private struct VisitorDetailsContent: View {
    let model: VisitorDetailsModel

    @Environment(Localizer.self) private var localizer
    @State private var viewer: AttachmentRequest?

    var body: some View {
        screen(details: model.details)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    if model.canEdit {
                        Button {
                            model.edit()
                        } label: {
                            Image(systemName: "pencil")
                        }
                        .accessibilityLabel(localizer(.edit))
                    }
                }
            }
            .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
                AttachmentViewer(attachment: request.attachment)
            }
            .task {
                await model.start()
            }
    }

    private func screen(details: VisitorDetails) -> some View {
        MahamScreen {
            VisitorInfoCard(details: details)
            if !details.duty.isEmpty {
                VisitorDutyCard(people: details.duty)
            }
            ForEach(details.documents) { (group: VisitorDocumentGroup) in
                VisitorDocumentGroupView(group: group, onOpen: open)
            }
            if !details.vehicles.isEmpty {
                VisitorVehiclesCard(vehicles: details.vehicles, onOpen: open)
            }
            VisitorPassCard(code: details.passCode)
            VisitorScanHistoryCard(rows: model.scanRows, isLoading: model.isLoadingScans)
        }
    }

    private func open(_ attachment: TaskAttachment) {
        viewer = AttachmentRequest(attachment: attachment)
    }
}

/// The visitor's name, contact, state and every detail line.
private struct VisitorInfoCard: View {
    let details: VisitorDetails

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                header
                MahamRowDivider()
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    ForEach(details.lines) { (line: VisitorDetailLine) in
                        InfoRow(localizer(line.label), value: localizer(line.value), systemImage: symbol(of: line.kind))
                    }
                }
            }
        }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: "person.fill")
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.brand)
                .frame(width: 48, height: 48)
                .background(MahamColor.brand.opacity(0.12), in: Circle())
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(details.name)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                if let mobile = details.mobile {
                    Text(DirectionalText.leftToRight(mobile))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                if let email = details.email {
                    Text(email)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            VisitorStatusChip(title: localizer(details.statusTitle), isCheckedIn: details.isCheckedIn)
        }
    }

    private func symbol(of kind: VisitorDetailLine.Kind) -> String {
        switch kind {
        case .passID: return "qrcode"
        case .checkIn: return "arrow.right.to.line"
        case .checkOut: return "arrow.left.to.line"
        case .purpose: return "tag"
        case .reason: return "info.circle"
        case .email: return "envelope"
        case .vehicleNo: return "car"
        case .civilID: return "person.text.rectangle"
        case .passport: return "book.closed"
        case .notes: return "note.text"
        }
    }
}

/// "Duty Information": the site and the employee who registered the visitor.
private struct VisitorDutyCard: View {
    let people: [VisitorDutyPerson]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.dutyInformation), systemImage: "shield")
                ForEach(people, id: \.self) { (person: VisitorDutyPerson) in
                    VisitorDutyPersonRow(person: person)
                }
            }
        }
    }
}

private struct VisitorDutyPersonRow: View {
    let person: VisitorDutyPerson

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            avatar
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(person.title))
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                Text(person.name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let mobile = person.mobile {
                    Label(DirectionalText.leftToRight(mobile), systemImage: "phone")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                if let email = person.email {
                    Label(email, systemImage: "envelope")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private var avatar: some View {
        if person.isSite {
            Image(systemName: "building.2")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.brand)
                .frame(width: 40, height: 40)
                .background(MahamColor.brand.opacity(0.1), in: Circle())
                .accessibilityHidden(true)
        } else {
            AvatarView(name: person.name, imageURL: person.imageURL, size: 40)
                .accessibilityHidden(true)
        }
    }
}

/// The pictures of one document; a tap opens one.
private struct VisitorDocumentGroupView: View {
    let group: VisitorDocumentGroup
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(title)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: MahamSpacing.medium) {
                    ForEach(group.files) { (file: TaskAttachment) in
                        Button {
                            onOpen(file)
                        } label: {
                            AttachmentThumbnail(attachment: file, size: 140)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(title)
                    }
                }
            }
        }
    }

    private var title: String {
        group.titleKeys.map { (key: LKey) in localizer(key) }.joined(separator: " ")
    }
}

/// The visitor's vehicles: the number and the photo of each.
private struct VisitorVehiclesCard: View {
    let vehicles: [VisitorVehicleRow]
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.vehiclesLabel), systemImage: "car")
                ForEach(vehicles) { (vehicle: VisitorVehicleRow) in
                    row(vehicle)
                }
            }
        }
    }

    private func row(_ vehicle: VisitorVehicleRow) -> some View {
        HStack(spacing: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(.plateNumber))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                Text(vehicle.vehicleNo)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let image = vehicle.image {
                Button {
                    onOpen(image)
                } label: {
                    AttachmentThumbnail(attachment: image, size: 64)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(localizer(.vehiclesLabel) + " " + vehicle.vehicleNo)
            }
        }
    }
}

/// The pass's QR code, shown or hidden with a tap.
private struct VisitorPassCard: View {
    let code: String

    @State private var isShown: Bool = false
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(spacing: MahamSpacing.medium) {
                Button {
                    isShown.toggle()
                } label: {
                    header
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isShown ? .isSelected : [])
                if isShown {
                    MahamRowDivider()
                    VisitorQRCodeView(text: code)
                        .frame(width: 220, height: 220)
                        .accessibilityLabel(localizer(.visitorPassQrTitle))
                    Text(localizer(.visitorPassQrScanDesc))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }

    private var header: some View {
        HStack(spacing: MahamSpacing.medium) {
            Image(systemName: "qrcode")
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.brand)
                .frame(width: 40, height: 40)
                .background(MahamColor.brand.opacity(0.1), in: Circle())
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(.visitorPassQrTitle))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(localizer(.tapToShowHideQr))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: isShown ? "chevron.up" : "chevron.down")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
        }
        .contentShape(Rectangle())
    }
}

/// A QR code drawn black on white, so that any scanner reads it in either appearance.
private struct VisitorQRCodeView: View {
    let text: String

    var body: some View {
        if let image: UIImage = Self.render(text) {
            Image(uiImage: image)
                .interpolation(.none)
                .resizable()
                .scaledToFit()
                .padding(MahamSpacing.small)
                .background(Color.white, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        } else {
            Image(systemName: "qrcode")
                .font(.system(size: 80))
                .foregroundStyle(MahamColor.textSecondary)
        }
    }

    private static func render(_ text: String) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "H"
        guard let output: CIImage = filter.outputImage else { return nil }
        let scaled: CIImage = output.transformed(by: CGAffineTransform(scaleX: 10, y: 10))
        let context: CIContext = CIContext()
        guard let cgImage: CGImage = context.createCGImage(scaled, from: scaled.extent) else { return nil }
        return UIImage(cgImage: cgImage)
    }
}

/// "Scan History": every scan of the pass, the newest first.
private struct VisitorScanHistoryCard: View {
    let rows: [VisitorScanRow]
    let isLoading: Bool

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                header
                MahamRowDivider()
                content
            }
        }
    }

    private var header: some View {
        HStack(spacing: MahamSpacing.small) {
            Label {
                Text(localizer(.scanHistoryTitle))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
            } icon: {
                Image(systemName: "clock.arrow.circlepath")
                    .foregroundStyle(MahamColor.brand)
            }
            .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            if isLoading {
                ProgressView()
                    .accessibilityLabel(localizer(.loading))
            } else if !rows.isEmpty {
                Text(String(rows.count))
                    .font(MahamFont.caption.weight(.bold))
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
                    .padding(.horizontal, MahamSpacing.small)
                    .padding(.vertical, 2)
                    .background(MahamColor.brand.opacity(0.12), in: Capsule())
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if isLoading {
            EmptyView()
        } else if rows.isEmpty {
            Label(localizer(.noScanHistoryAvailable), systemImage: "clock.badge.xmark")
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
        } else {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                ForEach(rows) { (row: VisitorScanRow) in
                    VisitorScanRowView(row: row)
                }
            }
        }
    }
}

private struct VisitorScanRowView: View {
    let row: VisitorScanRow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Text(String(row.number))
                .font(MahamFont.label.weight(.bold))
                .foregroundStyle(MahamColor.textPrimary)
                .frame(width: 32, height: 32)
                .background(MahamColor.brand.opacity(0.12), in: Circle())
            VStack(alignment: .leading, spacing: 2) {
                Label(row.location ?? localizer(.unknownLocation), systemImage: "mappin")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Label(row.time, systemImage: "clock")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                if let scannedBy = row.scannedBy {
                    Label(localizer(.scannedBy, scannedBy), systemImage: "person")
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }
}
