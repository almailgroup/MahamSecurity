import MahamCore
import MahamFeatures
import SwiftUI

/// A person's own attendance, day by day: the last thirty days or one of the six months
/// before this one. A guard reaches it from "Attendance", a site supervisor from the
/// first row of the Attendance group, and both from "Attendance Info".
struct OwnAttendanceScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: OwnAttendanceModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.attendance))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeOwnAttendanceModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            OwnAttendanceContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct OwnAttendanceContent: View {
    let model: OwnAttendanceModel

    @Environment(Localizer.self) private var localizer
    @State private var timeLog: AttendanceTimeLog?
    @State private var map: AttendanceMapRequest?

    var body: some View {
        VStack(spacing: 0) {
            OwnAttendanceSpanStrip(model: model)
            phaseContent
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .task {
            await model.loadIfNeeded()
        }
        .sheet(item: $timeLog) { (log: AttendanceTimeLog) in
            AttendanceTimeLogSheet(log: log)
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
                ScrollView {
                    EmptyStateView(
                        title: localizer(.noAttendanceDataFoundForThisMonth),
                        systemImage: "calendar.badge.exclamationmark"
                    )
                    .padding(.top, MahamSpacing.xxxLarge)
                }
            } else {
                rows
            }
        }
    }

    private var rows: some View {
        let rows: [OwnAttendanceRow] = model.rows(languageCode: localizer.language.code)
        return ScrollView {
            VStack(spacing: 0) {
                OwnAttendanceHeaderRow()
                ForEach(rows) { (row: OwnAttendanceRow) in
                    OwnAttendanceRowView(
                        row: row,
                        onMap: { map = model.map(for: row) },
                        onLog: { timeLog = model.timeLog(for: row, languageCode: localizer.language.code) }
                    )
                    MahamRowDivider()
                }
            }
            .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
            .clipShape(RoundedRectangle.mahamRounded(MahamRadius.normal))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.normal)
                    .strokeBorder(MahamColor.outline, lineWidth: 1)
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
    }

    private func reload() {
        Task {
            await model.load()
        }
    }
}

/// "30 DAYS" and the six months before the current one.
private struct OwnAttendanceSpanStrip: View {
    let model: OwnAttendanceModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let spans: [OwnAttendanceModel.Span] = model.spans(languageCode: localizer.language.code)
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: MahamSpacing.small) {
                ForEach(spans) { (span: OwnAttendanceModel.Span) in
                    spanButton(span)
                }
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.medium)
        }
    }

    private func spanButton(_ span: OwnAttendanceModel.Span) -> some View {
        let isSelected: Bool = span.id == model.selectedSpan
        return Button {
            Task {
                await model.select(span)
            }
        } label: {
            Text(span.monthName ?? localizer(.thirtyDays))
                .font(MahamFont.label)
                .foregroundStyle(isSelected ? MahamColor.onBrand : MahamColor.textPrimary)
                .padding(.horizontal, MahamSpacing.normal)
                .frame(minHeight: MahamSize.minimumTapTarget)
                .background(
                    isSelected ? MahamColor.brand : MahamColor.surface,
                    in: RoundedRectangle.mahamRounded(MahamRadius.small)
                )
                .overlay {
                    RoundedRectangle.mahamRounded(MahamRadius.small)
                        .strokeBorder(MahamColor.outlineStrong.opacity(0.4), lineWidth: 1)
                }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

private struct OwnAttendanceHeaderRow: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.small) {
            Text(localizer(.date))
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(localizer(.grossHours).uppercased())
            Text(localizer(.log))
                .frame(minWidth: MahamSize.minimumTapTarget)
        }
        .font(MahamFont.caption.weight(.semibold))
        .foregroundStyle(MahamColor.textSecondary)
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
        .background(MahamColor.surfaceMuted)
        .accessibilityHidden(true)
    }
}

private struct OwnAttendanceRowView: View {
    let row: OwnAttendanceRow
    let onMap: () -> Void
    let onLog: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.small) {
            VStack(alignment: .leading, spacing: 2) {
                Text(row.dateText)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                if let sideLabel = row.sideLabel {
                    Text(sideLabel)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            detail
        }
        .padding(.leading, MahamSpacing.normal)
        .padding(.trailing, MahamSpacing.xSmall)
        .frame(minHeight: MahamSize.control)
        .background(tint)
    }

    private var tint: Color {
        guard let hex = row.tintHex else { return Color.clear }
        return Color(attendanceHex: hex).opacity(0.3)
    }

    @ViewBuilder
    private var detail: some View {
        switch row.detail {
        case .status(let label):
            Text(label)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .padding(.trailing, MahamSpacing.medium)
        case .worked(let hours, let hasPunches):
            if hasPunches {
                AttendanceIconButton(systemImage: "mappin.and.ellipse", label: localizer(.mapView), action: onMap)
            }
            Text(hours)
                .font(MahamFont.body)
                .monospacedDigit()
                .foregroundStyle(MahamColor.textPrimary)
            AttendanceIconButton(systemImage: "info.circle", label: localizer(.timeLogs), action: onLog)
        }
    }
}

/// "Time Logs": the shift of a day and every visit with its check-in and check-out.
struct AttendanceTimeLogSheet: View {
    let log: AttendanceTimeLog

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.timeLogs)) {
            VStack(spacing: MahamSpacing.medium) {
                shiftBox
                if !log.entries.isEmpty {
                    entries
                }
            }
        }
    }

    /// "Morning Shift (Nov 14)". A shift without one of the three known names shows the
    /// word alone.
    private var shiftTitle: String {
        var words: [String] = []
        if let name = log.shiftName {
            words.append(localizer(name))
        }
        words.append(localizer(.shift))
        words.append("(\(log.dateText))")
        return words.joined(separator: " ")
    }

    private var shiftBox: some View {
        VStack(spacing: 2) {
            Text(shiftTitle)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
            Text(verbatim: log.startTime + " - " + log.endTime)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(MahamSpacing.medium)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
    }

    private var entries: some View {
        VStack(spacing: 0) {
            HStack {
                columnTitle(.checkIn, text: localizer(.checkin))
                Spacer(minLength: MahamSpacing.small)
                columnTitle(.checkOut, text: localizer(.checkout))
            }
            .padding(MahamSpacing.medium)
            .background(MahamColor.surfaceMuted)
            ForEach(log.entries) { (entry: AttendanceTimeLog.Entry) in
                MahamRowDivider()
                AttendanceTimeLogRow(entry: entry)
            }
        }
        .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.outline, lineWidth: 1)
        }
    }

    private func columnTitle(_ side: PunchSide, text: String) -> some View {
        HStack(spacing: MahamSpacing.xSmall) {
            PunchSymbol(side: side)
            Text(text)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
        }
    }
}

private struct AttendanceTimeLogRow: View {
    let entry: AttendanceTimeLog.Entry

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            HStack(spacing: MahamSpacing.xSmall) {
                PunchSymbol(side: .checkIn)
                Text(entry.checkIn)
                    .font(MahamFont.caption.weight(.medium))
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
            }
            Spacer(minLength: MahamSpacing.small)
            HStack(alignment: .top, spacing: MahamSpacing.xSmall) {
                PunchSymbol(side: .checkOut)
                checkOut
            }
        }
        .padding(MahamSpacing.medium)
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private var checkOut: some View {
        if let time = entry.checkOut {
            VStack(alignment: .trailing, spacing: 2) {
                Text(time)
                    .font(MahamFont.caption.weight(.medium))
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
                if entry.isAutoCheckedOut {
                    Text(localizer(.autoCheckOutUpper))
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
        } else {
            Text(localizer(.missing))
                .font(MahamFont.caption.weight(.bold))
                .foregroundStyle(MahamColor.error)
                .padding(.horizontal, MahamSpacing.xSmall + 2)
                .padding(.vertical, 2)
                .background(MahamColor.error.opacity(0.1), in: RoundedRectangle.mahamRounded(4))
        }
    }
}
