import Foundation

/// An email's subject and HTML text in one language.
public struct SentEmailContent: Sendable, Hashable, Decodable {
    public var subject: String?
    public var description: String?

    public init(subject: String? = nil, description: String? = nil) {
        self.subject = subject
        self.description = description
    }

    private enum CodingKeys: String, CodingKey {
        case subject, description
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        subject = container.lenientString(.subject)
        description = container.lenientString(.description)
    }
}

/// A file sent with an email. Older records name the fields differently, so each is read
/// under every name the Flutter model accepts.
public struct SentEmailAttachment: Sendable, Hashable, Decodable {
    /// The stored file's key or address.
    public var path: String?
    public var fileName: String?
    public var mimeType: String?
    public var size: Int?

    public init(path: String? = nil, fileName: String? = nil, mimeType: String? = nil, size: Int? = nil) {
        self.path = path
        self.fileName = fileName
        self.mimeType = mimeType
        self.size = size
    }

    private enum CodingKeys: String, CodingKey {
        case path, fileUrl, url, fileName, name, mimeType, fileType, type, size, fileSize
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        path = container.lenientString(.path) ?? container.lenientString(.fileUrl) ?? container.lenientString(.url)
        fileName = container.lenientString(.fileName) ?? container.lenientString(.name)
        mimeType = container.lenientString(.mimeType) ?? container.lenientString(.fileType) ?? container.lenientString(.type)
        size = container.lenientInt(.size) ?? container.lenientInt(.fileSize)
    }
}

/// An email sent from Settings (`GET /send-email/list`).
public struct SentEmail: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var targetType: String?
    /// The English subject, kept beside the languages for older records.
    public var subject: String?
    public var description: String?
    public var selectedTargets: [BroadcastTargetName]
    public var recipients: [BroadcastRecipient]
    public var recipientCount: Int
    /// By language code.
    public var contents: [String: SentEmailContent]
    public var attachments: [SentEmailAttachment]
    public var createdAt: Date?

    public init(
        id: String,
        targetType: String? = nil,
        subject: String? = nil,
        description: String? = nil,
        selectedTargets: [BroadcastTargetName] = [],
        recipients: [BroadcastRecipient] = [],
        recipientCount: Int = 0,
        contents: [String: SentEmailContent] = [:],
        attachments: [SentEmailAttachment] = [],
        createdAt: Date? = nil
    ) {
        self.id = id
        self.targetType = targetType
        self.subject = subject
        self.description = description
        self.selectedTargets = selectedTargets
        self.recipients = recipients
        self.recipientCount = recipientCount
        self.contents = contents
        self.attachments = attachments
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case targetType, subject, description, selectedTargets, recipients, recipientCount, contents, attachments, createdAt
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id) ?? ""
        targetType = container.lenientString(.targetType)
        subject = container.lenientString(.subject)
        description = container.lenientString(.description)
        selectedTargets = container.lenientList(of: BroadcastTargetName.self, .selectedTargets)
        recipients = container.lenientList(of: BroadcastRecipient.self, .recipients)
        recipientCount = container.lenientInt(.recipientCount) ?? 0
        contents = container.lenient([String: SentEmailContent].self, .contents) ?? [:]
        attachments = container.lenientList(of: SentEmailAttachment.self, .attachments)
        createdAt = container.lenientDate(.createdAt)
    }

    /// The audience. The server keeps older records as `site`, which it reads as site
    /// supervisors, and the Flutter list also shows `employee` as employees.
    public var target: BroadcastTarget? {
        targetType == "employee" ? .employee : BroadcastTarget(serverValue: targetType)
    }

    /// The subject in a language, else the English one the record keeps (Flutter
    /// `resolvedSubject`).
    public func subject(languageCode: String) -> String {
        contents[languageCode]?.subject ?? subject ?? ""
    }

    /// The HTML text in a language, else the English one.
    public func description(languageCode: String) -> String {
        contents[languageCode]?.description ?? description ?? ""
    }
}

/// One page of sent emails, newest first.
public struct SentEmailPage: Sendable, Hashable {
    public var emails: [SentEmail]
    public var total: Int?

    public init(emails: [SentEmail] = [], total: Int? = nil) {
        self.emails = emails
        self.total = total
    }
}

/// What the sent email list is narrowed to.
public struct SentEmailQuery: Sendable, Hashable {
    public var search: String?
    public var target: BroadcastTarget?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(search: String? = nil, target: BroadcastTarget? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.search = search
        self.target = target
        self.fromDate = fromDate
        self.toDate = toDate
    }
}

/// A stored file to send with an email.
public struct SendEmailAttachmentDraft: Sendable, Hashable {
    public var path: String
    public var fileName: String
    public var mimeType: String?
    public var size: Int?

    public init(path: String, fileName: String, mimeType: String? = nil, size: Int? = nil) {
        self.path = path
        self.fileName = fileName
        self.mimeType = mimeType
        self.size = size
    }
}

/// What "Send Email" posts to `/send-email/send`.
public struct SendEmailDraft: Sendable, Hashable {
    public var target: BroadcastTarget
    /// The chosen roles' codes, for the company's staff.
    public var roleCodes: [String]
    /// The chosen sites or supervisors.
    public var siteIDs: [String]
    /// The chosen employees.
    public var employeeIDs: [String]
    /// By language code: the trimmed subject and the HTML text.
    public var contents: [String: SentEmailContent]
    public var attachments: [SendEmailAttachmentDraft]

    public init(
        target: BroadcastTarget,
        roleCodes: [String] = [],
        siteIDs: [String] = [],
        employeeIDs: [String] = [],
        contents: [String: SentEmailContent],
        attachments: [SendEmailAttachmentDraft] = []
    ) {
        self.target = target
        self.roleCodes = roleCodes
        self.siteIDs = siteIDs
        self.employeeIDs = employeeIDs
        self.contents = contents
        self.attachments = attachments
    }

    /// The request body. Only the list that belongs to the target is sent, as the Flutter
    /// request leaves the others out; an attachment leaves out what it does not know.
    public var body: JSONValue {
        var object: [String: JSONValue] = ["targetType": .string(target.rawValue)]
        switch target {
        case .company:
            object["roleIds"] = .array(roleCodes.map(JSONValue.string))
        case .siteManagement, .siteSupervisor:
            object["siteIds"] = .array(siteIDs.map(JSONValue.string))
        case .employee:
            object["guardIds"] = .array(employeeIDs.map(JSONValue.string))
        }
        var languages: [String: JSONValue] = [:]
        for (code, content) in contents {
            languages[code] = .object([
                "subject": content.subject.map(JSONValue.string) ?? .null,
                "description": content.description.map(JSONValue.string) ?? .null,
            ])
        }
        object["contents"] = .object(languages)
        object["attachments"] = .array(attachments.map { attachment in
            var file: [String: JSONValue] = [
                "path": .string(attachment.path),
                "fileName": .string(attachment.fileName),
            ]
            if let mimeType = attachment.mimeType {
                file["mimeType"] = .string(mimeType)
            }
            if let size = attachment.size {
                file["size"] = .int(size)
            }
            return .object(file)
        })
        return .object(object)
    }
}
