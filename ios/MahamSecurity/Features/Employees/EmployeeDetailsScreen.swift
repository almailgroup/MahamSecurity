import MahamCore
import MahamFeatures
import SwiftUI

/// "Employee Details": an employee's whole record, read only. It opens on the list's row,
/// when there is one, while the record loads.
struct EmployeeDetailsScreen: View {
    let employeeID: String
    let initial: Employee?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeDetailsModel?

    init(employeeID: String, initial: Employee? = nil) {
        self.employeeID = employeeID
        self.initial = initial
    }

    var body: some View {
        Group {
            if let model {
                EmployeeDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.employeeDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeEmployeeDetailsModel(employeeID: employeeID, initial: initial)
            }
        }
    }
}

/// The leave balance sheet, opened with its own model.
private struct EmployeeBalancesRequest: Identifiable {
    let id = UUID()
    let model: EmployeeLeaveBalancesModel
}

private struct EmployeeDetailsContent: View {
    let model: EmployeeDetailsModel

    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var viewer: AttachmentRequest?
    @State private var balances: EmployeeBalancesRequest?

    var body: some View {
        if model.canView {
            phaseContent
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button {
                            model.openPayrollHistory()
                        } label: {
                            Image(systemName: "banknote")
                        }
                        .accessibilityLabel(localizer(.payrollHistory))
                    }
                }
                .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
                    AttachmentViewer(attachment: request.attachment)
                }
                .sheet(item: $balances) { (request: EmployeeBalancesRequest) in
                    EmployeeLeaveBalancesSheet(model: request.model)
                }
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var phaseContent: some View {
        if model.showsContent {
            details
        } else {
            LoadPhaseView(model.phase, retry: retry) {
                details
            }
        }
    }

    private var details: some View {
        MahamScreen(onRefresh: { await model.reload() }) {
            if let header = model.header {
                EmployeeHeaderCard(header: header) {
                    model.copyEmployeeNumber(with: SystemClipboard())
                }
            }
            EmployeeStatsGrid(stats: model.stats)
            ForEach(model.sections) { (section: EmployeeDetailSection) in
                EmployeeSectionCard(section: section, onViewBalance: openBalances)
                if section.kind == .professional {
                    EmployeeDocumentsCard(
                        tiles: model.documentTiles,
                        attachments: model.attachments
                    ) { (attachment: TaskAttachment) in
                        viewer = AttachmentRequest(attachment: attachment)
                    }
                }
            }
        }
    }

    private func retry() {
        Task {
            await model.reload()
        }
    }

    private func openBalances() {
        balances = EmployeeBalancesRequest(model: model.makeLeaveBalances(leaves: app.leaveRepository))
    }
}

/// The picture, name, type, number and status, and how to reach the employee.
private struct EmployeeHeaderCard: View {
    let header: EmployeeHeader
    let onCopyNumber: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .top, spacing: MahamSpacing.medium) {
                    AvatarView(
                        name: header.name,
                        imageURL: app.configuration.mediaURL(forPath: header.imagePath),
                        size: MahamSize.avatarLarge
                    )
                    identity
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                contacts
            }
        }
    }

    private var identity: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(header.name)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            if let typeTitle = header.typeTitle {
                Text(typeTitle)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if let number = header.employeeNumber {
                numberButton(number)
            }
            StatusChip(localizer(header.isActive ? .active : .inactive), tone: header.isActive ? .success : .danger)
        }
    }

    /// A tap copies the number, as in the Flutter screen.
    private func numberButton(_ number: String) -> some View {
        Button(action: onCopyNumber) {
            HStack(spacing: MahamSpacing.xSmall) {
                Text(localizer(.employeeIdLabel) + ": " + number)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                Image(systemName: "doc.on.doc")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.brand)
                    .accessibilityHidden(true)
            }
            .frame(minHeight: MahamSize.minimumTapTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHint(localizer(.copy))
    }

    @ViewBuilder
    private var contacts: some View {
        if header.email != nil || header.mobile != nil || header.location != nil {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if let email = header.email {
                    contactLine(email, systemImage: "envelope")
                }
                if let mobile = header.mobile {
                    contactLine(mobile, systemImage: "phone")
                        .environment(\.layoutDirection, .leftToRight)
                }
                if let location = header.location {
                    contactLine(location, systemImage: "mappin.and.ellipse")
                }
            }
        }
    }

    private func contactLine(_ text: String, systemImage: String) -> some View {
        Label {
            Text(text)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
        } icon: {
            Image(systemName: systemImage)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.brand)
        }
    }
}

/// Experience, site, days off and leave policy, side by side where they fit.
private struct EmployeeStatsGrid: View {
    let stats: [EmployeeStat]

    @Environment(Localizer.self) private var localizer

    private let columns: [GridItem] = [GridItem(.adaptive(minimum: 140), spacing: MahamSpacing.small, alignment: .top)]

    var body: some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(stats) { (stat: EmployeeStat) in
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Image(systemName: EmployeeDetailText.symbol(stat.field))
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.brand)
                        .accessibilityHidden(true)
                    Text(value(of: stat))
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                        .lineLimit(2)
                    Text(localizer(stat.field.title))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                .padding(MahamSpacing.medium)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
                .overlay {
                    RoundedRectangle.mahamRounded(MahamRadius.medium)
                        .strokeBorder(MahamColor.outline, lineWidth: 1)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func value(of stat: EmployeeStat) -> String {
        guard let value = stat.value else { return "-" }
        let text: String = localizer.composed(value)
        return stat.field == .experience ? text + " Yrs" : text
    }
}

/// One section of the record: its heading and its rows, with "-" for what is not known.
private struct EmployeeSectionCard: View {
    let section: EmployeeDetailSection
    let onViewBalance: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(section.title), systemImage: EmployeeDetailText.symbol(section.kind))
                ForEach(section.rows) { (row: EmployeeDetailRow) in
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        InfoRow(
                            EmployeeDetailText.label(row.field, localizer: localizer),
                            value: row.value.map { (text: ComposedText) in localizer.composed(text) } ?? "-",
                            systemImage: EmployeeDetailText.symbol(row.field)
                        )
                        if row.field == .leavePolicy {
                            balanceButton
                        }
                    }
                }
            }
        }
    }

    private var balanceButton: some View {
        Button(action: onViewBalance) {
            Text(localizer(.viewLeaveBalance))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.brand)
                .frame(minHeight: MahamSize.minimumTapTarget)
        }
        .buttonStyle(.plain)
    }
}

/// Whether the civil ID, passport and licence are on record, and the stored files.
private struct EmployeeDocumentsCard: View {
    let tiles: [EmployeeDocumentTile]
    let attachments: [TaskAttachment]
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    private let columns: [GridItem] = [GridItem(.adaptive(minimum: 140), spacing: MahamSpacing.small, alignment: .top)]

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.documents), systemImage: "folder")
                LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
                    ForEach(tiles) { (tile: EmployeeDocumentTile) in
                        tileView(tile)
                    }
                }
                if !attachments.isEmpty {
                    AttachmentGrid(attachments: attachments, onOpen: onOpen)
                }
            }
        }
    }

    private func tileView(_ tile: EmployeeDocumentTile) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(tile.title))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            StatusChip(localizer(tile.status.title), tone: EmployeeDetailText.tone(tile.status))
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .accessibilityElement(children: .combine)
    }
}

/// The symbols and labels of the record's rows and sections.
enum EmployeeDetailText {
    nonisolated static func symbol(_ kind: EmployeeDetailSection.Kind) -> String {
        switch kind {
        case .personal: return "person"
        case .professional: return "briefcase"
        case .identification: return "person.text.rectangle"
        case .physical: return "ruler"
        case .permanentAddress: return "house"
        case .presentAddress: return "mappin.and.ellipse"
        case .notes: return "note.text"
        }
    }

    nonisolated static func symbol(_ field: EmployeeDetailField) -> String {
        switch field {
        case .dateOfBirth: return "gift"
        case .nationality, .country: return "globe"
        case .gender: return "person.2"
        case .qualification: return "graduationcap"
        case .employeeNumber: return "number"
        case .phone: return "phone"
        case .email: return "envelope"
        case .employeeType: return "person.badge.shield.checkmark"
        case .site: return "building.2"
        case .joinDate, .drivingLicenceExpiry: return "calendar"
        case .weekOff: return "calendar.badge.checkmark"
        case .leavePolicy: return "doc.text"
        case .workLocation, .city: return "mappin.and.ellipse"
        case .civilID: return "creditcard"
        case .civilIDExpiry, .passportExpiry: return "calendar.badge.exclamationmark"
        case .passportNumber: return "book.closed"
        case .drivingLicence: return "car"
        case .height: return "ruler"
        case .weight: return "scalemass"
        case .fullAddress: return "house"
        case .state: return "map"
        case .notes: return "note.text"
        case .experience: return "briefcase"
        }
    }

    /// The Flutter screen adds the unit to the height and the weight.
    @MainActor
    static func label(_ field: EmployeeDetailField, localizer: Localizer) -> String {
        switch field {
        case .height: return localizer(field.title) + " (CM)"
        case .weight: return localizer(field.title) + " (KG)"
        default: return localizer(field.title)
        }
    }

    nonisolated static func tone(_ status: EmployeeDocumentTile.Status) -> StatusTone {
        switch status {
        case .verified: return .success
        case .pending: return .pending
        case .notUploaded: return .danger
        }
    }
}

/// "Leave Balances - Policy": each leave type with what was given, taken and is left.
private struct EmployeeLeaveBalancesSheet: View {
    let model: EmployeeLeaveBalancesModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer.composed(model.title), detents: [.large]) {
            LoadPhaseView(model.phase, retry: retry) {
                if model.rows.isEmpty {
                    EmptyStateView(title: localizer(.noLeaveBalancesFound), systemImage: "calendar")
                } else {
                    VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                        ForEach(model.rows) { (row: EmployeeLeaveBalanceRow) in
                            EmployeeLeaveBalanceCard(row: row)
                        }
                    }
                }
            }
        }
        .task {
            await model.start()
        }
    }

    private func retry() {
        Task {
            await model.reload()
        }
    }
}

private struct EmployeeLeaveBalanceCard: View {
    let row: EmployeeLeaveBalanceRow

    @Environment(Localizer.self) private var localizer

    private let columns: [GridItem] = [GridItem(.adaptive(minimum: 96), spacing: MahamSpacing.small, alignment: .top)]

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                heading
                LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
                    figure(localizer(.leaveBalanceAllocated), row.allocated)
                    figure(localizer(.leaveBalanceTaken), row.taken)
                    figure(localizer(.leaveBalanceRemaining), row.remaining)
                    figure(localizer(.carryForward), row.carryForward)
                    figure(localizer(.eligibleAfter), row.eligibleAfter)
                }
                InfoRow(localizer(.medicalDoc), value: localizer(row.documentsRequired ? .yesLabel : .noLabel))
                InfoRow(localizer(.advanceNotice), value: localizer(row.advanceNoticeRequired ? .yesLabel : .noLabel))
                ForEach(Array(row.noticeRules.enumerated()), id: \.offset) { (item: (offset: Int, element: DisplayText)) in
                    Text(localizer(item.element))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }

    private var heading: some View {
        HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
            VStack(alignment: .leading, spacing: 2) {
                Text(row.name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let code = row.code {
                    Text(code)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let paidTitle = row.paidTitle {
                StatusChip(localizer(paidTitle), tone: row.isPaid ? .success : .neutral)
            }
        }
    }

    private func figure(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(value)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
            Text(label)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}
