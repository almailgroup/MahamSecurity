import MahamCore
import MahamFeatures
import SwiftUI

/// "Attendance Info": one day of the user's own attendance with every punch and where it
/// was made. Home's attendance card opens it on today's record; the button in the bar
/// leads on to the whole list.
struct AttendanceInfoScreen: View {
    let attendanceID: String?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AttendanceInfoModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.attendanceInfo))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        model?.openHistory()
                    } label: {
                        Image(systemName: "calendar")
                    }
                    .accessibilityLabel(localizer(.attendance))
                }
            }
            .task {
                if model == nil {
                    model = app.makeAttendanceInfoModel(attendanceID: attendanceID)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            AttendanceInfoContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct AttendanceInfoContent: View {
    let model: AttendanceInfoModel

    @Environment(Localizer.self) private var localizer
    @State private var map: AttendanceMapRequest?

    var body: some View {
        phaseContent
            .task {
                await model.loadIfNeeded()
            }
            .sheet(item: $map) { (request: AttendanceMapRequest) in
                AttendanceMapSheet(request: request)
            }
    }

    @ViewBuilder
    private var phaseContent: some View {
        switch model.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary, retry: reload)
        case .loaded:
            if model.isEmpty {
                EmptyStateView(
                    title: localizer(.noAttendanceDataFoundForThisMonth),
                    systemImage: "calendar.badge.exclamationmark"
                )
            } else {
                loaded
            }
        }
    }

    private var loaded: some View {
        let languageCode: String = localizer.language.code
        let visits: [AttendanceInfoVisit] = model.visits(languageCode: languageCode)
        return MahamScreen {
            AttendanceInfoSummary(model: model, languageCode: languageCode)
            MahamSectionHeader(localizer(.timeLogs))
            ForEach(visits) { (visit: AttendanceInfoVisit) in
                AttendanceInfoVisitView(
                    visit: visit,
                    onCheckInMap: mapAction(for: visit, side: .checkIn),
                    onCheckOutMap: mapAction(for: visit, side: .checkOut)
                )
            }
        }
    }

    /// Nil when the punch has no position to show.
    private func mapAction(for visit: AttendanceInfoVisit, side: PunchSide) -> (() -> Void)? {
        guard let request = model.map(for: visit, side: side) else { return nil }
        return { map = request }
    }

    private func reload() {
        Task {
            await model.load()
        }
    }
}

/// The day, its shift, and when the person first came and last left.
private struct AttendanceInfoSummary: View {
    let model: AttendanceInfoModel
    let languageCode: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(model.dateText(languageCode: languageCode))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let shiftText {
                    Text(shiftText)
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                HStack(alignment: .top) {
                    clockColumn(
                        title: localizer(.clockIn),
                        value: model.clockIn(languageCode: languageCode),
                        alignment: .leading
                    )
                    Spacer(minLength: MahamSpacing.medium)
                    clockColumn(
                        title: localizer(.clockOut),
                        value: model.clockOut(languageCode: languageCode) ?? localizer(.missing),
                        alignment: .trailing
                    )
                }
                .padding(.top, MahamSpacing.xSmall)
            }
        }
    }

    /// "Morning Shift (08:00 AM - 04:00 PM)"
    private var shiftText: String? {
        guard let shift = model.shiftHours else { return nil }
        var words: [String] = []
        if let name = shift.name {
            words.append(localizer(name))
        }
        words.append(localizer(.shift))
        words.append("(\(shift.start) - \(shift.end))")
        return words.joined(separator: " ")
    }

    private func clockColumn(title: String, value: String, alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: MahamSpacing.xSmall) {
            Text(title)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.label)
                .monospacedDigit()
                .foregroundStyle(MahamColor.textPrimary)
        }
    }
}

/// One visit: the check-in and, below it, the check-out or the note that it is missing.
private struct AttendanceInfoVisitView: View {
    let visit: AttendanceInfoVisit
    let onCheckInMap: (() -> Void)?
    let onCheckOutMap: (() -> Void)?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: 0) {
            VStack(spacing: 0) {
                punchRow(side: .checkIn, time: visit.checkIn, address: visit.checkInAddress, onMap: onCheckInMap)
                MahamRowDivider()
                if let checkOut = visit.checkOut {
                    punchRow(side: .checkOut, time: checkOut, address: visit.checkOutAddress, onMap: onCheckOutMap)
                } else {
                    missingRow
                }
            }
        }
    }

    private func punchRow(side: PunchSide, time: String, address: String, onMap: (() -> Void)?) -> some View {
        let sideKey: LKey = side == .checkIn ? LKey.checkIn : LKey.checkOut
        let spoken: String = [localizer(sideKey), time, address].filter { !$0.isEmpty }.joined(separator: ", ")
        return HStack(alignment: .top, spacing: MahamSpacing.small) {
            PunchSymbol(side: side)
                .padding(.top, 2)
            VStack(alignment: .leading, spacing: 2) {
                Text(time)
                    .font(MahamFont.label)
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
                if !address.isEmpty {
                    Text(address)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            .accessibilityLabel(spoken)
            if let onMap {
                AttendanceIconButton(systemImage: "mappin.and.ellipse", label: localizer(.mapView), action: onMap)
            }
        }
        .padding(.leading, MahamSpacing.normal)
        .padding(.trailing, onMap == nil ? MahamSpacing.normal : MahamSpacing.xSmall)
        .padding(.vertical, MahamSpacing.medium)
    }

    private var missingRow: some View {
        HStack(spacing: MahamSpacing.small) {
            PunchSymbol(side: .checkOut)
            Text(localizer(.outMissing))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
            Spacer(minLength: 0)
        }
        .padding(MahamSpacing.normal)
        .background(MahamColor.error.opacity(0.1))
    }
}
