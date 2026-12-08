import MahamCore
import MahamFeatures
import SwiftUI

/// What the selfie reminder sheet is opened with.
struct SelfieReminderRequest: Identifiable {
    let id = UUID()
    let rows: [SelfieReminderRow]
}

/// "All selfie reminders": the selfies a person uploaded on request during a day. A row
/// opens the photo with when it was asked for and when it came.
struct SelfieReminderSheet: View {
    let rows: [SelfieReminderRow]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.allSelfieRemindersCount, String(rows.count))) {
            VStack(spacing: 0) {
                ForEach(rows) { (row: SelfieReminderRow) in
                    NavigationLink {
                        SelfieReminderDetail(row: row)
                    } label: {
                        SelfieReminderRowView(row: row)
                    }
                    .buttonStyle(.plain)
                    MahamRowDivider()
                }
            }
        }
    }
}

private struct SelfieReminderRowView: View {
    let row: SelfieReminderRow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let tint: Color = Color(attendanceHex: AttendanceTint.warning)
        HStack(spacing: MahamSpacing.medium) {
            Text(String(row.number))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .frame(minWidth: 36, minHeight: 36)
                .background(tint.opacity(0.15), in: RoundedRectangle.mahamRounded(MahamRadius.small))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(.reminderNumber, String(row.number)))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(verbatim: localizer(row.source) + " • " + row.sentTime + " - " + row.uploadedTime)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "photo")
                .foregroundStyle(tint)
                .accessibilityHidden(true)
        }
        .padding(.vertical, MahamSpacing.small)
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
    }
}

/// One requested selfie: its number and source, the two times, and the photo.
private struct SelfieReminderDetail: View {
    let row: SelfieReminderRow

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                AttendanceChip(text: localizer(row.source), color: Color(attendanceHex: AttendanceTint.warning))
                HStack(alignment: .top) {
                    timeColumn(title: localizer(.reminderSentStatus), value: row.sentTime)
                    Spacer(minLength: MahamSpacing.medium)
                    timeColumn(title: localizer(.uploadedStatus), value: row.uploadedTime)
                }
                if let url = app.configuration.attendancePhotoURL(row.imagePath) {
                    photo(url)
                }
            }
            .padding(MahamSpacing.normal)
        }
        .navigationTitle(localizer(.reminderNumber, String(row.number)))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func timeColumn(title: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            Text(value)
                .font(MahamFont.label)
                .monospacedDigit()
                .foregroundStyle(MahamColor.textPrimary)
        }
    }

    private func photo(_ url: URL) -> some View {
        AsyncImage(url: url) { (phase: AsyncImagePhase) in
            if let image = phase.image {
                image
                    .resizable()
                    .scaledToFit()
                    .accessibilityLabel(localizer(.attendancePhoto))
            } else if phase.error != nil {
                Image(systemName: "photo")
                    .font(.system(size: MahamIconSize.illustration))
                    .foregroundStyle(MahamColor.textSecondary)
                    .frame(maxWidth: .infinity, minHeight: 200)
                    .accessibilityLabel(localizer(.noDataFound))
            } else {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: 200)
                    .accessibilityLabel(localizer(.loading))
            }
        }
        .frame(maxWidth: .infinity)
        .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
    }
}
