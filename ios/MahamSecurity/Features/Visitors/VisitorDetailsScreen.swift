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
                        MahamToolbarButton(localizer(.edit), systemImage: "pencil") {
                            model.edit()
                        }
                    }
                }
            }
            .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
                AttachmentViewer(attachment: request.attachment)
            }
            .overlay {
                if model.isCheckingOut {
                    BlockingLoaderView()
                }
            }
            .task {
                await model.start()
            }
    }

    private func screen(details: VisitorDetails) -> some View {
        MahamScreen {
            VisitorInfoCard(details: details)
            if model.canCheckOut {
                // Saved at once with the time now; "Edit" still changes the time.
                MahamButton(
                    localizer(.attendanceCheckOut),
                    systemImage: "rectangle.portrait.and.arrow.right",
                    size: .key
                ) {
                    Task {
                        await model.checkOut()
                    }
                }
            }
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
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            headerLine
            if let link = ContactLink.call(details.mobile) {
                ContactLinkButton(link: link)
            }
        }
    }

    private var headerLine: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            MahamSymbolTile("person.fill", size: 48)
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
        case .checkIn: return "arrow.forward"
        case .checkOut: return "arrow.backward"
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
            MahamSymbolTile("building.2", fill: MahamColor.brand.opacity(0.1), size: 40)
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
                    QRCodeView(text: code)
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
            MahamSymbolTile("qrcode", fill: MahamColor.brand.opacity(0.1), size: 40)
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
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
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
            Label(localizer(.noScanHistoryAvailable), systemImage: "tray")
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
