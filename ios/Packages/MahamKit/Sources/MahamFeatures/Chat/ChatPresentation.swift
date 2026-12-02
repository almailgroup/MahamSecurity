import Foundation
import MahamCore

/// The chat's texts and rules for showing things (Flutter `chat_format.dart` and the media
/// helpers of `chat_models.dart`).
public enum ChatFormat {
    /// The order of the account types in the contact lists.
    public static let contactGroupOrder: [AccountType] = [
        .guard, .siteSupervisor, .siteManagement, .company, .companyRole, .admin, .subAdmin,
    ]

    /// The account type's name under a person; nil for a type the app does not know.
    public static func roleLabel(_ userType: Int?) -> LKey? {
        switch AccountType(serverValue: userType) {
        case .guard: return .employee
        case .siteSupervisor: return .siteSupervisor
        case .siteManagement: return .sitesManagement
        case .company: return .chatCompany
        case .companyRole: return .companyRole
        case .admin: return .admin
        case .subAdmin: return .subAdmin
        case .unknown: return nil
        }
    }

    /// The heading of one account type's contacts.
    public static func groupTitle(_ type: AccountType) -> LKey {
        switch type {
        case .guard: return .chatGuards
        case .siteSupervisor: return .chatSiteSupervisors
        case .siteManagement: return .sitesManagement
        case .company: return .chatCompany
        case .companyRole: return .chatCompanyRoles
        case .admin: return .admin
        case .subAdmin: return .subAdmin
        case .unknown: return .chatUnknown
        }
    }

    /// Why a one-to-one conversation was closed, told from the viewer's side.
    public static func stoppedMessage(stopReason: String?, viewer: AccountType) -> LKey {
        switch stopReason ?? defaultStopReason {
        case "SITE_SUPERVISOR_UNASSIGNED":
            return viewer == .siteSupervisor ? .chatStopSupervisorSelf : .chatStopSupervisor
        case "USER_DEACTIVATED":
            return .chatStopDeactivated
        case "USER_DELETED":
            return .chatStopDeleted
        default:
            return viewer == .guard ? .chatStopGuardSelf : .chatStopGuard
        }
    }

    /// The server's reason when it gives none: the guard moved to another site.
    public static let defaultStopReason = "GUARD_SITE_CHANGED"

    /// "Ali added Sara, You": a group's system message, with the viewer called `you`.
    /// Without an event the server's own text is shown.
    public static func systemEventText(_ event: ChatSystemEvent?, fallback: String, myID: String, you: String) -> DisplayText {
        guard let event, !event.kind.isEmpty else { return .verbatim(fallback) }
        let actorName = event.actorName.trimmingCharacters(in: .whitespacesAndNewlines)
        let actor = event.actorID == myID || actorName.isEmpty ? you : actorName
        var targets: [String] = []
        for (index, rawName) in event.targetNames.enumerated() {
            let id = index < event.targetIDs.count ? event.targetIDs[index] : nil
            if let id, id == myID {
                targets.append(you)
                continue
            }
            let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines)
            targets.append(name.isEmpty ? you : name)
        }
        switch event.kind {
        case "member_added": return .key(.chatSystemMemberAdded, [actor, targets.joined(separator: ", ")])
        case "member_removed": return .key(.chatSystemMemberRemoved, [actor, targets.first ?? ""])
        default: return .key(.chatSystemMemberLeft, [actor])
        }
    }

    /// The second line of an inbox row.
    public static func threadPreview(_ thread: ChatThread, viewer: AccountType, myID: String, you: String) -> DisplayText {
        if thread.isStopped && !thread.isGroup {
            return .key(stoppedMessage(stopReason: thread.stopReason, viewer: viewer))
        }
        let last = thread.lastMessage
        let text = last?.text.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if let last, last.isSystem {
            return systemEventText(last.systemEvent, fallback: text, myID: myID, you: you)
        }
        let location = ChatLocationText.parse(text)
        if last?.type == .location || location != nil {
            if let location, !location.address.isEmpty { return .verbatim(location.address) }
            if !text.isEmpty && location == nil { return .verbatim(text) }
            return .key(.location)
        }
        if !text.isEmpty { return .verbatim(text) }
        switch last?.type {
        case .pdf: return .key(.chatPdf)
        case .document: return .key(.chatDocument)
        case .video: return .key(.chatVideo)
        case .audio: return .key(.chatAudio)
        case .image: return .key(.chatPhoto)
        case .multiple: return .key(.chatMedia)
        default: break
        }
        if let last, !last.media.isEmpty { return .key(.chatMedia) }
        if thread.isGroup { return .verbatim(thread.group?.description?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "") }
        return .verbatim(thread.peer?.email ?? "")
    }

    /// The time of an inbox row: the clock time today, "Yesterday", `Dec 1` this year,
    /// `Dec 1, 2025` before. Nil without a time.
    public static func timeLabel(_ date: Date?, clock: CompanyClock) -> DisplayText? {
        guard let date else { return nil }
        switch dayDistance(date, clock: clock) {
        case 0: return .verbatim(clock.text(date, pattern: "h:mm a"))
        case 1: return .key(.yesterday)
        default:
            let calendar = clock.calendar
            let isThisYear = calendar.component(.year, from: date) == calendar.component(.year, from: clock.now())
            return .verbatim(clock.text(date, pattern: isThisYear ? "MMM d" : "MMM d, yyyy"))
        }
    }

    /// The chip above a day's first message: "Today", "Yesterday" or `Dec 1, 2026`.
    public static func dateChip(_ date: Date?, clock: CompanyClock) -> DisplayText? {
        guard let date else { return nil }
        switch dayDistance(date, clock: clock) {
        case 0: return .key(.today)
        case 1: return .key(.yesterday)
        default: return .verbatim(clock.text(date, pattern: "MMM d, yyyy"))
        }
    }

    /// The time under a message.
    public static func messageClock(_ date: Date?, clock: CompanyClock) -> String {
        guard let date else { return "" }
        return clock.text(date, pattern: "h:mm a")
    }

    /// Days between the date's calendar day and today's; 0 for today, 1 for yesterday.
    private static func dayDistance(_ date: Date, clock: CompanyClock) -> Int? {
        let calendar = clock.calendar
        let day = calendar.startOfDay(for: date)
        let today = calendar.startOfDay(for: clock.now())
        return calendar.dateComponents([.day], from: day, to: today).day
    }

    /// What the quote of a replied-to message says.
    public static func replyLabel(_ reply: ChatReplyPreview?) -> DisplayText? {
        guard let reply else { return nil }
        if reply.type == .location {
            let location = ChatLocationText.parse(reply.text)
            if let location, !location.address.isEmpty { return .verbatim(location.address) }
            let place = reply.text.trimmingCharacters(in: .whitespacesAndNewlines)
            if !place.isEmpty && location == nil { return .verbatim(place) }
            return .key(.location)
        }
        let text = reply.text.trimmingCharacters(in: .whitespacesAndNewlines)
        if !text.isEmpty { return .verbatim(text) }
        guard let media = reply.media.first else { return nil }
        let name = media.name.isEmpty ? media.media : media.name
        switch ChatMediaKind.of(name: name, type: reply.type) {
        case .image: return .key(.chatPhoto)
        case .video: return .key(.chatVideo)
        case .audio: return .key(.chatAudio)
        case .pdf: return media.name.isEmpty ? .key(.chatPdf) : .verbatim(media.name)
        case .document: return media.name.isEmpty ? .key(.chatDocument) : .verbatim(media.name)
        case .other: return .key(.chatMedia)
        }
    }
}

/// How a chat file is shown and opened.
public enum ChatMediaKind: Sendable, Hashable {
    case image
    case video
    case audio
    case pdf
    case document
    case other

    /// The Flutter tile's order of tests: PDF, Word document, picture, video, audio.
    public static func of(name: String, type: ChatMessageType?) -> ChatMediaKind {
        if isPDF(name, type) { return .pdf }
        if isDocument(name, type) { return .document }
        if isImage(name, type) { return .image }
        if isVideo(name, type) { return .video }
        if isAudio(name, type) { return .audio }
        return .other
    }

    /// A file of a message, which may carry its kind in the name or the stored path.
    public static func of(_ item: ChatMediaItem, type: ChatMessageType) -> ChatMediaKind {
        let name = item.name.isEmpty ? item.media : item.name
        if isPDF(name, type) || isPDF(item.media, nil) { return .pdf }
        if isDocument(name, type) || isDocument(item.media, nil) { return .document }
        if isImage(name, type) { return .image }
        if isVideo(name, type) { return .video }
        if isAudio(name, type) { return .audio }
        return .other
    }

    static func isVideo(_ name: String, _ type: ChatMessageType?) -> Bool {
        type == .video || has(name, extensions: ["mp4", "webm", "mov", "mkv"])
    }

    static func isAudio(_ name: String, _ type: ChatMessageType?) -> Bool {
        type == .audio || has(name, extensions: ["mp3", "wav", "ogg", "m4a", "aac"])
    }

    static func isPDF(_ name: String, _ type: ChatMessageType?) -> Bool {
        type == .pdf || has(name, extensions: ["pdf"])
    }

    static func isDocument(_ name: String, _ type: ChatMessageType?) -> Bool {
        type == .document || has(name, extensions: ["doc", "docx"])
    }

    static func isImage(_ name: String, _ type: ChatMessageType?) -> Bool {
        if type == .pdf || type == .document || type == .location { return false }
        if type == .image { return true }
        if isVideo(name, type) || isAudio(name, type) || isPDF(name, nil) || isDocument(name, nil) { return false }
        return has(name, extensions: ["jpg", "jpeg", "png", "gif", "webp", "bmp"])
    }

    /// The extension before any query, case-insensitive.
    static func has(_ name: String, extensions: Set<String>) -> Bool {
        let path = name.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? name
        guard let dot = path.lastIndex(of: ".") else { return false }
        let ext = path[path.index(after: dot)...].lowercased()
        return extensions.contains(ext)
    }

    /// The file's name as a tile shows it: the last part of the path, without a query.
    public static func fileName(_ value: String) -> String {
        let clean = (value.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? value)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let name = clean.split(separator: "/", omittingEmptySubsequences: false).last.map(String.init) ?? clean
        return name == "null" ? "" : name
    }
}

/// A position sent as a message: a Google Maps link, followed by the address.
public struct ChatLocationText: Sendable, Hashable {
    public let latitude: Double
    public let longitude: Double
    public let address: String

    public init(latitude: Double, longitude: Double, address: String) {
        self.latitude = latitude
        self.longitude = longitude
        self.address = address
    }

    /// The link and the address in a message's text (Flutter `parseChatLocation`).
    public static func parse(_ text: String) -> ChatLocationText? {
        let prefix = "https://maps.google.com/?q="
        guard let start = text.range(of: prefix) else { return nil }
        let rest = text[start.upperBound...]
        let allowed = Set("-0123456789.,")
        let coordinates = String(rest.prefix { allowed.contains($0) })
        let parts = coordinates.split(separator: ",", maxSplits: 1, omittingEmptySubsequences: false)
        guard parts.count == 2,
              let latitudeText = Self.number(String(parts[0])), latitudeText == String(parts[0]),
              let latitude = Double(latitudeText),
              let longitudeText = Self.number(String(parts[1])), let longitude = Double(longitudeText)
        else { return nil }
        let link = prefix + latitudeText + "," + longitudeText
        let address = text.replacingOccurrences(of: link, with: "", options: [], range: text.range(of: link))
        return ChatLocationText(latitude: latitude, longitude: longitude, address: address.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    /// The longest leading `-?\d+(\.\d+)?` of the text.
    private static func number(_ text: String) -> String? {
        var result = ""
        var index = text.startIndex
        if index < text.endIndex, text[index] == "-" {
            result.append("-")
            index = text.index(after: index)
        }
        let digits = text[index...].prefix { $0.isASCII && $0.isNumber }
        guard !digits.isEmpty else { return nil }
        result += digits
        index = text.index(index, offsetBy: digits.count)
        if index < text.endIndex, text[index] == "." {
            let fraction = text[text.index(after: index)...].prefix { $0.isASCII && $0.isNumber }
            if !fraction.isEmpty {
                result += "." + fraction
            }
        }
        return result
    }

    /// Where a shared position opens: the point in Apple Maps, named by its address. The
    /// Flutter app opens Google Maps' search for the same point.
    public static func mapsURL(latitude: Double, longitude: Double, name: String) -> URL? {
        var components = URLComponents()
        components.scheme = "https"
        components.host = "maps.apple.com"
        components.path = "/"
        var items = [URLQueryItem(name: "ll", value: "\(latitude),\(longitude)")]
        let label = name.trimmingCharacters(in: .whitespacesAndNewlines)
        if !label.isEmpty { items.append(URLQueryItem(name: "q", value: label)) }
        components.queryItems = items
        return components.url
    }
}
