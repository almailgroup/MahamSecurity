import MahamCore
import MahamFeatures
import SwiftUI

extension Color {
    /// A colour the attendance rules name as `0xRRGGBB`.
    init(attendanceHex hex: ColorHex) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: 1
        )
    }
}

extension AttendanceActionTone {
    var color: Color {
        switch self {
        case .danger: return MahamColor.error
        case .warning: return Color(attendanceHex: AttendanceTint.warning)
        }
    }
}

/// The "Attendance" row of the profile menu: a guard's own days, or the days of the
/// people a manager looks after.
struct AttendanceScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(NavigationState.self) private var navigation

    var body: some View {
        switch AttendanceScreenKind(for: session.accountType) {
        case .own:
            OwnAttendanceScreen()
        case .employees:
            EmployeeAttendanceScreen()
        case nil:
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

/// A short label in a tinted box. The text keeps the primary text colour, so it reads in
/// both appearances; the colour is carried by the dot, the fill and the border.
struct AttendanceChip: View {
    let text: String
    let color: Color
    var systemImage: String?

    var body: some View {
        HStack(spacing: MahamSpacing.xSmall) {
            if let systemImage {
                Image(systemName: systemImage)
                    .foregroundStyle(color)
                    .accessibilityHidden(true)
            } else {
                Circle()
                    .fill(color)
                    .frame(width: 7, height: 7)
                    .accessibilityHidden(true)
            }
            Text(text)
                .foregroundStyle(MahamColor.textPrimary)
        }
        .font(MahamFont.caption.weight(.semibold))
        .padding(.horizontal, MahamSpacing.small)
        .padding(.vertical, MahamSpacing.xSmall)
        .background(color.opacity(0.15), in: RoundedRectangle.mahamRounded(MahamRadius.small))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.small)
                .strokeBorder(color.opacity(0.4), lineWidth: 1)
        }
    }
}

/// The arrow that marks a check-in (green, inward) or a check-out (red, outward).
struct PunchSymbol: View {
    let side: PunchSide

    var body: some View {
        Image(systemName: side == .checkIn ? "arrow.down.left" : "arrow.up.right")
            .font(MahamFont.label)
            .foregroundStyle(side == .checkIn ? MahamColor.success : MahamColor.error)
            .accessibilityHidden(true)
    }
}

/// An icon button of the smallest tappable size.
struct AttendanceIconButton: View {
    let systemImage: String
    let label: String
    var tint: Color = MahamColor.textSecondary
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: systemImage)
                .font(MahamFont.body)
                .foregroundStyle(tint)
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// The two chips that say how many approval requests of a day are still open.
struct ApprovalBacklogChips: View {
    let backlog: AttendanceApprovalBacklog

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .trailing, spacing: MahamSpacing.xSmall) {
            if backlog.sitePending > 0 {
                AttendanceChip(
                    text: localizer(.attendanceSitePendingCount, String(backlog.sitePending)),
                    color: Color(attendanceHex: AttendanceApprovalStatus.pending.colorHex)
                )
            }
            if backlog.awaitingCompany > 0 {
                AttendanceChip(
                    text: localizer(.attendanceAwaitingCompanyCount, String(backlog.awaitingCompany)),
                    color: Color(attendanceHex: AttendanceTint.awaitingCompany)
                )
            }
        }
    }
}

/// The card of one day of one person: who and where, the date and status, the hours, and
/// what is still open. In the list the whole card opens the day; in the day's own screen
/// it is plain.
struct AttendanceDayCardView: View {
    let card: AttendanceDayCard
    let imageURL: URL?
    /// False on the day's own screen, which shows the day action and the pending manual
    /// changes in full below the card.
    let showsListExtras: Bool
    let onOpen: (() -> Void)?
    let onMap: () -> Void
    let onReminders: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: 0) {
            VStack(spacing: 0) {
                header
                    .padding(MahamSpacing.normal)
                MahamRowDivider()
                opening {
                    VStack(spacing: 0) {
                        dateRow
                            .padding(.horizontal, MahamSpacing.normal)
                            .padding(.vertical, MahamSpacing.medium)
                        MahamRowDivider()
                        hoursRow
                            .padding(.horizontal, MahamSpacing.normal)
                            .padding(.vertical, MahamSpacing.medium)
                    }
                }
            }
        }
    }

    /// Wraps a part of the card in the button that opens the day, where there is one.
    @ViewBuilder
    private func opening<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        let built: Content = content()
        if let onOpen {
            Button(action: onOpen) {
                built
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint(localizer(.viewAttendanceInfo))
        } else {
            built
        }
    }

    private var header: some View {
        HStack(spacing: MahamSpacing.small) {
            opening {
                HStack(spacing: MahamSpacing.medium) {
                    AvatarView(name: card.personName ?? "", imageURL: imageURL)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(card.personName ?? "—")
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                        if let siteName = card.siteName {
                            Text(siteName)
                                .font(MahamFont.caption)
                                .foregroundStyle(MahamColor.textSecondary)
                        }
                    }
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            if card.selfieReminderCount > 0 {
                reminderButton
            }
            if card.hasPunches {
                AttendanceIconButton(systemImage: "mappin.and.ellipse", label: localizer(.mapView), action: onMap)
            }
            if showsListExtras, card.pendingManualEntryCount > 0 {
                AttendanceChip(
                    text: localizer(.attendancePendingCount, String(card.pendingManualEntryCount)),
                    color: Color(attendanceHex: AttendanceTint.warning),
                    systemImage: "eye.fill"
                )
            }
        }
    }

    private var reminderButton: some View {
        Button(action: onReminders) {
            Image(systemName: "photo.on.rectangle")
                .font(MahamFont.body)
                .foregroundStyle(Color(attendanceHex: AttendanceTint.warning))
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                .overlay(alignment: .topTrailing) {
                    CountBadge(String(card.selfieReminderCount))
                }
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(localizer(.allSelfieRemindersCount, String(card.selfieReminderCount)))
    }

    private var dateRow: some View {
        HStack(spacing: MahamSpacing.small) {
            Text(card.dateText ?? "—")
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
            if let status = card.status {
                AttendanceChip(text: status.label.uppercased(), color: Color(attendanceHex: status.colorHex))
            }
            Spacer(minLength: 0)
        }
    }

    private var hoursRow: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                hoursLabel(localizer(.effectiveHours))
                hoursValue(card.effectiveHours)
                if showsListExtras, let action = card.action {
                    AttendanceChip(text: Self.title(of: action, localizer: localizer), color: action.tone.color)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            VStack(alignment: .trailing, spacing: MahamSpacing.xSmall) {
                hoursLabel(localizer(.grossHours))
                hoursValue(card.grossHours)
                if card.backlog.hasPending {
                    ApprovalBacklogChips(backlog: card.backlog)
                }
            }
            .frame(maxWidth: .infinity, alignment: .trailing)
        }
    }

    private func hoursLabel(_ text: String) -> some View {
        Text(text.uppercased())
            .font(MahamFont.caption.weight(.semibold))
            .foregroundStyle(MahamColor.textSecondary)
    }

    private func hoursValue(_ text: String) -> some View {
        Text(text)
            .font(MahamFont.bodyStrong)
            .monospacedDigit()
            .foregroundStyle(MahamColor.textPrimary)
    }

    /// "PENALTY DEDUCTION (KWD 5)"
    static func title(of action: AttendanceDayAction, localizer: Localizer) -> String {
        let title: String = localizer(action.title)
        guard let amount = action.amount else { return title.uppercased() }
        return "\(title) (KWD \(amount))".uppercased()
    }
}

/// A photo to look at closely.
struct AttendancePhotoRequest: Identifiable {
    let id = UUID()
    let url: URL
}

/// One photo on a dark ground, which can be pinched larger.
struct AttendancePhotoSheet: View {
    let url: URL

    @State private var scale: CGFloat = 1
    @State private var settledScale: CGFloat = 1

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Color.black
                .ignoresSafeArea()
            AsyncImage(url: url) { (phase: AsyncImagePhase) in
                photo(for: phase)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            closeButton
        }
    }

    @ViewBuilder
    private func photo(for phase: AsyncImagePhase) -> some View {
        if let image = phase.image {
            image
                .resizable()
                .scaledToFit()
                .scaleEffect(scale)
                .gesture(zoom)
                .accessibilityLabel(localizer(.attendancePhoto))
        } else if phase.error != nil {
            Image(systemName: "photo")
                .font(.system(size: 44))
                .foregroundStyle(Color.white.opacity(0.7))
                .accessibilityLabel(localizer(.noDataFound))
        } else {
            ProgressView()
                .tint(Color.white)
                .accessibilityLabel(localizer(.loading))
        }
    }

    private var zoom: some Gesture {
        MagnifyGesture()
            .onChanged { (value: MagnifyGesture.Value) in
                scale = min(max(settledScale * value.magnification, 0.9), 3)
            }
            .onEnded { (_: MagnifyGesture.Value) in
                settledScale = scale
            }
    }

    private var closeButton: some View {
        Button {
            dismiss()
        } label: {
            Image(systemName: "xmark")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(Color.white)
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                .background(Color.white.opacity(0.2), in: Circle())
        }
        .padding(MahamSpacing.normal)
        .accessibilityLabel(localizer(.close))
    }
}
