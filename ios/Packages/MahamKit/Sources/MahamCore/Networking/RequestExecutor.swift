import Foundation

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Sends one request with a given bearer token and returns whatever the server answered.
/// It knows nothing about sessions; the 401 flow is built on top of it.
struct RequestExecutor: Sendable {
    let builder: RequestBuilder
    let transport: any HTTPTransport
    let retryPolicy: RetryPolicy

    func execute(_ request: APIRequest, bearer: String?) async throws -> HTTPResponse {
        let urlRequest = try builder.urlRequest(for: request, bearer: bearer)
        var retriesLeft = retryPolicy.retriedMethods.contains(request.method) ? retryPolicy.maxConnectionRetries : 0
        while true {
            do {
                try Task.checkCancellation()
                return try await transport.perform(urlRequest)
            } catch {
                let failure = APIError(transportError: error)
                guard failure == .noConnection, retriesLeft > 0 else { throw failure }
                retriesLeft -= 1
                try await pause()
            }
        }
    }

    private func pause() async throws {
        let seconds = TimeInterval.random(in: retryPolicy.delay)
        guard seconds > 0 else { return }
        do {
            try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
        } catch {
            throw APIError.cancelled
        }
    }
}
