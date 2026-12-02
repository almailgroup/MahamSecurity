import Foundation
import MahamCore

/// One row of the inbox, ready to draw.
public struct ChatThreadRow: Sendable, Hashable, Identifiable {
    public let thread: ChatThread
    public let name: DisplayText
    /// The account type, or a group's member count.
    public let role: DisplayText?
    public let preview: DisplayText
    public let time: DisplayText?
    public let badge: String?
    public let isUnread: Bool
    /// A closed one-to-one conversation, whose preview says why in red.
    public let isStopped: Bool
    public let imageURL: URL?

    public var id: String { thread.commonID }
}

/// One line of a conversation: a day's chip, a group's system message, or a message.
public enum ChatConversationItem: Sendable, Hashable, Identifiable {
    case day(id: String, text: DisplayText)
    case system(id: String, text: DisplayText)
    case message(ChatBubble)

    public var id: String {
        switch self {
        case .day(let id, _), .system(let id, _): return id
        case .message(let bubble): return bubble.id
        }
    }
}

/// A message as its bubble shows it.
public struct ChatBubble: Sendable, Hashable, Identifiable {
    public let message: ChatMessage
    public let isMine: Bool
    /// The sender's name above the first of their messages in a row, in a group.
    public let senderName: String?
    public let isHighlighted: Bool
    public let replyText: DisplayText?
    /// The message the quote belongs to, for jumping to it.
    public let replyTarget: String?
    public let location: ChatLocationText?
    public let media: [ChatMediaTile]
    /// The text, unless the bubble shows a position.
    public let text: String?
    public let time: String
    public let isEdited: Bool

    public var id: String { message.id }
}

/// A file inside a bubble.
public struct ChatMediaTile: Sendable, Hashable, Identifiable {
    public let id: String
    public let kind: ChatMediaKind
    public let url: URL?
    /// The file's name, or the kind's word when it has none.
    public let title: DisplayText
    /// The kind's word under a document's name.
    public let kindLabel: DisplayText
    /// The small copy of a video.
    public let thumbnailURL: URL?
}

extension ChatModel {
    // MARK: Inbox rows

    /// The inbox rows, with `you` standing for the viewer in a group's system messages.
    public func threadRows(you: String) -> [ChatThreadRow] {
        visibleThreads().map { row(for: $0, you: you) }
    }

    func row(for thread: ChatThread, you: String) -> ChatThreadRow {
        let name: DisplayText
        let role: DisplayText?
        let image: String?
        if thread.isGroup {
            name = Self.nonEmpty(thread.group?.name).map { .verbatim($0) } ?? .key(.chatGroups)
            role = .key(.chatGroupMemberCount, [String(thread.group?.memberCount ?? 0)])
            image = thread.group?.image
        } else {
            name = Self.nonEmpty(thread.peer?.name).map { .verbatim($0) } ?? .key(.chatUnknown)
            role = ChatFormat.roleLabel(thread.peer?.userType).map { .key($0) }
            image = thread.peer?.profileImage
        }
        return ChatThreadRow(
            thread: thread,
            name: name,
            role: role,
            preview: ChatFormat.threadPreview(thread, viewer: myType, myID: myID, you: you),
            time: ChatFormat.timeLabel(thread.lastMessage?.createdAt ?? thread.updatedAt, clock: clock),
            badge: BadgeCount.text(for: thread.unreadCount),
            isUnread: thread.unreadCount > 0,
            isStopped: thread.isStopped && !thread.isGroup,
            imageURL: ChatMedia.url(image, configuration: configuration)
        )
    }

    /// The badge of the "Unread" chip.
    public var unreadBadge: String? { BadgeCount.text(for: unreadTotal) }

    /// The empty state of a filtered inbox.
    public var filteredEmptyState: (title: LKey, message: LKey, offersGroup: Bool) {
        if filter == .groups {
            return (.chatNoGroups, .chatNoGroupsHint, canCreateGroup)
        }
        return (.chatNoConversations, .chatNoMatches, false)
    }

    // MARK: The open conversation

    /// The name in the conversation's title.
    public var conversationTitle: DisplayText {
        if isGroupChat {
            return Self.nonEmpty(activeGroup?.name).map { .verbatim($0) } ?? .key(.chatGroups)
        }
        return Self.nonEmpty(activePeer?.name).map { .verbatim($0) } ?? .key(.chatUnknown)
    }

    /// The line under the title: a group's member count, or the peer's account type.
    public var conversationSubtitle: DisplayText? {
        if isGroupChat {
            return .key(.chatGroupMemberCount, [String(activeGroup?.memberCount ?? 0)])
        }
        return ChatFormat.roleLabel(activePeer?.userType).map { .key($0) }
    }

    public var conversationImageURL: URL? {
        ChatMedia.url(isGroupChat ? activeGroup?.image : activePeer?.profileImage, configuration: configuration)
    }

    /// Why the conversation is closed, in place of the composer.
    public var stoppedText: LKey? {
        guard isStopped else { return nil }
        return ChatFormat.stoppedMessage(stopReason: stopReason, viewer: myType)
    }

    /// The banner above the composer while replying or editing.
    public var composeBanner: (title: LKey, preview: String)? {
        if editingID != nil { return (.edit, messageText) }
        if let replyTo { return (.chatReply, replyTo.text) }
        return nil
    }

    /// The conversation's lines, oldest first, with a chip before each day.
    public func conversationItems(you: String) -> [ChatConversationItem] {
        let ordered = messages.enumerated().sorted { first, second in
            let firstTime = first.element.createdAt ?? .distantPast
            let secondTime = second.element.createdAt ?? .distantPast
            if firstTime != secondTime { return firstTime < secondTime }
            return first.offset < second.offset
        }.map(\.element)
        var items: [ChatConversationItem] = []
        var previousDay: Date?
        let calendar = clock.calendar
        for (index, message) in ordered.enumerated() {
            if let created = message.createdAt {
                let day = calendar.startOfDay(for: created)
                if day != previousDay, let chip = ChatFormat.dateChip(created, clock: clock) {
                    items.append(.day(id: "day-\(Int(day.timeIntervalSince1970))", text: chip))
                    previousDay = day
                }
            }
            if message.isSystem {
                let text = ChatFormat.systemEventText(message.systemEvent, fallback: message.text, myID: myID, you: you)
                items.append(.system(id: message.id, text: text))
                continue
            }
            let previous = index > 0 ? ordered[index - 1] : nil
            let isMine = message.from == myID
            let startsRun = previous == nil || previous?.from != message.from || previous?.isSystem == true
            let sender = isGroupChat && !isMine && startsRun ? message.fromName.trimmingCharacters(in: .whitespacesAndNewlines) : ""
            items.append(.message(bubble(for: message, isMine: isMine, senderName: sender.isEmpty ? nil : sender)))
        }
        return items
    }

    func bubble(for message: ChatMessage, isMine: Bool, senderName: String?) -> ChatBubble {
        let parsed = ChatLocationText.parse(message.text)
        let location: ChatLocationText?
        if message.type == .location, let latitude = message.latitude, let longitude = message.longitude {
            let address = (parsed?.address.isEmpty == false ? parsed?.address : nil)
                ?? message.text.trimmingCharacters(in: .whitespacesAndNewlines)
            location = ChatLocationText(latitude: latitude, longitude: longitude, address: address)
        } else if message.type == .location || message.type == .text {
            location = parsed
        } else {
            location = nil
        }
        let text = message.text.trimmingCharacters(in: .whitespacesAndNewlines)
        return ChatBubble(
            message: message,
            isMine: isMine,
            senderName: senderName,
            isHighlighted: highlightedMessageID == message.id,
            replyText: ChatFormat.replyLabel(message.reply),
            replyTarget: message.replyMessageID ?? message.reply?.id,
            location: location,
            media: message.media.enumerated().map { tile(for: $0.element, index: $0.offset, in: message) },
            text: location == nil && !text.isEmpty ? message.text : nil,
            time: ChatFormat.messageClock(message.createdAt, clock: clock),
            isEdited: message.editedAt != nil
        )
    }

    func tile(for item: ChatMediaItem, index: Int, in message: ChatMessage) -> ChatMediaTile {
        let kind = ChatMediaKind.of(item, type: message.type)
        let rawName = item.name.isEmpty ? item.media : item.name
        let fileName = ChatMediaKind.fileName(rawName)
        let kindLabel: DisplayText
        switch kind {
        case .pdf: kindLabel = .key(.chatPdf)
        case .audio: kindLabel = .key(.chatAudio)
        case .document: kindLabel = .key(.chatDocument)
        case .video: kindLabel = .key(.chatVideo)
        case .image: kindLabel = .key(.chatPhoto)
        case .other: kindLabel = .key(.chatMedia)
        }
        var thumbnail: URL?
        if kind == .video {
            let explicit = ChatText.mediaPath(item.thumbnail)
            thumbnail = ChatMedia.url(explicit ?? ChatMedia.thumbnailPath(for: item.media), configuration: configuration)
        }
        return ChatMediaTile(
            id: "\(message.id)-\(index)",
            kind: kind,
            url: ChatMedia.url(item.media, configuration: configuration),
            title: fileName.isEmpty ? kindLabel : .verbatim(fileName),
            kindLabel: kindLabel,
            thumbnailURL: thumbnail
        )
    }

    /// The peer's details for "View profile".
    public var peerProfile: ChatPeerProfile? {
        guard let peer = activePeer else { return nil }
        return ChatPeerProfile(
            name: Self.nonEmpty(peer.name).map { .verbatim($0) } ?? .key(.chatUnknown),
            role: ChatFormat.roleLabel(peer.userType),
            email: Self.nonEmpty(peer.email),
            mobile: Self.nonEmpty(peer.mobile),
            imageURL: ChatMedia.url(peer.profileImage, configuration: configuration)
        )
    }

    public func imageURL(of contact: ChatContact) -> URL? {
        ChatMedia.url(contact.profileImage, configuration: configuration)
    }

    public var groupImageURL: URL? {
        ChatMedia.url(groupImagePath, configuration: configuration)
    }

    static func nonEmpty(_ text: String?) -> String? {
        guard let text, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
        return text
    }
}

/// The peer of a one-to-one conversation, for the profile sheet.
public struct ChatPeerProfile: Sendable, Hashable {
    public let name: DisplayText
    public let role: LKey?
    public let email: String?
    public let mobile: String?
    public let imageURL: URL?
}
