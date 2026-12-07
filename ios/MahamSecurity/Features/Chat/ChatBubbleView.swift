import MahamCore
import MahamFeatures
import MapKit
import SwiftUI

/// One message: the sender's name in a group, the quote it answers, its files or
/// position, its text, and the time with "Edited". A long press offers reply, edit and
/// delete.
struct ChatBubbleView: View {
    let bubble: ChatBubble
    let model: ChatModel
    let onOpen: (ChatMediaTile) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: 0) {
            if bubble.isMine {
                Spacer(minLength: MahamSpacing.xxxLarge)
            }
            VStack(alignment: bubble.isMine ? .trailing : .leading, spacing: 2) {
                if let sender = bubble.senderName {
                    Text(sender)
                        .font(MahamFont.caption.weight(.bold))
                        .foregroundStyle(MahamColor.brand)
                        .lineLimit(1)
                        .padding(.horizontal, MahamSpacing.xSmall)
                }
                content
                    .contextMenu {
                        ChatMessageActions(message: bubble.message, model: model)
                    }
            }
            if !bubble.isMine {
                Spacer(minLength: MahamSpacing.xxxLarge)
            }
        }
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            if let reply = localizer.text(bubble.replyText) {
                ChatReplyQuote(text: reply, isMine: bubble.isMine) {
                    model.focusMessage(bubble.replyTarget)
                }
            }
            ForEach(bubble.media) { (tile: ChatMediaTile) in
                ChatMediaTileView(tile: tile, isMine: bubble.isMine) {
                    onOpen(tile)
                }
            }
            if let location = bubble.location {
                ChatLocationBubble(location: location, isMine: bubble.isMine)
            }
            if let text = bubble.text {
                Text(text)
                    .font(MahamFont.body)
                    .foregroundStyle(foreground)
                    .textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)
            }
            meta
        }
        .padding(.horizontal, MahamSpacing.medium)
        .padding(.vertical, MahamSpacing.small)
        .background(background, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.normal)
                .strokeBorder(borderColor, lineWidth: bubble.isHighlighted ? 2 : 1)
        }
    }

    private var meta: some View {
        HStack(spacing: MahamSpacing.xSmall) {
            if bubble.isEdited {
                Text(localizer(.chatEdited))
            }
            Text(bubble.time)
        }
        .font(.caption2)
        .foregroundStyle(bubble.isMine ? MahamColor.onBrand.opacity(0.75) : MahamColor.textSecondary)
        .frame(maxWidth: .infinity, alignment: .trailing)
    }

    private var foreground: Color {
        bubble.isMine ? MahamColor.onBrand : MahamColor.textPrimary
    }

    private var background: Color {
        bubble.isMine ? MahamColor.brand : MahamColor.surface
    }

    private var borderColor: Color {
        if bubble.isHighlighted { return MahamColor.info }
        return bubble.isMine ? Color.clear : MahamColor.outline
    }
}

/// What a long press on a message offers.
private struct ChatMessageActions: View {
    let message: ChatMessage
    let model: ChatModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ForEach(model.actions(for: message), id: \.self) { (action: ChatMessageAction) in
            Button(role: action == .delete ? .destructive : nil) {
                perform(action)
            } label: {
                Label(localizer(action.title), systemImage: Self.symbol(of: action))
            }
        }
    }

    private func perform(_ action: ChatMessageAction) {
        switch action {
        case .reply: model.beginReply(message)
        case .edit: model.beginEdit(message)
        case .delete: model.deleteMessage(id: message.id)
        }
    }

    private static func symbol(of action: ChatMessageAction) -> String {
        switch action {
        case .reply: return "arrowshape.turn.up.left"
        case .edit: return "pencil"
        case .delete: return "trash"
        }
    }
}

/// The quoted message; a tap shows it.
private struct ChatReplyQuote: View {
    let text: String
    let isMine: Bool
    let onTap: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: onTap) {
            HStack(spacing: MahamSpacing.small) {
                Rectangle()
                    .fill(isMine ? MahamColor.onBrand.opacity(0.85) : MahamColor.brand)
                    .frame(width: 2)
                Text(text)
                    .font(MahamFont.caption)
                    .foregroundStyle(isMine ? MahamColor.onBrand.opacity(0.85) : MahamColor.textSecondary)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
        .buttonStyle(.plain)
        .accessibilityHint(localizer(.chatGoToMessage))
    }
}

/// A file of a message: a picture, a video's still with a play mark, or a document card.
private struct ChatMediaTileView: View {
    let tile: ChatMediaTile
    let isMine: Bool
    let onOpen: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: onOpen) {
            switch tile.kind {
            case .image:
                picture(tile.url, showsPlay: false)
            case .video:
                picture(tile.thumbnailURL, showsPlay: true)
            case .pdf, .document, .audio, .other:
                document
            }
        }
        .buttonStyle(.plain)
        .disabled(tile.url == nil)
        .accessibilityLabel(localizer(tile.title))
    }

    private func picture(_ url: URL?, showsPlay: Bool) -> some View {
        ZStack {
            MahamColor.surfaceMuted
            if let url {
                AsyncImage(url: url) { (phase: AsyncImagePhase) in
                    if let image = phase.image {
                        image
                            .resizable()
                            .scaledToFill()
                    } else {
                        Image(systemName: showsPlay ? "film" : "photo")
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
            }
            if showsPlay {
                Image(systemName: "play.circle.fill")
                    .font(.system(size: 40))
                    .foregroundStyle(Color.white, Color.black.opacity(0.5))
            }
        }
        .frame(width: 220, height: 180)
        .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
    }

    private var document: some View {
        HStack(spacing: MahamSpacing.small) {
            Image(systemName: symbol)
                .font(MahamFont.heading)
                .foregroundStyle(isMine ? MahamColor.onBrand : MahamColor.brand)
            VStack(alignment: .leading, spacing: 2) {
                Text(localizer(tile.title))
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(isMine ? MahamColor.onBrand : MahamColor.textPrimary)
                    .lineLimit(2)
                Text(localizer(tile.kindLabel))
                    .font(.caption2)
                    .foregroundStyle(isMine ? MahamColor.onBrand.opacity(0.75) : MahamColor.textSecondary)
            }
            Spacer(minLength: 0)
        }
        .padding(MahamSpacing.small)
        .frame(width: 220, alignment: .leading)
        .frame(minHeight: MahamSize.minimumTapTarget)
        .background(isMine ? MahamColor.onBrand.opacity(0.12) : MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }

    private var symbol: String {
        switch tile.kind {
        case .pdf: return "doc.richtext"
        case .document: return "doc.text"
        case .audio: return "waveform"
        case .image, .video, .other: return "doc"
        }
    }
}

/// A shared position: a small map and the address; a tap opens it in Maps.
private struct ChatLocationBubble: View {
    let location: ChatLocationText
    let isMine: Bool

    @Environment(\.openURL) private var openURL
    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button {
            if let url: URL = ChatLocationText.mapsURL(latitude: location.latitude, longitude: location.longitude, name: location.address) {
                openURL(url)
            }
        } label: {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                ChatMapPreview(latitude: location.latitude, longitude: location.longitude, title: localizer(.location))
                    .frame(width: 220, height: 140)
                    .clipShape(RoundedRectangle.mahamRounded(MahamRadius.small))
                if !location.address.isEmpty {
                    Text(location.address)
                        .font(MahamFont.body)
                        .foregroundStyle(isMine ? MahamColor.onBrand : MahamColor.textPrimary)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(location.address.isEmpty ? localizer(.location) : location.address)
    }
}

/// A map that only shows a point; it takes no gestures.
struct ChatMapPreview: View {
    let latitude: Double
    let longitude: Double
    let title: String

    var body: some View {
        Map(initialPosition: position, interactionModes: []) {
            Marker(title, coordinate: coordinate)
        }
        .allowsHitTesting(false)
    }

    private var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }

    private var position: MapCameraPosition {
        MapCameraPosition.region(MKCoordinateRegion(center: coordinate, latitudinalMeters: 600, longitudinalMeters: 600))
    }
}
