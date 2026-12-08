import MahamCore
import MahamFeatures
import SwiftUI

/// One schedule in full, as it was opened from the "Shift" list or from Home's "Today
/// Schedule": the shift, the site, the instructions attached to it, and last the person,
/// whose details the guard knows already.
struct ShiftDetailsScreen: View {
    let shift: AssignedShift

    @Environment(SessionStore.self) private var session
    @Environment(Localizer.self) private var localizer

    var body: some View {
        let details: ShiftDetails = ShiftDetails(shift: shift, clock: session.companyClock())
        return MahamScreen {
            ShiftSectionCard(title: localizer(.shiftDetails), systemImage: "building.2") {
                InfoRow(localizer(.shift), value: details.hours, systemImage: "clock")
                InfoRow(localizer(.shiftName), value: details.shiftName, systemImage: "tag")
                InfoRow(localizer(.fromDate), value: details.fromDate, systemImage: "calendar")
                InfoRow(localizer(.toDate), value: details.toDate, systemImage: "calendar")
                InfoRow(
                    localizer(.address),
                    value: details.address,
                    systemImage: "mappin.and.ellipse",
                    link: .map(details.addressMapURL)
                )
            }
            ShiftSectionCard(title: localizer(.siteDetails), systemImage: "building.2") {
                InfoRow(localizer(.name), value: details.siteName, systemImage: "tag")
                InfoRow(localizer(.email), value: details.siteEmail, systemImage: "envelope")
                InfoRow(
                    localizer(.mobile),
                    value: DirectionalText.leftToRight(details.siteMobile),
                    systemImage: "phone",
                    link: .call(details.siteMobile)
                )
            }
            if !details.instructions.isEmpty {
                ShiftInstructionsCard(instructions: details.instructions)
            }
            ShiftSectionCard(title: localizer(.employeeDetails), systemImage: "person.badge.shield.checkmark") {
                InfoRow(localizer(.name), value: details.personName, systemImage: "person")
                InfoRow(localizer(.email), value: details.personEmail, systemImage: "envelope")
                InfoRow(
                    localizer(.mobile),
                    value: DirectionalText.leftToRight(details.personMobile),
                    systemImage: "phone",
                    link: .call(details.personMobile)
                )
            }
        }
        .navigationTitle(localizer(.shiftDetails))
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// A card with a heading and rows of facts.
private struct ShiftSectionCard<Content: View>: View {
    let title: String
    let systemImage: String
    let content: Content

    init(title: String, systemImage: String, @ViewBuilder content: () -> Content) {
        self.title = title
        self.systemImage = systemImage
        self.content = content()
    }

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                CardHeading(title, systemImage: systemImage)
                content
            }
        }
    }
}

/// The instructions of the schedule, each with its title and its text.
private struct ShiftInstructionsCard: View {
    let instructions: [ShiftDetails.Instruction]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                CardHeading(localizer(.instruction), systemImage: "doc.text")
                ForEach(instructions) { (instruction: ShiftDetails.Instruction) in
                    instructionView(instruction)
                }
            }
        }
    }

    private func instructionView(_ instruction: ShiftDetails.Instruction) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            InfoRow(localizer(.title), value: instruction.title)
            Text(localizer(.description) + ":")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            RichTextView(document: instruction.text)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
    }
}
