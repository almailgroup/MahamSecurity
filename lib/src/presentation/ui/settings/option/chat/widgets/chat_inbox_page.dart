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
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_placeholders.dart';
import 'package:security_saas/src/utils/enum.dart';

class ChatInboxPage extends StatelessWidget {
  const ChatInboxPage({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<ChatCubit>();
    return BlocBuilder<ChatCubit, ChatState>(
      builder: (context, state) {
        final threads = cubit.visibleThreads();
        final hideAdminTabs =
            cubit.myUserType == UserType.guard.value || cubit.myUserType == UserType.siteSupervisor.value;
        if (state.inboxStatus == ChatSectionStatus.loading && state.threads.isEmpty) {
          return const _InboxShimmer();
        }
        if (state.inboxStatus == ChatSectionStatus.error && state.threads.isEmpty) {
          return ChatPlaceholder(
            icon: Icons.error_outline,
            iconColor: context.colorScheme.error,
            title: l10n.chatSomethingWrong,
            message: l10n.chatLoadConversationsFailed,
            actionLabel: l10n.retry,
            actionIcon: Icons.refresh,
            filledAction: false,
            onAction: cubit.loadInbox,
          );
        }
        if (state.threads.isEmpty) {
          return ChatPlaceholder(
            icon: Icons.chat_bubble_outline,
            iconColor: context.colorScheme.primary,
            title: l10n.chatNoConversations,
            message: l10n.chatNoConversationsHint,
            actionLabel: l10n.chatNew,
            onAction: cubit.openNewChat,
          );
        }
        return Column(
          children: [
            SizedBox(
              height: 52,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 8),
                children: [
                  _FilterChip(
                    label: l10n.all,
                    selected: state.filter == ChatInboxFilter.all,
                    onTap: () => cubit.setFilter(ChatInboxFilter.all),
                  ),
                  _FilterChip(
                    label: l10n.chatUnread,
                    count: state.unreadTotal,
                    selected: state.filter == ChatInboxFilter.unread,
                    onTap: () => cubit.setFilter(ChatInboxFilter.unread),
                  ),
                  _FilterChip(
                    label: l10n.chatGroups,
                    selected: state.filter == ChatInboxFilter.groups,
                    onTap: () => cubit.setFilter(ChatInboxFilter.groups),
                  ),
                  _FilterChip(
                    label: l10n.employee,
                    selected: state.filter == ChatInboxFilter.employee,
                    onTap: () => cubit.setFilter(ChatInboxFilter.employee),
                  ),
                  _FilterChip(
                    label: l10n.supervisor,
                    selected: state.filter == ChatInboxFilter.supervisor,
                    onTap: () => cubit.setFilter(ChatInboxFilter.supervisor),
                  ),
                  _FilterChip(
                    label: l10n.sitesManagement,
                    selected: state.filter == ChatInboxFilter.management,
                    onTap: () => cubit.setFilter(ChatInboxFilter.management),
                  ),
                  if (!hideAdminTabs) ...[
                    _FilterChip(
                      label: l10n.admin,
                      selected: state.filter == ChatInboxFilter.admin,
                      onTap: () => cubit.setFilter(ChatInboxFilter.admin),
                    ),
                    _FilterChip(
                      label: l10n.subAdmin,
                      selected: state.filter == ChatInboxFilter.subAdmin,
                      onTap: () => cubit.setFilter(ChatInboxFilter.subAdmin),
                    ),
                  ],
                ],
              ),
            ),
            Expanded(
              child: threads.isEmpty
                  ? ChatPlaceholder(
                      icon: state.filter == ChatInboxFilter.groups ? Icons.groups_outlined : Icons.search_off,
                      iconColor: context.colorScheme.onSurfaceVariant,
                      title: state.filter == ChatInboxFilter.groups ? l10n.chatNoGroups : l10n.chatNoConversations,
                      message: state.filter == ChatInboxFilter.groups ? l10n.chatNoGroupsHint : l10n.chatNoMatches,
                      actionLabel: state.filter == ChatInboxFilter.groups && cubit.canCreateGroup
                          ? l10n.chatCreateGroup
                          : null,
                      onAction: state.filter == ChatInboxFilter.groups && cubit.canCreateGroup
                          ? cubit.openCreateGroup
                          : null,
                    )
                  : NotificationListener<ScrollNotification>(
                      onNotification: (notification) {
                        final metrics = notification.metrics;
                        if (metrics.maxScrollExtent <= 0 || metrics.pixels >= metrics.maxScrollExtent - 240) {
                          cubit.loadMoreInbox();
                        }
                        return false;
                      },
                      child: ListView.separated(
                        padding: const EdgeInsets.only(bottom: Spacing.large),
                        itemCount: threads.length + (state.inboxLoadingMore ? 1 : 0),
                        separatorBuilder: (context, index) =>
                            Divider(height: 1, indent: 76, color: context.colorScheme.outlineVariant),
                        itemBuilder: (context, index) {
                          if (index >= threads.length) {
                            return const CommonShimmer(child: _InboxShimmerTile());
                          }
                          final thread = threads[index];
                          return _ThreadTile(
                            thread: thread,
                            myId: cubit.myId,
                            myUserType: cubit.myUserType,
                            imageBaseUrl: cubit.imageBaseUrl,
                          );
                        },
                      ),
                    ),
            ),
          ],
        );
      },
    );
  }
}

class _InboxShimmer extends StatelessWidget {
  const _InboxShimmer();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 52,
          child: CommonShimmer(
            child: ListView(
              scrollDirection: Axis.horizontal,
              physics: const NeverScrollableScrollPhysics(),
              padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 8),
              children: [
                for (final width in [52.0, 78.0, 74.0, 88.0, 108.0])
                  Padding(
                    padding: const EdgeInsetsDirectional.only(end: Spacing.small),
                    child: Container(
                      width: width,
                      decoration: const BoxDecoration(color: Colors.white, borderRadius: ShapeBorderRadius.xxxLarge),
                    ),
                  ),
              ],
            ),
          ),
        ),
        Expanded(
          child: CommonShimmer(
            child: ListView.separated(
              physics: const NeverScrollableScrollPhysics(),
              itemCount: 8,
              separatorBuilder: (context, index) =>
                  Divider(height: 1, indent: 76, color: context.colorScheme.outlineVariant),
              itemBuilder: (context, index) =>
                  _InboxShimmerTile(nameWidth: 120 + (index % 3) * 28, subtitleWidth: 160 + (index % 4) * 18),
            ),
          ),
        ),
      ],
    );
  }
}

class _InboxShimmerTile extends StatelessWidget {
  const _InboxShimmerTile({this.nameWidth = 140, this.subtitleWidth = 190});

  final double nameWidth;
  final double subtitleWidth;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
      child: Row(
        children: [
          const SizedBox(
            width: 48,
            height: 48,
            child: DecoratedBox(
              decoration: BoxDecoration(color: Colors.white, shape: BoxShape.circle),
            ),
          ),
          const Gap(Spacing.medium),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: nameWidth,
                  height: 14,
                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(6)),
                ),
                const Gap(8),
                Container(
                  width: subtitleWidth,
                  height: 12,
                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(6)),
                ),
              ],
            ),
          ),
          const Gap(Spacing.small),
          Container(
            width: 48,
            height: 12,
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(6)),
          ),
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({required this.label, required this.selected, required this.onTap, this.count = 0});

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final int count;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final background = selected ? colorScheme.onSurface : colorScheme.surfaceContainerHighest;
    final foreground = selected ? colorScheme.surfaceContainerHighest : colorScheme.onSurface;
    return Padding(
      padding: const EdgeInsetsDirectional.only(end: Spacing.small),
      child: Material(
        color: background,
        borderRadius: ShapeBorderRadius.xxxLarge,
        child: InkWell(
          onTap: onTap,
          borderRadius: ShapeBorderRadius.xxxLarge,
          splashFactory: NoSplash.splashFactory,
          highlightColor: Colors.transparent,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.medium),
            child: Row(
              children: [
                Text(
                  label,
                  style: textTheme.labelLarge?.copyWith(color: foreground, fontWeight: FontWeight.w600),
                ),
                if (count > 0) ...[
                  const Gap(Spacing.small),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 1),
                    decoration: BoxDecoration(color: colorScheme.error, borderRadius: ShapeBorderRadius.medium),
                    child: Text(
                      count > 99 ? '99+' : '$count',
                      style: textTheme.labelSmall?.copyWith(color: colorScheme.onError, fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ThreadTile extends StatelessWidget {
  const _ThreadTile({required this.thread, required this.myId, required this.myUserType, required this.imageBaseUrl});

  final ChatThread thread;
  final String myId;
  final int? myUserType;
  final String imageBaseUrl;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final group = thread.group;
    final peer = thread.peer;
    final name = thread.isGroup
        ? ((group?.name.isNotEmpty ?? false) ? group!.name : l10n.chatGroups)
        : ((peer?.name.isNotEmpty ?? false) ? peer!.name : l10n.chatUnknown);
    final role = thread.isGroup
        ? l10n.chatGroupMemberCount(group?.memberCount ?? 0)
        : chatRoleLabel(peer?.userType, l10n);
    final imagePath = thread.isGroup ? group?.image : peer?.profileImage;
    final preview = chatThreadPreview(thread, myUserType, myId, l10n).trim();
    final time = chatTimeLabel(thread.lastMessage?.createdAt ?? thread.updatedAt, l10n);
    final unread = thread.unreadCount > 0;
    final subtitle = [if (role.isNotEmpty) role, if (preview.isNotEmpty) preview].join(' · ');
    return InkWell(
      onTap: () => context.read<ChatCubit>().openThread(thread),
      splashFactory: NoSplash.splashFactory,
      highlightColor: Colors.transparent,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
        child: Row(
          children: [
            ChatAvatar(imageUrl: chatMediaUrl(imageBaseUrl, imagePath), name: name, size: 48),
            const Gap(Spacing.medium),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.titleSmall?.copyWith(fontWeight: unread ? FontWeight.w700 : FontWeight.w600),
                  ),
                  if (subtitle.isNotEmpty) ...[
                    const Gap(2),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodySmall?.copyWith(
                        color: thread.isStopped && !thread.isGroup
                            ? colorScheme.error
                            : unread
                            ? colorScheme.onSurface
                            : colorScheme.onSurfaceVariant,
                        fontWeight: unread ? FontWeight.w600 : FontWeight.w400,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const Gap(Spacing.small),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  time,
                  style: textTheme.labelSmall?.copyWith(
                    color: unread ? colorScheme.onSurface : colorScheme.onSurfaceVariant,
                    fontWeight: unread ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
                if (unread) ...[
                  const Gap(Spacing.small),
                  Container(
                    constraints: const BoxConstraints(minWidth: 22, minHeight: 22),
                    padding: const EdgeInsets.symmetric(horizontal: 6),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: colorScheme.error, borderRadius: ShapeBorderRadius.xxxLarge),
                    child: Text(
                      thread.unreadCount > 99 ? '99+' : '${thread.unreadCount}',
                      style: textTheme.labelSmall?.copyWith(color: colorScheme.onError, fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}
