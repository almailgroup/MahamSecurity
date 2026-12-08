import Foundation
import Observation
import MahamCore

public extension VisitPurpose {
    var title: LKey {
        switch self {
        case .visitor: return .visitPurposeVisitor
        case .meeting: return .visitPurposeMeeting
        case .delivery: return .visitPurposeDelivery
        case .interview: return .visitPurposeInterview
        case .maintenance: return .visitPurposeMaintenance
        case .other: return .other
        }
    }

    /// The choices of the form, in the Flutter order.
    static let formOrder: [VisitPurpose] = [.visitor, .meeting, .delivery, .interview, .maintenance, .other]
}

/// Lets the visitor list know that a visitor was added, changed or scanned above it.
@MainActor
@Observable
public final class VisitorChangeLog {
    public private(set) var revision = 0

    public init() {}

    public func recordChange() {
        revision += 1
    }
}

/// The one-tap "Check-out" of a visitor still inside, shared by the list and the details.
/// No question first: the time can still be changed on the form.
///
/// The server refuses an update without a civil ID or a passport number with its
/// pictures, so the stored visitor is read first, from the details the form loads, and its
/// identity goes with the check-out. A visitor whose identity cannot go as stored is not
/// sent: its form opens with the check-out filled in, and shows what is missing.
enum VisitorCheckOut {
    /// Saves the check-out at `now` and answers the visitor as it now is, or nil when
    /// nothing was saved: a failure is then shown, or the form was opened.
    @MainActor
    static func save(
        _ visitor: Visitor,
        fromDetails: Bool,
        now: Date,
        clock: CompanyClock,
        visitors: any VisitorRepository,
        navigation: NavigationState,
        messages: MessageCenter,
        changes: VisitorChangeLog
    ) async -> Visitor? {
        let stored: Visitor
        do {
            guard let found = try await visitors.scanHistory(visitorID: visitor.id).visitor else {
                messages.show(.key(.noDataFound), kind: .error)
                return nil
            }
            stored = found
        } catch {
            // A visitor that is gone is refused with the server's words ("Visitor not
            // found."), as the update itself was.
            TaskErrors.report(error, to: messages)
            return nil
        }
        guard let identity = VisitorCheckOutRequest.Identity(storedIn: stored) else {
            navigation.push(.visitorForm(.edit(visitor, fromDetails: fromDetails, checkOut: now)))
            messages.show(.key(.visitorCheckOutNeedsIdentity), kind: .info)
            return nil
        }
        // The company's local time, as the form sends it. The seconds are kept so that a
        // visitor checked in this very minute is not checked out before the check-in.
        let time = clock.text(now, pattern: "yyyy-MM-dd'T'HH:mm:ss.SSS")
        do {
            try await visitors.checkOutVisitor(VisitorCheckOutRequest(visitorID: visitor.id, checkOut: time, identity: identity))
        } catch {
            TaskErrors.report(error, to: messages)
            return nil
        }
        var updated = visitor
        updated.checkOut = now
        changes.recordChange()
        messages.showSuccess(.key(.visitorUpdatedSuccessfully))
        return updated
    }
}

/// How the visitor screens write dates and reach stored files.
enum VisitorText {
    /// `2026-12-02 09:30 AM` in the company's time, as the cards show a check-in.
    static func moment(_ date: Date?, clock: CompanyClock) -> String? {
        date.map { clock.text($0, pattern: "yyyy-MM-dd hh:mm a") }
    }

    /// The text of a value that may be missing or blank.
    static func filled(_ text: String?) -> String? {
        guard let text = text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
        return text
    }

    /// A stored document's address. The Flutter screens put a path without a folder into
    /// `document/`, where the forms store them.
    static func documentURL(_ path: String, configuration: AppConfiguration?) -> URL? {
        var clean = path.trimmingCharacters(in: .whitespacesAndNewlines)
        if clean.hasPrefix("/") { clean.removeFirst() }
        guard !clean.isEmpty else { return nil }
        if clean.lowercased().hasPrefix("http") { return URL(string: clean) }
        let stored = clean.hasPrefix("document") ? clean : "document/" + clean
        return configuration?.mediaURL(forPath: stored)
    }

    /// A profile picture's address, which lives at the path itself.
    static func pictureURL(_ path: String?, configuration: AppConfiguration?) -> URL? {
        guard var clean = filled(path) else { return nil }
        if clean.hasPrefix("/") { clean.removeFirst() }
        if clean.lowercased().hasPrefix("http") { return URL(string: clean) }
        return configuration?.mediaURL(forPath: clean)
    }

    /// A stored picture as a file the viewer opens.
    static func attachment(id: String, path: String, name: String, configuration: AppConfiguration?) -> TaskAttachment {
        let url = documentURL(path, configuration: configuration)
        return TaskAttachment(id: id, name: name, url: url, kind: TaskAttachment.kind(of: path), previewURL: url)
    }
}

/// What a visitor's card on the list shows (Flutter `VisitorItemView`).
public struct VisitorCard: Sendable, Hashable, Identifiable {
    /// The way the visitor can be reached: the mobile number, or else the email address.
    public struct Contact: Sendable, Hashable {
        public let label: LKey
        public let value: String
        public let isMobile: Bool
    }

    public let id: String
    public let name: String
    public let isCheckedIn: Bool
    public let contact: Contact?
    public let checkIn: String
    public let checkOut: String?
    public let vehicleNo: String?
    public let purpose: LKey?
    public let reason: String?
    public let showsEdit: Bool
    public let showsDelete: Bool
    /// "Check-out" for a guard while the visitor is still inside.
    public let showsCheckOut: Bool

    init(visitor: Visitor, clock: CompanyClock, showsEdit: Bool, showsDelete: Bool) {
        id = visitor.id
        name = visitor.name ?? ""
        isCheckedIn = visitor.isCheckedIn
        if let mobile = VisitorText.filled(visitor.mobile) {
            contact = Contact(label: .mobile, value: mobile, isMobile: true)
        } else if let email = VisitorText.filled(visitor.email) {
            contact = Contact(label: .emailLabel, value: email, isMobile: false)
        } else {
            contact = nil
        }
        checkIn = VisitorText.moment(visitor.checkIn, clock: clock) ?? ""
        checkOut = visitor.isCheckedIn ? nil : VisitorText.moment(visitor.checkOut, clock: clock)
        vehicleNo = VisitorText.filled(visitor.vehicleNo)
        purpose = visitor.visitPurpose?.title
        reason = VisitorText.filled(visitor.reason)
        self.showsEdit = showsEdit
        self.showsDelete = showsDelete
        showsCheckOut = showsEdit && visitor.isCheckedIn
    }

    /// "CHECK-IN" while the visitor is inside, "CHECK-OUT" after.
    public var statusTitle: LKey { isCheckedIn ? .checkin : .checkout }

    public var hasActions: Bool { showsEdit || showsDelete }
}

/// A person or a site on the visitor's details ("Duty information").
public struct VisitorDutyPerson: Sendable, Hashable {
    public let title: LKey
    public let name: String
    public let email: String?
    public let mobile: String?
    public let imageURL: URL?
    /// The symbol shown without a picture.
    public let isSite: Bool
}

/// One labelled line of the visitor's details.
public struct VisitorDetailLine: Sendable, Hashable, Identifiable {
    public enum Kind: String, Sendable, Hashable {
        case passID, checkIn, checkOut, purpose, reason, email, vehicleNo, civilID, passport, notes
    }

    public let kind: Kind
    public let label: LKey
    /// Either text that is final, or a key to translate.
    public let value: DisplayText

    public var id: Kind { kind }
}

/// One group of stored pictures on the visitor's details.
public struct VisitorDocumentGroup: Sendable, Hashable, Identifiable {
    public enum Kind: String, Sendable, Hashable {
        case civilID, passport, uploaded
    }

    public let kind: Kind
    /// The heading: the field and the word "Document Image", or "Uploaded Document".
    public let titleKeys: [LKey]
    public let files: [TaskAttachment]

    public var id: Kind { kind }
}

/// One vehicle on the visitor's details.
public struct VisitorVehicleRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let vehicleNo: String
    public let image: TaskAttachment?
}

/// One scan of the visitor's pass.
public struct VisitorScanRow: Sendable, Hashable, Identifiable {
    public let id: String
    public let number: Int
    /// Nil when the scan named no place: the screen says "Unknown location".
    public let location: String?
    /// `02 Dec 2026  09:30 AM`, or a dash.
    public let time: String
    public let scannedBy: String?
}

/// Everything the visitor's details show (Flutter `VisitorDetailView`).
public struct VisitorDetails: Sendable, Hashable {
    public let name: String
    public let mobile: String?
    public let email: String?
    public let isCheckedIn: Bool
    public let lines: [VisitorDetailLine]
    public let duty: [VisitorDutyPerson]
    public let documents: [VisitorDocumentGroup]
    public let vehicles: [VisitorVehicleRow]
    /// What the pass's QR code holds: the web page of the pass.
    public let passCode: String

    init(visitor: Visitor, clock: CompanyClock, configuration: AppConfiguration?) {
        name = visitor.name ?? ""
        mobile = VisitorText.filled(visitor.mobile)
        email = VisitorText.filled(visitor.email)
        isCheckedIn = visitor.isCheckedIn
        lines = Self.lines(of: visitor, clock: clock)
        duty = Self.duty(of: visitor, configuration: configuration)
        documents = Self.documents(of: visitor, configuration: configuration)
        vehicles = visitor.vehicles.enumerated().map { index, vehicle in
            VisitorVehicleRow(
                id: "vehicle-\(index)",
                vehicleNo: VisitorText.filled(vehicle.vehicleNo) ?? "-",
                image: vehicle.imagePath.map { path in
                    VisitorText.attachment(
                        id: "vehicle-\(index)",
                        path: path,
                        name: vehicle.vehicleNo ?? "",
                        configuration: configuration
                    )
                }
            )
        }
        passCode = VisitorPass.address(passID: visitor.passID, visitorID: visitor.id, configuration: configuration)
    }

    public var statusTitle: LKey { isCheckedIn ? .checkin : .checkout }

    private static func lines(of visitor: Visitor, clock: CompanyClock) -> [VisitorDetailLine] {
        var lines: [VisitorDetailLine] = []
        func add(_ kind: VisitorDetailLine.Kind, _ label: LKey, _ value: String?) {
            guard let value = VisitorText.filled(value) else { return }
            lines.append(VisitorDetailLine(kind: kind, label: label, value: .verbatim(value)))
        }
        add(.passID, .passIdLabel, visitor.passID)
        lines.append(VisitorDetailLine(
            kind: .checkIn,
            label: .checkin,
            value: .verbatim(VisitorText.moment(visitor.checkIn, clock: clock) ?? "-")
        ))
        add(.checkOut, .checkout, VisitorText.moment(visitor.checkOut, clock: clock))
        lines.append(VisitorDetailLine(
            kind: .purpose,
            label: .purpose,
            value: visitor.visitPurpose.map { DisplayText.key($0.title) } ?? .verbatim("-")
        ))
        add(.reason, .reason, visitor.reason)
        add(.email, .email, visitor.email)
        add(.vehicleNo, .vehicleNo, visitor.vehicleNo)
        add(.civilID, .civilId, visitor.civilID)
        add(.passport, .passport, visitor.passportNumber)
        add(.notes, .notes, visitor.notes)
        return lines
    }

    private static func duty(of visitor: Visitor, configuration: AppConfiguration?) -> [VisitorDutyPerson] {
        var people: [VisitorDutyPerson] = []
        if let site = visitor.site {
            people.append(person(site, title: .site, isSite: true, configuration: configuration))
        }
        if let guardPerson = visitor.registeredBy {
            people.append(person(guardPerson, title: .employee, isSite: false, configuration: configuration))
        }
        return people
    }

    private static func person(
        _ contact: VisitorContact,
        title: LKey,
        isSite: Bool,
        configuration: AppConfiguration?
    ) -> VisitorDutyPerson {
        VisitorDutyPerson(
            title: title,
            name: VisitorText.filled(contact.name) ?? "-",
            email: VisitorText.filled(contact.email),
            mobile: VisitorText.filled(contact.mobile),
            imageURL: VisitorText.pictureURL(contact.profileImage, configuration: configuration),
            isSite: isSite
        )
    }

    /// The civil ID pictures, or else (without passport pictures) the single document of
    /// older records; then the passport pictures.
    private static func documents(of visitor: Visitor, configuration: AppConfiguration?) -> [VisitorDocumentGroup] {
        func files(_ list: [VisitorFile], prefix: String) -> [TaskAttachment] {
            list.enumerated().map { index, file in
                VisitorText.attachment(
                    id: "\(prefix)-\(index)",
                    path: file.fileURL,
                    name: file.name ?? "",
                    configuration: configuration
                )
            }
        }
        var groups: [VisitorDocumentGroup] = []
        if !visitor.civilIDImages.isEmpty {
            groups.append(VisitorDocumentGroup(
                kind: .civilID,
                titleKeys: [.civilIdLabel, .documentImageLabel],
                files: files(visitor.civilIDImages, prefix: "civil")
            ))
        } else if visitor.passportImages.isEmpty, let path = visitor.documentImagePath {
            groups.append(VisitorDocumentGroup(
                kind: .uploaded,
                titleKeys: [.uploadedDocument],
                files: [VisitorText.attachment(id: "document-0", path: path, name: "", configuration: configuration)]
            ))
        }
        if !visitor.passportImages.isEmpty {
            groups.append(VisitorDocumentGroup(
                kind: .passport,
                titleKeys: [.passportNumber, .documentImageLabel],
                files: files(visitor.passportImages, prefix: "passport")
            ))
        }
        return groups
    }
}

/// The visitor pass: the web page its QR code leads to, and reading a scanned code back.
public enum VisitorPass {
    /// `https://<the server's site>/en/visitor-pass/<pass id or record id>`. The Flutter
    /// app writes the development site's address here; the address follows the build's
    /// server instead, so a production pass leads to the production page.
    public static func address(passID: String?, visitorID: String, configuration: AppConfiguration?) -> String {
        let code = VisitorText.filled(passID) ?? visitorID
        var site = "https://maham.elaunchinfotech.in"
        if let base = configuration?.apiBaseURL, let scheme = base.scheme, let host = base.host {
            site = scheme + "://" + host
            if let port = base.port { site += ":\(port)" }
        }
        return site + "/en/visitor-pass/" + code
    }

    /// The visitor id in a scanned code (Flutter `QrScanView._extractVisitorId`): the code
    /// itself when it is a record id or a pass id; otherwise from an address (a query
    /// member, the part after `visitor-pass`, or the last part) or from a JSON object.
    public static func visitorID(in code: String) -> String? {
        let trimmed = code.trimmingCharacters(in: .whitespacesAndNewlines)
        if isIdentifier(trimmed) { return trimmed }
        if let components = URLComponents(string: trimmed), let found = visitorID(in: components) {
            return found
        }
        return visitorIDInJSON(trimmed)
    }

    private static let memberNames = ["visitorId", "visitorPass", "passCode"]

    private static func visitorID(in components: URLComponents) -> String? {
        let items = components.queryItems ?? []
        for name in memberNames {
            if let value = items.first(where: { $0.name == name })?.value, isIdentifier(value) {
                return value.trimmingCharacters(in: .whitespacesAndNewlines)
            }
        }
        let segments = components.path.split(separator: "/").map(String.init).filter { !$0.isEmpty }
        if let passIndex = segments.firstIndex(where: { $0.lowercased() == "visitor-pass" }), passIndex + 1 < segments.count {
            let pass = segments[passIndex + 1].removingPercentEncoding ?? segments[passIndex + 1]
            if isIdentifier(pass) { return pass.trimmingCharacters(in: .whitespacesAndNewlines) }
        }
        if let last = segments.last {
            let decoded = last.removingPercentEncoding ?? last
            if isIdentifier(decoded) { return decoded.trimmingCharacters(in: .whitespacesAndNewlines) }
        }
        return nil
    }

    private static func visitorIDInJSON(_ text: String) -> String? {
        guard let data = text.data(using: .utf8),
              let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        else { return nil }
        // The first member present is taken, as the Flutter `??` chain does.
        for name in memberNames {
            guard let value = object[name], !(value is NSNull) else { continue }
            guard let text = value as? String, isIdentifier(text) else { return nil }
            return text.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        return nil
    }

    /// A record id (24 hexadecimal digits) or a pass id (`VS-` and letters, digits or
    /// hyphens, in any case).
    static func isIdentifier(_ value: String) -> Bool {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        let scalars = Array(trimmed.unicodeScalars)
        if scalars.count == 24, scalars.allSatisfy(isHexDigit) { return true }
        guard scalars.count > 3, String(String.UnicodeScalarView(scalars.prefix(3))).uppercased() == "VS-" else { return false }
        return scalars.dropFirst(3).allSatisfy { isASCIIAlphanumeric($0) || $0 == "-" }
    }

    private static func isHexDigit(_ scalar: Unicode.Scalar) -> Bool {
        ("0"..."9").contains(scalar) || ("a"..."f").contains(scalar) || ("A"..."F").contains(scalar)
    }

    private static func isASCIIAlphanumeric(_ scalar: Unicode.Scalar) -> Bool {
        ("0"..."9").contains(scalar) || ("a"..."z").contains(scalar) || ("A"..."Z").contains(scalar)
    }
}
