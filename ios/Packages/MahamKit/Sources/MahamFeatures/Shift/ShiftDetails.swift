import Foundation
import MahamCore

/// One schedule in full: the shift, the person it is for, the site, and the instructions
/// attached to it. The screen shows the schedule it was opened with and fetches nothing,
/// as in the Flutter app.
public struct ShiftDetails: Sendable, Hashable {
    public struct Instruction: Sendable, Hashable, Identifiable {
        public let id: Int
        public let title: String
        public let text: RichTextDocument
    }

    /// `08:00 AM to 04:30 PM`.
    public let hours: String
    public let shiftName: String
    /// `yyyy-MM-dd` in the company's time zone.
    public let fromDate: String
    public let toDate: String
    public let address: String
    /// "View on map" under the address, when the site's position is known.
    public let addressMapURL: URL?

    public let personName: String
    public let personEmail: String
    public let personMobile: String

    public let siteName: String
    public let siteEmail: String
    public let siteMobile: String

    public let instructions: [Instruction]

    public init(shift: AssignedShift, clock: CompanyClock) {
        hours = ShiftCard.hours(of: shift.shift)
        shiftName = AttendanceDayReader.capitalized(shift.shift?.name) ?? ""
        fromDate = shift.fromDate.map(clock.dayText) ?? ""
        toDate = shift.toDate.map(clock.dayText) ?? ""
        address = shift.site?.address?.fullAddress ?? ""
        addressMapURL = ContactLinks.map(at: shift.site?.location, label: shift.site?.address?.fullAddress)
        personName = AttendanceDayReader.capitalized(shift.assignee?.name) ?? ""
        personEmail = shift.assignee?.email ?? ""
        personMobile = shift.assignee?.mobile ?? ""
        siteName = AttendanceDayReader.capitalized(shift.site?.name) ?? ""
        siteEmail = shift.site?.email ?? ""
        siteMobile = shift.site?.mobile ?? ""
        instructions = shift.instructions.enumerated().map { index, instruction in
            Instruction(
                id: index,
                title: instruction.title ?? "",
                text: RichTextDocument(html: instruction.details ?? "")
            )
        }
    }
}
