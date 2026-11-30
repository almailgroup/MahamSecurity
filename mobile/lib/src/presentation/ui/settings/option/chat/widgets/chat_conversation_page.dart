import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/shimmer.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_format.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_location_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_message_bubble.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_placeholders.dart';

class ChatConversationPage extends StatefulWidget {
  const ChatConversationPage({super.key});

  @override
  State<ChatConversationPage> createState() => _ChatConversationPageState();
}

class _ChatConversationPageState extends State<ChatConversationPage> {
  final ScrollController _scrollController = ScrollController();
  final Map<String, GlobalKey> _messageKeys = {};
  String? _boundCommonId;

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scrollController.hasClients) return;
      _scrollController.animateTo(0, duration: const Duration(milliseconds: 220), curve: Curves.easeOut);
    });
  }

  void _scrollToMessage(String? id) {
    if (id == null) return;
    final key = _messageKeys[id];
    final context = key?.currentContext;
    if (context == null) return;
    Scrollable.ensureVisible(context, alignment: 0.4, duration: const Duration(milliseconds: 280));
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ChatCubit>();
    return BlocConsumer<ChatCubit, ChatState>(
      listenWhen: (previous, current) =>
          previous.messages.length != current.messages.length ||
          previous.activeCommonId != current.activeCommonId ||
          previous.scrollTick != current.scrollTick,
      listener: (context, state) {
        if (_boundCommonId != state.activeCommonId) {
          _boundCommonId = state.activeCommonId;
          _messageKeys.clear();
        }
        if (state.scrollToMessageId != null) {
          _scrollToMessage(state.scrollToMessageId);
          return;
        }
        _scrollToEnd();
      },
      builder: (context, state) {
        final l10n = context.localizations;
        final titleName = state.isGroupChat
            ? (state.activeGroup?.name.isNotEmpty == true ? state.activeGroup!.name : l10n.chatGroups)
            : (state.activePeer?.name.isNotEmpty == true ? state.activePeer!.name : l10n.chatUnknown);
        return Column(
          children: [
            Expanded(child: _messages(context, state, cubit, titleName)),
            if (state.replyTo != null || state.editingId != null) _composeBanner(context, state, cubit),
            if (state.pendingMedia.isNotEmpty) _pendingRow(state, cubit),
            if (state.pendingLocation != null) _locationPreview(context, state, cubit),
            if (state.isStopped) _stoppedBanner(context, state, cubit) else _composer(context, state, cubit),
          ],
        );
      },
    );
  }

  Widget _messages(BuildContext context, ChatState state, ChatCubit cubit, String peerName) {
    final l10n = context.localizations;
    if (state.messagesStatus == ChatSectionStatus.loading && state.messages.isEmpty) {
      return const _MessageShimmer();
    }
    if (state.messagesStatus == ChatSectionStatus.error && state.messages.isEmpty) {
      return ChatPlaceholder(
        icon: Icons.error_outline,
        iconColor: context.colorScheme.error,
        title: l10n.chatLoadMessagesFailed,
        message: l10n.chatTryAgain,
        actionLabel: l10n.retry,
        actionIcon: Icons.refresh,
        filledAction: false,
        onAction: cubit.retryMessages,
      );
    }
    if (state.messages.isEmpty) {
      return ChatPlaceholder(
        icon: Icons.chat_bubble_outline,
        iconColor: context.colorScheme.primary,
        title: l10n.chatNoMessages,
        message: l10n.chatStartWith(peerName),
      );
    }

    final messages = [...state.messages]
      ..sort((a, b) {
        final aTime = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        final bTime = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        return aTime.compareTo(bTime);
      });
    final items = <Widget>[];
    DateTime? previousDay;
    for (var index = 0; index < messages.length; index++) {
      final message = messages[index];
      final created = message.createdAt?.toLocal();
      final day = created == null ? null : DateTime(created.year, created.month, created.day);
      if (day != null && day != previousDay) {
        items.add(
          Padding(
            padding: const EdgeInsets.symmetric(vertical: Spacing.small),
            child: Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.xSmall),
                decoration: BoxDecoration(
                  color: context.colorScheme.surfaceContainerHighest,
                  borderRadius: ShapeBorderRadius.xxxLarge,
                ),
                child: Text(chatDateChip(message.createdAt, l10n), style: context.textTheme.labelSmall),
              ),
            ),
          ),
        );
        previousDay = day;
      }
      if (message.isSystem) {
        items.add(
          Padding(
            padding: const EdgeInsets.symmetric(vertical: Spacing.small, horizontal: Spacing.large),
            child: Center(
              child: Text(
                chatSystemEventText(message.systemEvent, message.text, cubit.myId, l10n),
                textAlign: TextAlign.center,
                style: context.textTheme.labelMedium?.copyWith(color: context.colorScheme.onSurfaceVariant),
              ),
            ),
          ),
        );
        continue;
      }
      final previous = index > 0 ? messages[index - 1] : null;
      final mine = message.from == cubit.myId;
      final firstFromSender = previous == null || previous.from != message.from || previous.isSystem;
      final senderName = state.isGroupChat && !mine && firstFromSender ? message.fromName.trim() : '';
      final key = _messageKeys.putIfAbsent(message.id, GlobalKey.new);
      items.add(
        Padding(
          padding: const EdgeInsets.only(bottom: Spacing.small),
          child: KeyedSubtree(
            key: key,
            child: ChatMessageBubble(
              message: message,
              mine: mine,
              highlighted: state.highlightedMessageId == message.id,
              imageBaseUrl: cubit.imageBaseUrl,
              senderName: senderName.isEmpty ? null : senderName,
              onReplyTap: cubit.focusMessage,
              onLongPress: () => _messageMenu(context, cubit, message),
            ),
          ),
        ),
      );
    }

    return ListView(
      reverse: true,
      controller: _scrollController,
      padding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.medium, Spacing.medium, Spacing.small),
      children: items.reversed.toList(),
    );
  }

  Widget _composeBanner(BuildContext context, ChatState state, ChatCubit cubit) {
    final l10n = context.localizations;
    final editing = state.editingId != null;
    final label = editing ? l10n.edit : l10n.chatReply;
    final preview = editing ? cubit.messageController.text : (state.replyTo?.text ?? '');
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    return Container(
      margin: const EdgeInsets.fromLTRB(12, 0, 12, 6),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest,
        borderRadius: ShapeBorderRadius.medium,
        border: Border(left: BorderSide(color: colorScheme.primary, width: 3)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: textTheme.labelMedium?.copyWith(color: colorScheme.primary, fontWeight: FontWeight.w700),
                ),
                Text(preview, maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.bodySmall),
              ],
            ),
          ),
          IconButton(onPressed: cubit.cancelComposeExtra, icon: const Icon(Icons.close, size: 18)),
        ],
      ),
    );
  }

  Widget _locationPreview(BuildContext context, ChatState state, ChatCubit cubit) {
    final location = state.pendingLocation;
    if (location == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
      child: Stack(
        children: [
          GestureDetector(
            onTap: () => ChatLocationMapView.open(
              context,
              latitude: location.latitude,
              longitude: location.longitude,
              address: location.address,
            ),
            child: ChatLocationPreview(
              latitude: location.latitude,
              longitude: location.longitude,
              height: 120,
              onTap: () => ChatLocationMapView.open(
                context,
                latitude: location.latitude,
                longitude: location.longitude,
                address: location.address,
              ),
            ),
          ),
          Positioned(
            top: 6,
            right: 6,
            child: Material(
              color: context.colorScheme.primary,
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: cubit.clearPendingLocation,
                child: Padding(
                  padding: const EdgeInsets.all(4),
                  child: Icon(Icons.close, size: 16, color: context.colorScheme.onPrimary),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _pendingRow(ChatState state, ChatCubit cubit) {
    return SizedBox(
      height: 72,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        itemCount: state.pendingMedia.length,
        separatorBuilder: (context, index) => const Gap(8),
        itemBuilder: (context, index) {
          final item = state.pendingMedia[index];
          return Stack(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: item.kind == 'image'
                    ? Image.file(
                        File(item.localPath),
                        width: 64,
                        height: 64,
                        fit: BoxFit.cover,
                        errorBuilder: (context, error, stackTrace) => Container(
                          width: 64,
                          height: 64,
                          color: context.colorScheme.surfaceContainerHigh,
                          alignment: Alignment.center,
                          child: Icon(Icons.image_outlined, color: context.colorScheme.primary),
                        ),
                      )
                    : Container(
                        width: 64,
                        height: 64,
                        color: context.colorScheme.surfaceContainerHigh,
                        alignment: Alignment.center,
                        child: Icon(_pendingIcon(item.kind), color: context.colorScheme.primary),
                      ),
              ),
              Positioned(
                right: 0,
                top: 0,
                child: GestureDetector(
                  onTap: () => cubit.removePending(index),
                  child: CircleAvatar(
                    radius: 9,
                    backgroundColor: context.colorScheme.onSurface.applyOpacity(0.7),
                    child: Icon(Icons.close, size: 12, color: context.colorScheme.surface),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _stoppedBanner(BuildContext context, ChatState state, ChatCubit cubit) {
    final text = chatStoppedMessage(
      stopReason: state.stopReason,
      myUserType: cubit.myUserType,
      peerUserType: state.activePeer?.userType,
      l10n: context.localizations,
    );
    final colorScheme = context.colorScheme;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(12, 4, 12, 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: colorScheme.error.applyOpacity(0.1), borderRadius: ShapeBorderRadius.medium),
      child: Text(text, style: context.textTheme.bodySmall?.copyWith(color: colorScheme.error)),
    );
  }

  Widget _composer(BuildContext context, ChatState state, ChatCubit cubit) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final canSend = !state.uploading && (state.activePeer != null || state.isGroupChat);
    return Material(
      color: colorScheme.surface,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(4, 8, 8, 8),
          child: Row(
            children: [
              IconButton(
                onPressed: state.editingId != null || state.uploading ? null : () => _openAttachSheet(context, cubit),
                icon: Icon(Icons.attach_file, color: colorScheme.onSurfaceVariant),
              ),
              Expanded(
                child: TextField(
                  controller: cubit.messageController,
                  minLines: 1,
                  maxLines: 4,
                  style: context.textTheme.bodyMedium,
                  textInputAction: TextInputAction.newline,
                  decoration: InputDecoration(
                    hintText: l10n.chatWriteMessage,
                    filled: true,
                    fillColor: colorScheme.surfaceContainerHighest,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    border: const OutlineInputBorder(
                      borderRadius: ShapeBorderRadius.xxxLarge,
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
              ),
              const Gap(6),
              Material(
                color: colorScheme.primary,
                shape: const CircleBorder(),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: canSend ? cubit.send : null,
                  child: SizedBox(
                    width: 44,
                    height: 44,
                    child: state.uploading
                        ? Padding(
                            padding: const EdgeInsets.all(12),
                            child: CircularProgressIndicator(strokeWidth: 2, color: colorScheme.onPrimary),
                          )
                        : Icon(Icons.send, color: colorScheme.onPrimary, size: 20),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openAttachSheet(BuildContext context, ChatCubit cubit) async {
    final l10n = context.localizations;
    final action = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      backgroundColor: context.colorScheme.surfaceContainerHighest,
      builder: (sheetContext) {
        final bottom = MediaQuery.viewPaddingOf(sheetContext).bottom;
        return Padding(
          padding: EdgeInsets.only(top: Spacing.medium, bottom: Spacing.xxLarge + bottom),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(
                    child: _AttachOption(
                      icon: Icons.photo_outlined,
                      label: l10n.photosPermissionLabel,
                      onTap: () => Navigator.pop(sheetContext, 'photos'),
                    ),
                  ),
                  Expanded(
                    child: _AttachOption(
                      icon: Icons.videocam_outlined,
                      label: l10n.chatVideo,
                      onTap: () => Navigator.pop(sheetContext, 'video'),
                    ),
                  ),
                  Expanded(
                    child: _AttachOption(
                      icon: Icons.photo_camera_outlined,
                      label: l10n.camera,
                      onTap: () => Navigator.pop(sheetContext, 'camera'),
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.medium),
              Row(
                children: [
                  Expanded(
                    child: _AttachOption(
                      icon: Icons.picture_as_pdf_outlined,
                      label: l10n.chatPdf,
                      onTap: () => Navigator.pop(sheetContext, 'pdf'),
                    ),
                  ),
                  Expanded(
                    child: _AttachOption(
                      icon: Icons.description_outlined,
                      label: l10n.chatDocument,
                      onTap: () => Navigator.pop(sheetContext, 'document'),
                    ),
                  ),
                  Expanded(
                    child: _AttachOption(
                      icon: Icons.location_on_outlined,
                      label: l10n.location,
                      onTap: () => Navigator.pop(sheetContext, 'location'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
    if (!context.mounted || action == null) return;
    switch (action) {
      case 'photos':
        await cubit.pickPhotos();
      case 'video':
        await cubit.pickVideos();
      case 'camera':
        await cubit.pickFromCamera();
      case 'pdf':
        await cubit.pickPdfs();
      case 'document':
        await cubit.pickDocuments();
      case 'location':
        final picked = await ChatLocationPicker.open(context);
        if (picked != null && context.mounted) cubit.shareLocation(picked);
    }
  }

  IconData _pendingIcon(String kind) {
    switch (kind) {
      case 'video':
        return Icons.videocam_outlined;
      case 'pdf':
        return Icons.picture_as_pdf_outlined;
      case 'doc':
        return Icons.description_outlined;
      case 'audio':
        return Icons.audiotrack;
      default:
        return Icons.insert_drive_file_outlined;
    }
  }

  Future<void> _messageMenu(BuildContext context, ChatCubit cubit, ChatMessage message) async {
    if (message.isSystem) return;
    final l10n = context.localizations;
    final mine = message.from == cubit.myId;
    final canReply = !cubit.state.isStopped;
    final canEditMessage = mine && cubit.canEdit(message);
    if (!canReply && !canEditMessage && !mine) return;
    final action = await showModalBottomSheet<String>(
      context: context,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (canReply)
              ListTile(
                leading: const Icon(Icons.reply),
                title: Text(l10n.chatReply),
                onTap: () => Navigator.pop(context, 'reply'),
              ),
            if (canEditMessage)
              ListTile(
                leading: const Icon(Icons.edit_outlined),
                title: Text(l10n.edit),
                onTap: () => Navigator.pop(context, 'edit'),
              ),
            if (mine)
              ListTile(
                leading: Icon(Icons.delete_outline, color: context.colorScheme.error),
                title: Text(
                  l10n.delete,
                  style: context.textTheme.titleSmall?.copyWith(color: context.colorScheme.error),
                ),
                onTap: () => Navigator.pop(context, 'delete'),
              ),
          ],
        ),
      ),
    );
    if (!context.mounted || action == null) return;
    switch (action) {
      case 'reply':
        cubit.beginReply(message);
      case 'edit':
        cubit.beginEdit(message);
      case 'delete':
        cubit.deleteMessage(message.id);
    }
  }
}

class _AttachOption extends StatelessWidget {
  const _AttachOption({required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: ShapeBorderRadius.large,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(color: colorScheme.surfaceContainerHigh, shape: BoxShape.circle),
            child: Icon(icon, color: colorScheme.onSurface, size: 28),
          ),
          const Gap(Spacing.small),
          Text(label, textAlign: TextAlign.center, style: context.textTheme.labelMedium),
        ],
      ),
    );
  }
}

class _MessageShimmer extends StatelessWidget {
  const _MessageShimmer();

  @override
  Widget build(BuildContext context) {
    const bubbles = <({bool mine, double width, double height})>[
      (mine: true, width: 108, height: 42),
      (mine: true, width: 168, height: 58),
      (mine: false, width: 148, height: 42),
      (mine: true, width: 124, height: 42),
      (mine: false, width: 176, height: 58),
    ];
    return CommonShimmer(
      child: ListView(
        reverse: true,
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.medium, Spacing.medium, Spacing.small),
        children: [
          for (final bubble in bubbles)
            Align(
              alignment: bubble.mine ? Alignment.centerRight : Alignment.centerLeft,
              child: Container(
                width: bubble.width,
                height: bubble.height,
                margin: const EdgeInsets.only(bottom: Spacing.small),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.only(
                    topLeft: const Radius.circular(16),
                    topRight: const Radius.circular(16),
                    bottomLeft: Radius.circular(bubble.mine ? 16 : 4),
                    bottomRight: Radius.circular(bubble.mine ? 4 : 16),
                  ),
                ),
              ),
            ),
          const Align(
            child: Padding(
              padding: EdgeInsets.only(bottom: Spacing.small),
              child: SizedBox(
                width: 108,
                height: 22,
                child: DecoratedBox(
                  decoration: BoxDecoration(color: Colors.white, borderRadius: ShapeBorderRadius.xxxLarge),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
