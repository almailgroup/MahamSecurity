import AVKit
import MahamFeatures
import SwiftUI
import UIKit

/// A stored file to open full screen.
struct AttachmentRequest: Identifiable {
    let id = UUID()
    let attachment: TaskAttachment
}

/// Opens a stored file the way its kind asks: a picture that can be pinched larger, a
/// video in the system player, a PDF or any other document in the in-app browser.
struct AttachmentViewer: View {
    let attachment: TaskAttachment

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if let url = attachment.url {
            content(url: url)
        } else {
            unavailable
        }
    }

    @ViewBuilder
    private func content(url: URL) -> some View {
        switch attachment.kind {
        case .image:
            ZoomablePhotoView(url: url, label: attachment.name)
        case .video:
            VideoAttachmentView(url: url, label: attachment.name)
        case .document:
            WebDocumentView(url: url)
                .ignoresSafeArea()
        }
    }

    private var unavailable: some View {
        VStack(spacing: MahamSpacing.normal) {
            EmptyStateView(title: localizer(.noDataFound), systemImage: "doc.questionmark")
            MahamButton(localizer(.close), kind: .secondary) {
                dismiss()
            }
            .padding(.horizontal, MahamSpacing.xLarge)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
    }
}

/// One picture on a dark ground, which can be pinched larger.
private struct ZoomablePhotoView: View {
    let url: URL
    let label: String

    @State private var scale: CGFloat = 1
    @State private var settledScale: CGFloat = 1

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Color.black
                .ignoresSafeArea()
            AsyncImage(url: url) { (phase: AsyncImagePhase) in
                photo(for: phase)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            ViewerCloseButton { dismiss() }
        }
    }

    @ViewBuilder
    private func photo(for phase: AsyncImagePhase) -> some View {
        if let image = phase.image {
            image
                .resizable()
                .scaledToFit()
                .scaleEffect(scale)
                .gesture(zoom)
                .accessibilityLabel(label)
        } else if phase.error != nil {
            Image(systemName: "photo")
                .font(.system(size: 44))
                .foregroundStyle(Color.white.opacity(0.7))
                .accessibilityLabel(localizer(.noDataFound))
        } else {
            ProgressView()
                .tint(Color.white)
                .accessibilityLabel(localizer(.loading))
        }
    }

    private var zoom: some Gesture {
        MagnifyGesture()
            .onChanged { (value: MagnifyGesture.Value) in
                scale = min(max(settledScale * value.magnification, 0.9), 4)
            }
            .onEnded { (_: MagnifyGesture.Value) in
                settledScale = scale
            }
    }
}

/// A video in the system's player, which starts at once.
private struct VideoAttachmentView: View {
    let label: String

    @State private var player: AVPlayer
    @Environment(\.dismiss) private var dismiss

    init(url: URL, label: String) {
        self.label = label
        _player = State(initialValue: AVPlayer(url: url))
    }

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Color.black
                .ignoresSafeArea()
            VideoPlayer(player: player)
                .accessibilityLabel(label)
            ViewerCloseButton {
                player.pause()
                dismiss()
            }
        }
        .onAppear {
            player.play()
        }
        .onDisappear {
            player.pause()
        }
    }
}

private struct ViewerCloseButton: View {
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            Image(systemName: "xmark")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(Color.white)
                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                .background(Color.white.opacity(0.2), in: Circle())
        }
        .padding(MahamSpacing.normal)
        .accessibilityLabel(localizer(.close))
    }
}

/// A stored file as a small square: the picture, the video's still with a play mark, or
/// a document symbol.
struct AttachmentThumbnail: View {
    let attachment: TaskAttachment
    var size: CGFloat = 60

    var body: some View {
        ZStack {
            RoundedRectangle.mahamRounded(MahamRadius.small)
                .fill(MahamColor.surfaceMuted)
            preview
            if attachment.kind == .video {
                Image(systemName: "play.circle.fill")
                    .font(.system(size: size * 0.4))
                    .foregroundStyle(Color.white, Color.black.opacity(0.45))
                    .accessibilityHidden(true)
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle.mahamRounded(MahamRadius.small))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.small)
                .strokeBorder(MahamColor.outline, lineWidth: 1)
        }
    }

    @ViewBuilder
    private var preview: some View {
        if let previewURL = attachment.previewURL {
            AsyncImage(url: previewURL) { (phase: AsyncImagePhase) in
                if let image = phase.image {
                    image
                        .resizable()
                        .scaledToFill()
                } else {
                    symbol
                }
            }
        } else {
            symbol
        }
    }

    private var symbol: some View {
        Image(systemName: symbolName)
            .font(.system(size: size * 0.35))
            .foregroundStyle(MahamColor.textSecondary)
            .accessibilityHidden(true)
    }

    private var symbolName: String {
        switch attachment.kind {
        case .image: return "photo"
        case .video: return "film"
        case .document: return "doc.text"
        }
    }
}

/// Stored files in rows of four; a tap opens one.
struct AttachmentGrid: View {
    let attachments: [TaskAttachment]
    let onOpen: (TaskAttachment) -> Void

    private var columns: [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: MahamSpacing.small), count: 4)
    }

    var body: some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
            ForEach(attachments) { (attachment: TaskAttachment) in
                Button {
                    onOpen(attachment)
                } label: {
                    AttachmentThumbnail(attachment: attachment)
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(attachment.name)
            }
        }
    }
}

/// Stored files in one line that scrolls sideways; a tap opens one.
struct AttachmentStrip: View {
    let attachments: [TaskAttachment]
    let onOpen: (TaskAttachment) -> Void

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: MahamSpacing.small) {
                ForEach(attachments) { (attachment: TaskAttachment) in
                    Button {
                        onOpen(attachment)
                    } label: {
                        AttachmentThumbnail(attachment: attachment)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(attachment.name)
                }
            }
        }
    }
}

/// A file picked on the device and not sent yet, with a button that takes it out.
struct PickedFileTile: View {
    let name: String
    let imageData: Data?
    let onRemove: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        // The button sits on the corner, half over the file; padding keeps it inside the
        // tile in both reading directions.
        ZStack(alignment: .topTrailing) {
            preview
                .frame(width: 76, height: 76)
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.small))
                .overlay {
                    RoundedRectangle.mahamRounded(MahamRadius.small)
                        .strokeBorder(MahamColor.outline, lineWidth: 1)
                }
                .accessibilityLabel(name)
                .padding(.top, 14)
                .padding(.trailing, 14)
            Button(action: onRemove) {
                Image(systemName: "xmark.circle.fill")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(Color.white, MahamColor.error)
                    .frame(width: 28, height: 28)
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget, alignment: .topTrailing)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.delete) + " " + name)
        }
    }

    @ViewBuilder
    private var preview: some View {
        if let imageData, let image = UIImage(data: imageData) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
        } else {
            VStack(spacing: MahamSpacing.xSmall) {
                Image(systemName: "doc.text")
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.brand)
                Text(name)
                    .font(.caption2)
                    .foregroundStyle(MahamColor.textSecondary)
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
            }
            .padding(MahamSpacing.xSmall)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(MahamColor.surfaceMuted)
        }
    }
}
