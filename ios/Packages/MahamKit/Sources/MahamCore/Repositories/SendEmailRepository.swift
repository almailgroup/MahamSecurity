import Foundation

/// Emails the company sends from Settings. A Company role needs `company_send_email_list`
/// to read the list and `company_send_email_add` to send. The people and roles an email
/// can go to come from `BroadcastRepository`, as for notifications.
public protocol SendEmailRepository: Sendable {
    /// `GET /send-email/list`: one page, newest first.
    func sentEmails(_ query: SentEmailQuery, page: Int, limit: Int) async throws -> SentEmailPage

    /// `POST /send-email/send`.
    func sendEmail(_ draft: SendEmailDraft) async throws
}

public struct LiveSendEmailRepository: SendEmailRepository {
    private let client: APIClient

    public init(client: APIClient) {
        self.client = client
    }

    public func sentEmails(_ query: SentEmailQuery, page: Int, limit: Int) async throws -> SentEmailPage {
        var parameters: QueryParameters = ["page": page, "limit": limit]
        if let search = query.search?.trimmingCharacters(in: .whitespacesAndNewlines), !search.isEmpty {
            parameters.set("search", search)
        }
        parameters.set("targetType", query.target?.rawValue)
        parameters.set("fromDate", query.fromDate)
        parameters.set("toDate", query.toDate)
        let response = try await client.send(APIRequest.get("/send-email/list", query: parameters), as: LossyList<SentEmail>.self)
        return SentEmailPage(emails: response.data.elements.filter { !$0.id.isEmpty }, total: response.total)
    }

    public func sendEmail(_ draft: SendEmailDraft) async throws {
        try await client.perform(APIRequest(.post, "/send-email/send", body: .json(draft.body)))
    }
}
