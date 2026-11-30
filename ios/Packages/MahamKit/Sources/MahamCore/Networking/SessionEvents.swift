import Foundation

public enum SessionEndReason: Sendable, Equatable {
    /// The refresh call answered 401, 404 or 409.
    case refreshRejected(status: Int)
    /// A request was refused with 401 and no refresh token was stored.
    case refreshTokenMissing
    /// The refresh call succeeded but its body could not be decrypted or held no tokens.
    case refreshResponseUnreadable
}

public enum SessionEvent: Sendable, Equatable {
    /// The stored tokens were deleted because the server no longer accepts the session.
    /// The app must run its forced sign-out.
    case ended(SessionEndReason)
}

/// Broadcasts session events to any number of observers.
public final class SessionEvents: @unchecked Sendable {
    private let lock = NSLock()
    private var continuations: [UUID: AsyncStream<SessionEvent>.Continuation] = [:]

    public init() {}

    /// A new stream of the events emitted from now on. The subscription starts when this is
    /// called, not when iteration starts, so nothing emitted in between is lost.
    public func stream() -> AsyncStream<SessionEvent> {
        let id = UUID()
        let (stream, continuation) = AsyncStream<SessionEvent>.makeStream(bufferingPolicy: .unbounded)
        lock.withLock { continuations[id] = continuation }
        continuation.onTermination = { [weak self] _ in
            self?.remove(id)
        }
        return stream
    }

    public func emit(_ event: SessionEvent) {
        let targets = lock.withLock { Array(continuations.values) }
        for continuation in targets {
            continuation.yield(event)
        }
    }

    private func remove(_ id: UUID) {
        lock.withLock { _ = continuations.removeValue(forKey: id) }
    }
}
