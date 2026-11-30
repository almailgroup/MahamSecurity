import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_format.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_placeholders.dart';
import 'package:security_saas/src/utils/enum.dart';

class ChatCreateGroupPage extends StatefulWidget {
  const ChatCreateGroupPage({super.key});

  @override
  State<ChatCreateGroupPage> createState() => _ChatCreateGroupPageState();
}

class _ChatCreateGroupPageState extends State<ChatCreateGroupPage> {
  final TextEditingController _searchController = TextEditingController();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ChatCubit>();
    final l10n = context.localizations;
    return BlocBuilder<ChatCubit, ChatState>(
      builder: (context, state) {
        final contacts = cubit.visibleEligibleContacts();
        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.medium, Spacing.normal, Spacing.small),
              child: Column(
                children: [
                  TextField(
                    controller: cubit.groupNameController,
                    maxLength: ChatCubit.groupNameMax,
                    decoration: InputDecoration(
                      hintText: l10n.chatGroupName,
                      counterText: '',
                      errorText: _groupErrorText(l10n, state.groupNameError),
                    ),
                  ),
                  const Gap(Spacing.small),
                  TextField(
                    controller: cubit.groupDescriptionController,
                    maxLength: ChatCubit.groupDescriptionMax,
                    minLines: 2,
                    maxLines: 3,
                    decoration: InputDecoration(hintText: l10n.chatGroupDescription, counterText: ''),
                  ),
                  const Gap(Spacing.medium),
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: Text(
                      state.selectedMemberIds.isEmpty
                          ? l10n.chatSelectMembers
                          : '${l10n.chatSelectMembers} (${state.selectedMemberIds.length})',
                      style: context.textTheme.titleSmall,
                    ),
                  ),
                  if (state.groupMembersError != null)
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Padding(
                        padding: const EdgeInsets.only(top: 4),
                        child: Text(
                          _groupErrorText(l10n, state.groupMembersError) ?? '',
                          style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                        ),
                      ),
                    ),
                  const Gap(Spacing.small),
                  TextField(
                    controller: _searchController,
                    onChanged: cubit.onEligibleSearchChanged,
                    decoration: InputDecoration(
                      hintText: l10n.chatSearchMembers,
                      prefixIcon: Icon(Icons.search, color: context.colorScheme.onSurfaceVariant),
                      filled: true,
                      fillColor: context.colorScheme.surfaceContainerHighest,
                      contentPadding: EdgeInsets.zero,
                      border: const OutlineInputBorder(
                        borderRadius: ShapeBorderRadius.xxxLarge,
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(child: _memberList(context, state, contacts, l10n, cubit)),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.small, Spacing.normal, Spacing.medium),
                child: SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: state.submittingGroup ? null : cubit.submitCreateGroup,
                    style: ElevatedButtonPrimaryStyle(context),
                    child: state.submittingGroup
                        ? SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2, color: context.colorScheme.onPrimary),
                          )
                        : Text(l10n.chatCreateGroup),
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class ChatAddMembersPage extends StatefulWidget {
  const ChatAddMembersPage({super.key});

  @override
  State<ChatAddMembersPage> createState() => _ChatAddMembersPageState();
}

class _ChatAddMembersPageState extends State<ChatAddMembersPage> {
  final TextEditingController _searchController = TextEditingController();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ChatCubit>();
    final l10n = context.localizations;
    return BlocBuilder<ChatCubit, ChatState>(
      builder: (context, state) {
        final contacts = cubit.visibleEligibleContacts();
        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.medium, Spacing.normal, Spacing.small),
              child: TextField(
                controller: _searchController,
                onChanged: cubit.onEligibleSearchChanged,
                decoration: InputDecoration(
                  hintText: l10n.chatSearchMembers,
                  prefixIcon: Icon(Icons.search, color: context.colorScheme.onSurfaceVariant),
                  filled: true,
                  fillColor: context.colorScheme.surfaceContainerHighest,
                  contentPadding: EdgeInsets.zero,
                  border: const OutlineInputBorder(
                    borderRadius: ShapeBorderRadius.xxxLarge,
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
            ),
            if (state.groupMembersError != null)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    _groupErrorText(l10n, state.groupMembersError) ?? '',
                    style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                  ),
                ),
              ),
            Expanded(child: _memberList(context, state, contacts, l10n, cubit)),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.small, Spacing.normal, Spacing.medium),
                child: SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: state.submittingGroup ? null : cubit.submitAddMembers,
                    style: ElevatedButtonPrimaryStyle(context),
                    child: Text(l10n.chatGroupAddMembers),
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class ChatGroupMembersPage extends StatelessWidget {
  const ChatGroupMembersPage({super.key});

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ChatCubit>();
    final l10n = context.localizations;
    return BlocBuilder<ChatCubit, ChatState>(
      builder: (context, state) {
        final group = state.activeGroup;
        if (state.groupMembersStatus == ChatSectionStatus.loading && state.groupMembers.isEmpty) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state.groupMembersStatus == ChatSectionStatus.error && state.groupMembers.isEmpty) {
          return ChatPlaceholder(
            icon: Icons.error_outline,
            iconColor: context.colorScheme.error,
            title: l10n.chatSomethingWrong,
            message: l10n.chatTryAgain,
            actionLabel: l10n.retry,
            actionIcon: Icons.refresh,
            filledAction: false,
            onAction: cubit.openGroupMembers,
          );
        }
        final description = (group?.description ?? '').trim();
        final memberCount = group?.memberCount ?? state.groupMembers.length;
        final colorScheme = context.colorScheme;
        final cardColor = _groupCardColor(context);
        return ListView(
          padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.large, Spacing.normal, Spacing.xxLarge),
          children: [
            Column(
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    DecoratedBox(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: cardColor, width: 3),
                      ),
                      child: ChatAvatar(
                        imageUrl: chatMediaUrl(cubit.imageBaseUrl, group?.image),
                        name: group?.name,
                        size: 92,
                      ),
                    ),
                    if (state.isGroupAdmin)
                      PositionedDirectional(
                        end: 0,
                        bottom: 0,
                        child: Material(
                          color: cardColor,
                          elevation: 2,
                          shadowColor: Colors.black26,
                          shape: const CircleBorder(),
                          child: InkWell(
                            customBorder: const CircleBorder(),
                            onTap: cubit.openEditGroup,
                            child: Padding(
                              padding: const EdgeInsets.all(7),
                              child: Icon(Icons.edit_outlined, size: 16, color: colorScheme.onSurface),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const Gap(Spacing.medium),
                Text(
                  group?.name.isNotEmpty == true ? group!.name : l10n.chatUnknown,
                  textAlign: TextAlign.center,
                  style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
                ),
                const Gap(Spacing.xSmall),
                Text(
                  l10n.chatGroupMemberCount(memberCount),
                  style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                ),
              ],
            ),
            const Gap(Spacing.large),
            _GroupInfoCard(
              onTap: state.isGroupAdmin ? cubit.openEditGroup : null,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Text(
                      description.isEmpty ? l10n.chatGroupNoDescription : description,
                      style: context.textTheme.bodyMedium?.copyWith(
                        color: description.isEmpty ? colorScheme.onSurfaceVariant : colorScheme.onSurface,
                        height: 1.4,
                      ),
                    ),
                  ),
                  if (state.isGroupAdmin) ...[
                    const Gap(Spacing.small),
                    Icon(Icons.edit_outlined, size: 18, color: colorScheme.onSurfaceVariant),
                  ],
                ],
              ),
            ),
            const Gap(Spacing.large),
            Padding(
              padding: const EdgeInsetsDirectional.only(start: Spacing.xSmall, bottom: Spacing.small),
              child: Text(
                l10n.chatGroupMembers,
                style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
              ),
            ),
            _GroupInfoCard(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  if (state.isGroupAdmin)
                    InkWell(
                      onTap: cubit.openAddMembers,
                      child: Padding(
                        padding: const EdgeInsetsDirectional.fromSTEB(
                          Spacing.normal,
                          Spacing.medium,
                          Spacing.medium,
                          Spacing.medium,
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 44,
                              height: 44,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(color: colorScheme.primary, shape: BoxShape.circle),
                              child: Icon(Icons.person_add_alt_1, size: 22, color: colorScheme.onPrimary),
                            ),
                            const Gap(Spacing.medium),
                            Expanded(
                              child: Text(
                                l10n.chatGroupAddMembers,
                                style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                              ),
                            ),
                            Icon(Icons.chevron_right, color: colorScheme.onSurfaceVariant),
                          ],
                        ),
                      ),
                    ),
                  for (var i = 0; i < state.groupMembers.length; i++) ...[
                    if (i > 0 || state.isGroupAdmin)
                      Divider(height: 1, indent: 72, endIndent: Spacing.normal, color: colorScheme.outlineVariant),
                    _MemberTile(
                      member: state.groupMembers[i],
                      imageBaseUrl: cubit.imageBaseUrl,
                      isCreator: state.groupMembers[i].isAdmin || state.groupMembers[i].id == group?.createdBy,
                      isMe: state.groupMembers[i].id == cubit.myId,
                      canRemove:
                          state.isGroupAdmin &&
                          state.groupMembers[i].id != cubit.myId &&
                          state.groupMembers[i].id != group?.createdBy,
                    ),
                  ],
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}

class ChatEditGroupPage extends StatelessWidget {
  const ChatEditGroupPage({super.key});

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ChatCubit>();
    final l10n = context.localizations;
    return BlocBuilder<ChatCubit, ChatState>(
      builder: (context, state) {
        final local = state.groupImageLocalPath;
        final remote = chatMediaUrl(cubit.imageBaseUrl, state.groupImagePath);
        return ListView(
          padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.large, Spacing.normal, Spacing.xxLarge),
          children: [
            Center(
              child: Stack(
                children: [
                  if (local != null && local.isNotEmpty)
                    ClipOval(child: Image.file(File(local), width: 96, height: 96, fit: BoxFit.cover))
                  else
                    ChatAvatar(imageUrl: remote, name: cubit.groupNameController.text, size: 96),
                  PositionedDirectional(
                    end: 0,
                    bottom: 0,
                    child: Material(
                      color: context.colorScheme.primary,
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: cubit.pickGroupImage,
                        child: Padding(
                          padding: const EdgeInsets.all(6),
                          child: Icon(Icons.camera_alt_outlined, size: 16, color: context.colorScheme.onPrimary),
                        ),
                      ),
                    ),
                  ),
                  if ((local != null && local.isNotEmpty) || (state.groupImagePath ?? '').isNotEmpty)
                    PositionedDirectional(
                      start: 0,
                      top: 0,
                      child: Material(
                        color: context.colorScheme.surfaceContainer,
                        elevation: 2,
                        shadowColor: Colors.black26,
                        shape: const CircleBorder(),
                        child: InkWell(
                          customBorder: const CircleBorder(),
                          onTap: cubit.clearGroupImage,
                          child: Padding(
                            padding: const EdgeInsets.all(6),
                            child: Icon(Icons.delete_outline, size: 16, color: context.colorScheme.error),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            if ((local != null && local.isNotEmpty) || (state.groupImagePath ?? '').isNotEmpty)
              TextButton(onPressed: cubit.clearGroupImage, child: Text(l10n.chatGroupRemovePhoto)),
            const Gap(Spacing.medium),
            TextField(
              controller: cubit.groupNameController,
              maxLength: ChatCubit.groupNameMax,
              decoration: InputDecoration(
                hintText: l10n.chatGroupName,
                counterText: '',
                errorText: _groupErrorText(l10n, state.groupNameError),
              ),
            ),
            const Gap(Spacing.small),
            TextField(
              controller: cubit.groupDescriptionController,
              maxLength: ChatCubit.groupDescriptionMax,
              minLines: 2,
              maxLines: 4,
              decoration: InputDecoration(hintText: l10n.chatGroupDescription, counterText: ''),
            ),
            const Gap(Spacing.xLarge),
            ElevatedButton(
              onPressed: state.submittingGroup ? null : cubit.submitEditGroup,
              style: ElevatedButtonPrimaryStyle(context),
              child: state.submittingGroup
                  ? SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: context.colorScheme.onPrimary),
                    )
                  : Text(l10n.save),
            ),
          ],
        );
      },
    );
  }
}

Color _groupCardColor(BuildContext context) {
  final colorScheme = context.colorScheme;
  return colorScheme.brightness == Brightness.dark ? colorScheme.surfaceContainerHigh : colorScheme.surfaceContainer;
}

class _GroupInfoCard extends StatelessWidget {
  const _GroupInfoCard({required this.child, this.padding = const EdgeInsets.all(Spacing.normal), this.onTap});

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: _groupCardColor(context),
      clipBehavior: Clip.antiAlias,
      borderRadius: ShapeBorderRadius.normal,
      child: InkWell(
        onTap: onTap,
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

class _MemberBadge extends StatelessWidget {
  const _MemberBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 3),
      decoration: BoxDecoration(
        color: context.colorScheme.onSurface.applyOpacity(0.08),
        borderRadius: ShapeBorderRadius.xxxLarge,
      ),
      child: Text(label, style: context.textTheme.labelSmall?.copyWith(fontWeight: FontWeight.w700)),
    );
  }
}

class _MemberTile extends StatelessWidget {
  const _MemberTile({
    required this.member,
    required this.imageBaseUrl,
    required this.isCreator,
    required this.isMe,
    required this.canRemove,
  });

  final ChatContact member;
  final String imageBaseUrl;
  final bool isCreator;
  final bool isMe;
  final bool canRemove;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final role = chatRoleLabel(member.userType, l10n);
    final contact = (member.email ?? '').trim();
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: isMe || member.id.isEmpty ? null : () => context.read<ChatCubit>().startWithContact(member),
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(Spacing.normal, Spacing.medium, Spacing.small, Spacing.medium),
        child: Row(
          children: [
            ChatAvatar(imageUrl: chatMediaUrl(imageBaseUrl, member.profileImage), name: member.name, size: 44),
            const Gap(Spacing.medium),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          member.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                        ),
                      ),
                      if (isMe) ...[const Gap(Spacing.small), _MemberBadge(label: l10n.chatYou)],
                    ],
                  ),
                  if (role.isNotEmpty) ...[
                    const Gap(2),
                    Text(
                      role,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                    ),
                  ],
                  if (contact.isNotEmpty) ...[
                    const Gap(2),
                    Text(
                      contact,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: context.textTheme.labelSmall?.copyWith(color: colorScheme.onSurfaceVariant),
                    ),
                  ],
                ],
              ),
            ),
            if (isCreator)
              Padding(
                padding: const EdgeInsetsDirectional.only(start: Spacing.small, end: Spacing.small),
                child: _MemberBadge(label: l10n.chatGroupAdmin),
              )
            else if (canRemove)
              TextButton(
                onPressed: () => _confirmRemove(context),
                style: TextButton.styleFrom(
                  foregroundColor: colorScheme.error,
                  visualDensity: VisualDensity.compact,
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.small),
                  minimumSize: const Size(0, 36),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: Text(l10n.remove),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _confirmRemove(BuildContext context) async {
    final l10n = context.localizations;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) {
        return CustomAlertDialog(
          icon: Container(
            width: 56,
            height: 56,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: context.colorScheme.error.applyOpacity(0.12), shape: BoxShape.circle),
            child: Icon(Icons.person_remove_outlined, color: context.colorScheme.error),
          ),
          title: l10n.chatGroupRemoveTitle,
          description: l10n.chatGroupRemoveConfirm(member.name),
          action: Row(
            children: [
              Expanded(
                child: OutlinedButton(onPressed: () => Navigator.pop(context, false), child: Text(l10n.cancel)),
              ),
              const SizedBox(width: Spacing.medium),
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: context.colorScheme.error,
                    foregroundColor: context.colorScheme.onError,
                  ),
                  onPressed: () => Navigator.pop(context, true),
                  child: Text(l10n.remove),
                ),
              ),
            ],
          ),
        );
      },
    );
    if (confirmed == true && context.mounted) context.read<ChatCubit>().removeGroupMember(member.id);
  }
}

Widget _memberList(
  BuildContext context,
  ChatState state,
  List<ChatContact> contacts,
  AppLocalizations l10n,
  ChatCubit cubit,
) {
  if (state.eligibleStatus == ChatSectionStatus.loading && contacts.isEmpty) {
    return const Center(child: CircularProgressIndicator());
  }
  if (state.eligibleStatus == ChatSectionStatus.error && contacts.isEmpty) {
    return ChatPlaceholder(
      icon: Icons.error_outline,
      iconColor: context.colorScheme.error,
      title: l10n.chatSomethingWrong,
      message: l10n.chatLoadRecipientsFailed,
      actionLabel: l10n.retry,
      actionIcon: Icons.refresh,
      filledAction: false,
      onAction: () => cubit.loadEligibleContacts(state.eligibleQuery),
    );
  }
  if (contacts.isEmpty) {
    return ChatPlaceholder(
      icon: Icons.person_search_outlined,
      iconColor: context.colorScheme.primary,
      title: l10n.chatNoPeople,
      message: l10n.chatNoPeopleHint,
    );
  }
  final groups = <UserType, List<ChatContact>>{};
  for (final contact in contacts) {
    final type = UserType.fromValue(contact.userType);
    if (type == null) continue;
    groups.putIfAbsent(type, () => []).add(contact);
  }
  final sections = chatContactGroupOrder.where((type) => (groups[type] ?? []).isNotEmpty).toList();
  return NotificationListener<ScrollNotification>(
    onNotification: (notification) {
      final metrics = notification.metrics;
      if (metrics.maxScrollExtent <= 0 || metrics.pixels >= metrics.maxScrollExtent - 240) {
        cubit.loadMoreEligibleContacts();
      }
      return false;
    },
    child: ListView(
      padding: const EdgeInsets.only(bottom: Spacing.large),
      children: [
        for (final type in sections) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.medium, Spacing.normal, Spacing.xSmall),
            child: Text(chatGroupTitle(type, l10n), style: context.textTheme.labelLarge),
          ),
          for (final contact in groups[type]!)
            ListTile(
              onTap: () => cubit.toggleMember(contact.id),
              leading: ChatAvatar(
                imageUrl: chatMediaUrl(cubit.imageBaseUrl, contact.profileImage),
                name: contact.name,
                size: 42,
              ),
              title: Text(contact.name, maxLines: 1, overflow: TextOverflow.ellipsis),
              subtitle: Text(
                [
                  if ((contact.siteManagementName ?? '').trim().isNotEmpty) contact.siteManagementName!.trim(),
                  if ((contact.email ?? '').isNotEmpty) contact.email!,
                ].join(' · '),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              trailing: Icon(
                state.selectedMemberIds.contains(contact.id) ? Icons.check_circle : Icons.circle_outlined,
                color: state.selectedMemberIds.contains(contact.id)
                    ? context.colorScheme.primary
                    : context.colorScheme.onSurfaceVariant,
              ),
            ),
        ],
        if (state.eligibleLoadingMore)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: Spacing.medium),
            child: Center(child: CircularProgressIndicator()),
          ),
      ],
    ),
  );
}

String? _groupErrorText(AppLocalizations l10n, String? code) {
  return switch (code) {
    'group_name_required' => l10n.chatGroupNameRequired,
    'group_name_min' => l10n.chatGroupNameMin,
    'group_name_max' => l10n.chatGroupNameMax,
    'group_description_max' => l10n.chatGroupDescriptionMax,
    'group_min_members' => l10n.chatGroupMinMembers,
    _ => null,
  };
}
