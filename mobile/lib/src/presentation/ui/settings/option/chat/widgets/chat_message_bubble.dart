import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_cached_pdfview/flutter_cached_pdfview.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/image_video_carousel_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_format.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_location_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/media_thumbnail.dart';
import 'package:url_launcher/url_launcher.dart';

class ChatMessageBubble extends StatelessWidget {
  const ChatMessageBubble({
    super.key,
    required this.message,
    required this.mine,
    required this.highlighted,
    required this.imageBaseUrl,
    required this.onReplyTap,
    required this.onLongPress,
    this.senderName,
  });

  final ChatMessage message;
  final bool mine;
  final bool highlighted;
  final String imageBaseUrl;
  final ValueChanged<String?> onReplyTap;
  final VoidCallback onLongPress;
  final String? senderName;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final parsedLink = parseChatLocation(message.text);
    final location = message.msgType == ChatMessageType.location && message.latitude != null && message.longitude != null
        ? ParsedChatLocation(
            latitude: message.latitude!,
            longitude: message.longitude!,
            address: parsedLink?.address.isNotEmpty == true ? parsedLink!.address : message.text.trim(),
          )
        : (message.msgType == ChatMessageType.location || message.msgType == ChatMessageType.text ? parsedLink : null);
    final reply = message.reply;
    final replyText = chatReplyLabel(reply, l10n);
    final replyTarget = message.replyMsgId ?? reply?.id;
    final bubbleColor = mine ? colorScheme.primary : colorScheme.surfaceContainerHighest;
    final contentColor = mine ? colorScheme.onPrimary : colorScheme.onSurface;
    final metaColor = mine ? colorScheme.onPrimary.applyOpacity(0.75) : colorScheme.onSurfaceVariant;
    final meta = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (message.editAt != null) ...[
          Text(l10n.chatEdited, style: textTheme.labelSmall?.copyWith(color: metaColor, fontSize: 11)),
          const Gap(Spacing.xSmall),
        ],
        Text(chatMessageClock(message.createdAt), style: textTheme.labelSmall?.copyWith(color: metaColor, fontSize: 11)),
      ],
    );
    final bubble = GestureDetector(
      onLongPress: onLongPress,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.75),
        child: IntrinsicWidth(
          child: Container(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 6),
          decoration: BoxDecoration(
            color: bubbleColor,
            borderRadius: BorderRadius.only(
              topLeft: const Radius.circular(16),
              topRight: const Radius.circular(16),
              bottomLeft: Radius.circular(mine ? 16 : 4),
              bottomRight: Radius.circular(mine ? 4 : 16),
            ),
            border: highlighted
                ? Border.all(color: colorScheme.primary, width: 2)
                : mine
                ? null
                : Border.all(color: colorScheme.outline.applyOpacity(0.4)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (replyText.isNotEmpty)
                GestureDetector(
                  onTap: () => onReplyTap(replyTarget),
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 6),
                    padding: const EdgeInsets.only(left: 8),
                    decoration: BoxDecoration(
                      border: Border(
                        left: BorderSide(color: mine ? colorScheme.onPrimary.applyOpacity(0.85) : colorScheme.primary, width: 2),
                      ),
                    ),
                    child: Text(
                      replyText,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.labelMedium?.copyWith(color: metaColor),
                    ),
                  ),
                ),
              if (message.media.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      for (final item in message.media)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: _ChatMediaTile(item: item, msgType: message.msgType, imageBaseUrl: imageBaseUrl, mine: mine),
                        ),
                    ],
                  ),
                ),
              if (location != null) ...[
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => _openSentLocation(location),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SizedBox(
                        width: 220,
                        child: ChatLocationPreview(
                          latitude: location.latitude,
                          longitude: location.longitude,
                          onTap: () => _openSentLocation(location),
                        ),
                      ),
                      if (location.address.isNotEmpty) ...[
                        const Gap(Spacing.small),
                        Text(location.address, style: textTheme.bodyMedium?.copyWith(color: contentColor, height: 1.25)),
                      ],
                    ],
                  ),
                ),
              ] else if (message.text.trim().isNotEmpty)
                Text(message.text, style: textTheme.bodyMedium?.copyWith(color: contentColor, height: 1.25)),
              const Gap(2),
              Align(alignment: AlignmentDirectional.centerEnd, child: meta),
            ],
          ),
        ),
        ),
      ),
    );

    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Column(
        crossAxisAlignment: mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: [
          if ((senderName ?? '').trim().isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 2, left: 4, right: 4),
              child: Text(
                senderName!.trim(),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: textTheme.labelSmall?.copyWith(color: colorScheme.primary, fontWeight: FontWeight.w700),
              ),
            ),
          bubble,
        ],
      ),
    );
  }

  void _openSentLocation(ParsedChatLocation location) {
    launchUrl(
      Uri.parse('https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}'),
      mode: LaunchMode.externalApplication,
    );
  }
}

class _ChatMediaTile extends StatelessWidget {
  const _ChatMediaTile({required this.item, required this.msgType, required this.imageBaseUrl, required this.mine});

  final ChatMediaItem item;
  final ChatMessageType msgType;
  final String imageBaseUrl;
  final bool mine;

  @override
  Widget build(BuildContext context) {
    final name = item.name.isNotEmpty ? item.name : item.media;
    final fullUrl = chatMediaUrl(imageBaseUrl, item.media);
    final isPdf = chatIsPdfPath(name, msgType) || chatIsPdfPath(item.media, null);
    final isDoc = !isPdf && (chatIsDocPath(name, msgType) || chatIsDocPath(item.media, null));
    if (isPdf) return _pdfRow(context, fullUrl, name);
    if (isDoc) return _documentCard(context, fullUrl, name, isPdf: false);
    if (chatIsImagePath(name, msgType)) {
      return GestureDetector(
        onTap: () => _openImage(context, fullUrl),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: SizedBox(
            width: 220,
            height: 180,
            child: NetworkImageBuilder(
              imageUrl: fullUrl,
              preferThumbnail: false,
              height: 180,
              width: 220,
              fit: BoxFit.cover,
              borderRadius: BorderRadius.circular(12),
              placeholderBuilder: (context) => Container(
                height: 180,
                width: 220,
                color: context.colorScheme.surfaceContainerHigh,
                child: Icon(Icons.image_outlined, color: context.colorScheme.onSurfaceVariant),
              ),
            ),
          ),
        ),
      );
    }

    final isVideo = chatIsVideoPath(name, msgType);
    if (isVideo) return _videoPreview(context, fullUrl);
    final isAudio = chatIsAudioPath(name, msgType);
    return _documentCard(context, fullUrl, name, isPdf: false, isAudio: isAudio);
  }

  Widget _pdfRow(BuildContext context, String url, String rawName) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final title = _fileName(rawName).isNotEmpty ? _fileName(rawName) : context.localizations.chatPdf;
    return GestureDetector(
      onTap: url.isEmpty ? null : () => _openFile(context, url, title, isVideo: false, isPdf: true),
      child: SizedBox(
        width: 240,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: mine ? Colors.white.applyOpacity(0.10) : Colors.black.applyOpacity(0.10),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Row(
            children: [
              const _PdfFileIcon(size: 32),
              const Gap(8),
              Expanded(
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.labelMedium?.copyWith(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: mine ? colorScheme.onPrimary : colorScheme.onSurface,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _documentCard(BuildContext context, String url, String rawName, {required bool isPdf, bool isAudio = false}) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final fileName = _fileName(rawName);
    final kindLabel = isPdf
        ? l10n.chatPdf
        : isAudio
        ? l10n.chatAudio
        : chatIsDocPath(rawName, msgType) || chatIsDocPath(item.media, null)
        ? l10n.chatDocument
        : l10n.chatMedia;
    final title = fileName.isNotEmpty ? fileName : kindLabel;
    final icon = isPdf
        ? Icons.picture_as_pdf_outlined
        : isAudio
        ? Icons.audiotrack
        : chatIsDocPath(rawName, msgType)
        ? Icons.description_outlined
        : Icons.insert_drive_file_outlined;
    return GestureDetector(
      onTap: url.isEmpty ? null : () => _openFile(context, url, title, isVideo: false, isPdf: isPdf),
      child: SizedBox(
        width: 220,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.medium),
          decoration: BoxDecoration(
            color: mine ? colorScheme.onPrimary.applyOpacity(0.12) : colorScheme.surfaceContainerHigh,
            borderRadius: ShapeBorderRadius.medium,
          ),
          child: Row(
            children: [
              Icon(icon, color: mine ? colorScheme.onPrimary : colorScheme.primary, size: 32),
              const Gap(Spacing.small),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodySmall?.copyWith(
                        color: mine ? colorScheme.onPrimary : colorScheme.onSurface,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      kindLabel,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.labelSmall?.copyWith(
                        color: mine ? colorScheme.onPrimary.applyOpacity(0.75) : colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _fileName(String value) {
    final clean = value.split('?').first.trim();
    final slash = clean.lastIndexOf('/');
    final name = slash >= 0 ? clean.substring(slash + 1) : clean;
    return name == 'null' ? '' : name;
  }

  Widget _videoPreview(BuildContext context, String videoUrl) {
    final thumbUrl = _videoThumbnailUrl(videoUrl);
    return GestureDetector(
      onTap: videoUrl.isEmpty
          ? null
          : () => _openFile(context, videoUrl, context.localizations.chatVideo, isVideo: true, isPdf: false),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: SizedBox(
          width: 220,
          height: 180,
          child: Stack(
            alignment: Alignment.center,
            children: [
              Positioned.fill(
                child: thumbUrl == null
                    ? ColoredBox(color: context.colorScheme.surfaceContainerHigh)
                    : NetworkImageBuilder(
                        imageUrl: thumbUrl,
                        preferThumbnail: false,
                        height: 180,
                        width: 220,
                        fit: BoxFit.cover,
                        borderRadius: BorderRadius.circular(12),
                        placeholderBuilder: (context) => ColoredBox(color: context.colorScheme.surfaceContainerHigh),
                      ),
              ),
              Container(
                width: 48,
                height: 48,
                decoration: const BoxDecoration(color: Colors.black54, shape: BoxShape.circle),
                child: const Icon(Icons.play_arrow_rounded, color: Colors.white, size: 32),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String? _videoThumbnailUrl(String videoUrl) {
    final explicit = item.thumbnail?.trim() ?? '';
    if (explicit.isNotEmpty && explicit != 'null' && explicit != 'undefined') {
      return chatMediaUrl(imageBaseUrl, explicit);
    }
    return thumbnailUrlFor(videoUrl);
  }

  void _openImage(BuildContext context, String url) {
    showDialog<void>(
      context: context,
      builder: (context) => Dialog(
        insetPadding: const EdgeInsets.all(16),
        child: InteractiveViewer(
          child: NetworkImageBuilder(
            imageUrl: url,
            fit: BoxFit.contain,
            placeholderBuilder: (context) => const SizedBox(height: 240, child: Center(child: CircularProgressIndicator())),
          ),
        ),
      ),
    );
  }

  void _openFile(BuildContext context, String url, String title, {required bool isVideo, required bool isPdf}) {
    if (isVideo && (item.media.isVideo || item.name.isVideo)) {
      final remote = item.media.startsWith('http://') || item.media.startsWith('https://');
      final path = remote ? item.media : item.media.replaceFirst(RegExp(r'^/'), '');
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ImageVideoCarouselView(
            carouselList: [path],
            isCarousel: true,
            videoBaseUrl: remote ? '' : imageBaseUrl,
            height: MediaQuery.sizeOf(context).height,
            initializeOnTap: false,
            showController: true,
          ),
        ),
      );
      return;
    }
    if (isPdf) {
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => _ChatPdfPage(url: url, title: title)));
      return;
    }
    launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  }
}

class _ChatPdfPage extends StatelessWidget {
  const _ChatPdfPage({required this.url, required this.title});

  final String url;
  final String title;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: CustomAppBar(title: title),
      body: const PDF().fromUrl(
        url,
        placeholder: (progress) => Center(child: Text('${progress.toStringAsFixed(0)} %')),
        errorWidget: (dynamic error) => Center(child: Text(error.toString())),
      ),
    );
  }
}

class _PdfFileIcon extends StatelessWidget {
  const _PdfFileIcon({required this.size});

  final double size;

  static const _svg = '''
<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M9 0C7.7625 0 6.75 1.0125 6.75 2.25V33.75C6.75 34.9875 7.7625 36 9 36H31.5C32.7375 36 33.75 34.9875 33.75 33.75V9L24.75 0H9Z" fill="#E2E5E7"/>
  <path d="M27 9H33.75L24.75 0V6.75C24.75 7.9875 25.7625 9 27 9Z" fill="#B0B7BD"/>
  <path d="M33.75 15.75L27 9H33.75V15.75Z" fill="#CAD1D8"/>
  <path d="M29.25 29.25C29.25 29.8688 28.7438 30.375 28.125 30.375H3.375C2.75625 30.375 2.25 29.8688 2.25 29.25V18C2.25 17.3812 2.75625 16.875 3.375 16.875H28.125C28.7438 16.875 29.25 17.3812 29.25 18V29.25Z" fill="#F15642"/>
  <path d="M7.15387 21.3154C7.15387 21.0184 7.38787 20.6944 7.76474 20.6944H9.84262C11.0126 20.6944 12.0656 21.4774 12.0656 22.9781C12.0656 24.4001 11.0126 25.1921 9.84262 25.1921H8.34074V26.3801C8.34074 26.7761 8.08874 27 7.76474 27C7.46774 27 7.15387 26.7761 7.15387 26.3801V21.3154ZM8.34074 21.8273V24.0682H9.84262C10.4456 24.0682 10.9226 23.5361 10.9226 22.9781C10.9226 22.3492 10.4456 21.8273 9.84262 21.8273H8.34074ZM13.8274 27C13.5304 27 13.2064 26.838 13.2064 26.4431V21.3334C13.2064 21.0105 13.5304 20.7754 13.8274 20.7754H15.8872C19.998 20.7754 19.908 27 15.9682 27H13.8274ZM14.3944 21.8734V25.9031H15.8872C18.3161 25.9031 18.4241 21.8734 15.8872 21.8734H14.3944ZM21.366 21.9454V23.3753H23.6599C23.9839 23.3753 24.3079 23.6992 24.3079 24.0131C24.3079 24.3101 23.9839 24.5531 23.6599 24.5531H21.366V26.442C21.366 26.757 21.1421 26.9989 20.8271 26.9989C20.4311 26.9989 20.1892 26.757 20.1892 26.442V21.3323C20.1892 21.0094 20.4322 20.7743 20.8271 20.7743H23.985C24.381 20.7743 24.615 21.0094 24.615 21.3323C24.615 21.6203 24.381 21.9443 23.985 21.9443H21.366V21.9454Z" fill="white"/>
  <path d="M28.125 30.375H6.75V31.5H28.125C28.7438 31.5 29.25 30.9938 29.25 30.375V29.25C29.25 29.8688 28.7438 30.375 28.125 30.375Z" fill="#CAD1D8"/>
</svg>
''';

  @override
  Widget build(BuildContext context) {
    return SvgPicture.string(_svg, width: size, height: size);
  }
}
