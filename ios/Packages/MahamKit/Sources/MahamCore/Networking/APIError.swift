import Foundation

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// A response with a status outside 2xx. Success and failure are told apart by the status
/// alone; the body only explains the failure.
public struct HTTPFailure: Sendable, Equatable {
    public let status: Int
    /// The server's text: `error` when it is a string, otherwise `message`. Translated into
    /// the request language, so never compare it, with one exception: the payroll code
    /// `recalculation_required` arrives here.
    public let message: String?
    /// Field path to message, when `error` is an object (HTTP 422).
    public let fieldErrors: [String: String]
    /// Every other member of the body, for example `existingId` or `conflicts`.
    public let details: [String: JSONValue]

    public init(
        status: Int,
        message: String? = nil,
        fieldErrors: [String: String] = [:],
        details: [String: JSONValue] = [:]
    ) {
        self.status = status
        self.message = message
        self.fieldErrors = fieldErrors
        self.details = details
    }

    /// A `code` member of the body, when the server sends one.
    public var code: String? {
        switch details["code"] {
        case .string(let value): return value
        case .int(let value): return String(value)
        default: return nil
        }
    }
}

public enum ResponseFault: Sendable, Equatable {
    /// The `mac` did not match, or the `value` could not be decrypted.
    case undecryptable(PayloadCipherError)
    /// The body was not the JSON the caller expected. The text names the place, never the content.
    case undecodable(String)
}

/// The one error type the HTTP layer throws.
public enum APIError: Error, Sendable, Equatable {
    /// The server answered with a status outside 2xx.
    case http(HTTPFailure)
    /// No connection to the server could be made, or it was lost.
    case noConnection
    case timeout
    case cancelled
    /// The server no longer accepts the session. The tokens are gone and a
    /// `SessionEvent.ended` was emitted where that had not happened yet.
    case sessionEnded
    /// A 2xx response that could not be read.
    case invalidResponse(ResponseFault)
    /// The request could not be built; nothing was sent.
    case invalidRequest(String)
    /// Any other failure below HTTP, for example a TLS error.
    case transport(String)

    public var httpFailure: HTTPFailure? {
        if case .http(let failure) = self { return failure }
        return nil
    }

    public var statusCode: Int? { httpFailure?.status }

    /// The server's own text for this failure, if it sent one.
    public var serverMessage: String? { httpFailure?.message }
}

extension APIError {
    init(transportError error: any Error) {
        if let known = error as? APIError {
            self = known
        } else if error is CancellationError {
            self = .cancelled
        } else if let urlError = error as? URLError {
            self = APIError(urlErrorCode: urlError.code.rawValue)
        } else {
            // URLSession can also hand back a plain NSError from the URL error domain.
            let nsError = error as NSError
            if nsError.domain == NSURLErrorDomain {
                self = APIError(urlErrorCode: nsError.code)
            } else {
                self = .transport(String(describing: type(of: error)))
            }
        }
    }

    private init(urlErrorCode rawValue: Int) {
        switch URLError.Code(rawValue: rawValue) {
        case .timedOut:
            self = .timeout
        case .cancelled:
            self = .cancelled
        case .notConnectedToInternet, .cannotConnectToHost, .cannotFindHost, .dnsLookupFailed,
             .networkConnectionLost, .internationalRoamingOff, .dataNotAllowed, .callIsActive:
            self = .noConnection
        default:
            self = .transport("URLError \(rawValue)")
        }
    }
}
