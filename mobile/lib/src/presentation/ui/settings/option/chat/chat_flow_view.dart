import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_format.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_contacts_page.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_conversation_page.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_group_pages.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_inbox_page.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_placeholders.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';

class ChatFlowView extends StatelessWidget {
  const ChatFlowView({super.key, this.initialCommonId, this.initialSenderId});

  final String? initialCommonId;
  final String? initialSenderId;

  @override
  Widget build(BuildContext context) {
    final user = context.read<UserProfileBloc>().state.data;
    final stored = DependencyHelper.instance.get<LocalStorageService>().userData;
    final profile = user ?? stored;
    return BlocProvider(
      create: (context) => ChatCubit(
        socketClientService: DependencyHelper.instance.get(),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        myId: profile?.id ?? '',
        myUserType: profile?.userType,
        imageBaseUrl: DependencyHelper.instance.get<AppEnvironment>().imageBaseUrl,
        initialCommonId: initialCommonId,
        initialSenderId: initialSenderId,
      )..start(),
      child: const _ChatFlowBody(),
    );
  }
}

class _ChatFlowBody extends StatefulWidget {
  const _ChatFlowBody();

  @override
  State<_ChatFlowBody> createState() => _ChatFlowBodyState();
}

class _ChatFlowBodyState extends State<_ChatFlowBody> {
  final TextEditingController _inboxSearchController = TextEditingController();
  final TextEditingController _contactSearchController = TextEditingController();
  bool _searchingInbox = false;
  int _shownToastTick = 0;

  @override
  void dispose() {
    _inboxSearchController.dispose();
    _contactSearchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ChatCubit>();
    return BlocConsumer<ChatCubit, ChatState>(
      listenWhen: (previous, current) => previous.toastTick != current.toastTick || previous.pane != current.pane,
      listener: (context, state) {
        if (state.pane != ChatPane.inbox && _searchingInbox) {
          setState(() => _searchingInbox = false);
        }
        if (state.pane != ChatPane.contacts && _contactSearchController.text.isNotEmpty) {
          _contactSearchController.clear();
        }
        if (_shownToastTick == state.toastTick) return;
        _shownToastTick = state.toastTick;
        final toast = state.toastMessage;
        if (toast == null || toast.isEmpty) return;
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_toastText(context, toast))));
      },
      builder: (context, state) {
        final l10n = context.localizations;
        return PopScope(
          canPop: state.pane == ChatPane.inbox,
          onPopInvokedWithResult: (didPop, result) {
            if (!didPop) cubit.back();
          },
          child: Scaffold(
            appBar: CustomAppBar(
              centerTitle: state.pane != ChatPane.thread,
              foregroundColor: context.colorScheme.onSurface,
              onPressed: () => _back(context, state),
              titleWidget: _title(context, state, l10n),
              action: _actions(context, state),
            ),
            body: switch (state.pane) {
              ChatPane.inbox => const ChatInboxPage(),
              ChatPane.contacts => ChatContactsPage(searchController: _contactSearchController),
              ChatPane.thread => const ChatConversationPage(),
              ChatPane.createGroup => const ChatCreateGroupPage(),
              ChatPane.groupMembers => const ChatGroupMembersPage(),
              ChatPane.addMembers => const ChatAddMembersPage(),
              ChatPane.editGroup => const ChatEditGroupPage(),
            },
          ),
        );
      },
    );
  }

  Widget _title(BuildContext context, ChatState state, AppLocalizations l10n) {
    final textTheme = context.textTheme;
    if (state.pane == ChatPane.contacts) {
      return Text(l10n.chatNew, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600));
    }
    if (state.pane == ChatPane.createGroup) {
      return Text(l10n.chatCreateGroup, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600));
    }
    if (state.pane == ChatPane.addMembers) {
      return Text(l10n.chatGroupAddMembers, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600));
    }
    if (state.pane == ChatPane.groupMembers) {
      return Text(l10n.chatGroupInfo, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600));
    }
    if (state.pane == ChatPane.editGroup) {
      return Text(l10n.chatGroupEdit, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600));
    }
    if (state.pane == ChatPane.thread) {
      final cubit = context.read<ChatCubit>();
      if (state.isGroupChat) {
        final group = state.activeGroup;
        final name = group?.name.isNotEmpty == true ? group!.name : l10n.chatGroups;
        final count = group?.memberCount ?? 0;
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: cubit.openGroupMembers,
          child: Row(
            children: [
              ChatAvatar(imageUrl: chatMediaUrl(cubit.imageBaseUrl, group?.image), name: name, size: 36),
              const SizedBox(width: Spacing.small),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.titleSmall),
                    Text(l10n.chatGroupMemberCount(count), maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.labelSmall),
                  ],
                ),
              ),
            ],
          ),
        );
      }
      final peer = state.activePeer;
      final name = peer?.name.isNotEmpty == true ? peer!.name : l10n.chatUnknown;
      final role = chatRoleLabel(peer?.userType, l10n);
      return Row(
        children: [
          ChatAvatar(imageUrl: chatMediaUrl(context.read<ChatCubit>().imageBaseUrl, peer?.profileImage), name: name, size: 36),
          const SizedBox(width: Spacing.small),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.titleSmall),
                if (role.isNotEmpty)
                  Text(role, maxLines: 1, overflow: TextOverflow.ellipsis, style: textTheme.labelSmall),
              ],
            ),
          ),
        ],
      );
    }
    if (_searchingInbox) {
      return TextField(
        controller: _inboxSearchController,
        autofocus: true,
        style: textTheme.bodyMedium,
        cursorColor: context.colorScheme.primary,
        onChanged: context.read<ChatCubit>().setInboxQuery,
        decoration: InputDecoration(
          hintText: l10n.chatSearchConversations,
          hintStyle: textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurfaceVariant),
          border: InputBorder.none,
          isDense: true,
        ),
      );
    }
    return Text(l10n.chat, style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600));
  }

  List<Widget> _actions(BuildContext context, ChatState state) {
    final cubit = context.read<ChatCubit>();
    if (state.pane == ChatPane.thread) {
      final groupChat = state.isGroupChat;
      return [
        PopupMenuButton<String>(
          icon: Icon(Icons.more_horiz, color: context.colorScheme.onSurface),
          color: context.colorScheme.surfaceContainerHighest,
          onSelected: (value) => _onMenu(context, value),
          itemBuilder: (context) {
            final l10n = context.localizations;
            final error = context.colorScheme.error;
            if (groupChat) {
              return [
                PopupMenuItem(value: 'members', child: _MenuRow(icon: Icons.groups_outlined, label: l10n.chatGroupMembers)),
                if (state.isGroupAdmin)
                  PopupMenuItem(value: 'edit-group', child: _MenuRow(icon: Icons.edit_outlined, label: l10n.chatGroupEdit)),
                if (state.messages.isNotEmpty)
                  PopupMenuItem(
                    value: 'clear',
                    child: _MenuRow(icon: Icons.delete_outline, label: l10n.chatClear, color: error),
                  ),
                if (state.isGroupAdmin)
                  PopupMenuItem(
                    value: 'delete-group',
                    child: _MenuRow(icon: Icons.delete_forever_outlined, label: l10n.chatGroupDelete, color: error),
                  )
                else
                  PopupMenuItem(
                    value: 'leave-group',
                    child: _MenuRow(icon: Icons.logout, label: l10n.chatGroupLeave, color: error),
                  ),
              ];
            }
            return [
              PopupMenuItem(value: 'profile', child: _MenuRow(icon: Icons.person_outline, label: l10n.chatViewProfile)),
              if (state.messages.isNotEmpty)
                PopupMenuItem(
                  value: 'clear',
                  child: _MenuRow(icon: Icons.delete_outline, label: l10n.chatClear, color: error),
                ),
              PopupMenuItem(
                value: 'delete',
                child: _MenuRow(icon: Icons.delete_forever_outlined, label: l10n.chatDelete, color: error),
              ),
            ];
          },
        ),
      ];
    }
    if (state.pane == ChatPane.contacts ||
        state.pane == ChatPane.createGroup ||
        state.pane == ChatPane.groupMembers ||
        state.pane == ChatPane.addMembers ||
        state.pane == ChatPane.editGroup) {
      return const [];
    }
    final l10n = context.localizations;
    return [
      IconButton(
        tooltip: _searchingInbox ? l10n.cancel : l10n.search,
        onPressed: () => setState(() {
          _searchingInbox = !_searchingInbox;
          if (!_searchingInbox) {
            _inboxSearchController.clear();
            cubit.setInboxQuery('');
          }
        }),
        icon: Icon(_searchingInbox ? Icons.close : Icons.search, color: context.colorScheme.onSurface),
      ),
      if (cubit.canCreateGroup)
        PopupMenuButton<String>(
          tooltip: l10n.chatNew,
          icon: Icon(Icons.add, color: context.colorScheme.onSurface),
          color: context.colorScheme.surfaceContainerHighest,
          onSelected: (value) {
            if (value == 'group') {
              cubit.openCreateGroup();
              return;
            }
            cubit.openNewChat();
          },
          itemBuilder: (context) => [
            PopupMenuItem(value: 'chat', child: _MenuRow(icon: Icons.chat_outlined, label: l10n.chatNew)),
            PopupMenuItem(value: 'group', child: _MenuRow(icon: Icons.group_add_outlined, label: l10n.chatCreateGroup)),
          ],
        )
      else
        IconButton(
          tooltip: l10n.chatNew,
          onPressed: cubit.openNewChat,
          icon: Icon(Icons.add, color: context.colorScheme.onSurface),
        ),
    ];
  }

  void _back(BuildContext context, ChatState state) {
    if (state.pane == ChatPane.inbox) {
      context.pop();
      return;
    }
    context.read<ChatCubit>().back();
  }

  Future<void> _onMenu(BuildContext context, String value) async {
    final cubit = context.read<ChatCubit>();
    final l10n = context.localizations;
    switch (value) {
      case 'profile':
        _showProfile(context);
      case 'members':
        context.read<ChatCubit>().openGroupMembers();
      case 'edit-group':
        context.read<ChatCubit>().openEditGroup();
      case 'clear':
        final confirmed = await _confirm(context, title: l10n.chatClearTitle, message: l10n.chatClearConfirm);
        if (confirmed) cubit.clearChat();
      case 'delete':
        final confirmed = await _confirm(context, title: l10n.chatDeleteTitle, message: l10n.chatDeleteConfirm);
        if (confirmed) cubit.deleteConversation();
      case 'delete-group':
        final deleteConfirmed = await _confirm(context, title: l10n.chatGroupDeleteTitle, message: l10n.chatGroupDeleteConfirm);
        if (deleteConfirmed) cubit.deleteGroup();
      case 'leave-group':
        final leaveConfirmed = await _confirm(context, title: l10n.chatGroupLeaveTitle, message: l10n.chatGroupLeaveConfirm);
        if (leaveConfirmed) cubit.leaveGroup();
    }
  }

  Future<bool> _confirm(BuildContext context, {required String title, required String message}) async {
    final l10n = context.localizations;
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => CustomAlertDialog(
        title: title,
        description: message,
        action: Row(
          children: [
            Expanded(
              child: OutlinedButton(onPressed: () => Navigator.pop(context, false), child: Text(l10n.cancel)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: context.colorScheme.error,
                  foregroundColor: context.colorScheme.onError,
                ),
                onPressed: () => Navigator.pop(context, true),
                child: Text(l10n.ok),
              ),
            ),
          ],
        ),
      ),
    );
    return result ?? false;
  }

  void _showProfile(BuildContext context) {
    final cubit = context.read<ChatCubit>();
    final peer = cubit.state.activePeer;
    if (peer == null) return;
    final l10n = context.localizations;
    final role = chatRoleLabel(peer.userType, l10n);
    final imageUrl = chatMediaUrl(cubit.imageBaseUrl, peer.profileImage);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: false,
      showDragHandle: true,
      backgroundColor: context.colorScheme.surfaceContainerHighest,
      builder: (context) => _ChatProfileSheet(
        name: peer.name.isEmpty ? l10n.chatUnknown : peer.name,
        role: role,
        email: peer.email,
        mobile: peer.mobile,
        imageUrl: imageUrl,
      ),
    );
  }

  String _toastText(BuildContext context, String code) {
    final l10n = context.localizations;
    if (code == 'max_files') return l10n.chatMaxFiles;
    if (code == 'invalid_media') return l10n.chatInvalidMedia;
    if (code == 'invalid_pdf') return l10n.chatInvalidPdf;
    if (code == 'invalid_document') return l10n.chatInvalidDocument;
    if (code == 'too_long') return l10n.chatMessageTooLong;
    if (code == 'upload_failed') return l10n.chatUploadFailed;
    if (code == 'location_required') return l10n.locationRequired;
    if (code == 'original_unavailable') return l10n.chatOriginalUnavailable;
    if (code.startsWith('too_large:')) return l10n.chatFileTooLarge(code.split(':').last);
    if (code == 'group_created') return l10n.chatGroupCreated;
    if (code == 'group_updated') return l10n.chatGroupUpdated;
    if (code == 'group_left') return l10n.chatGroupLeft;
    if (code == 'chat.group_name_required' || code == 'group_name_required') return l10n.chatGroupNameRequired;
    if (code == 'chat.group_name_min' || code == 'group_name_min') return l10n.chatGroupNameMin;
    if (code == 'chat.group_name_max' || code == 'group_name_max') return l10n.chatGroupNameMax;
    if (code == 'chat.group_min_members' || code == 'group_min_members') return l10n.chatGroupMinMembers;
    if (code == 'chat.group_create_not_allowed') return l10n.chatGroupNotAllowed;
    if (code == 'chat.group_not_admin') return l10n.chatGroupNotAdmin;
    if (code == 'chat.group_not_member') return l10n.chatGroupNotMember;
    if (code == 'chat.group_not_found') return l10n.chatGroupNotFound;
    if (code == 'chat.group_member_not_eligible') return l10n.chatGroupMemberNotEligible;
    return code;
  }
}

class _ChatProfileSheet extends StatelessWidget {
  const _ChatProfileSheet({
    required this.name,
    required this.role,
    required this.imageUrl,
    this.email,
    this.mobile,
  });

  final String name;
  final String role;
  final String imageUrl;
  final String? email;
  final String? mobile;

  void _openProfileImage(BuildContext context, String url) {
    showDialog<void>(
      context: context,
      barrierColor: Colors.black,
      builder: (dialogContext) {
        return Material(
          color: Colors.black,
          child: SafeArea(
            child: Stack(
              children: [
                Center(
                  child: InteractiveViewer(
                    minScale: 1,
                    maxScale: 4,
                    child: Image.network(
                      url,
                      fit: BoxFit.contain,
                      loadingBuilder: (context, child, progress) {
                        if (progress == null) return child;
                        return const Center(child: CircularProgressIndicator());
                      },
                      errorBuilder: (context, error, stackTrace) =>
                          const Icon(Icons.broken_image_outlined, color: Colors.white, size: 48),
                    ),
                  ),
                ),
                Align(
                  alignment: AlignmentDirectional.topEnd,
                  child: IconButton(
                    tooltip: MaterialLocalizations.of(dialogContext).closeButtonTooltip,
                    onPressed: () => Navigator.of(dialogContext).pop(),
                    icon: const Icon(Icons.close, color: Colors.white),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final details = <Widget>[
      if ((email ?? '').isNotEmpty) _ProfileDetail(icon: Icons.email_outlined, label: email!),
      if ((mobile ?? '').isNotEmpty) _ProfileDetail(icon: Icons.phone_outlined, label: mobile!),
    ];

    final bottomInset = MediaQuery.viewPaddingOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(Spacing.large, 0, Spacing.large, Spacing.xxLarge + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(l10n.chatViewProfile, style: textTheme.titleMedium),
          const SizedBox(height: Spacing.large),
          GestureDetector(
            onTap: imageUrl.isEmpty ? null : () => _openProfileImage(context, imageUrl),
            child: ChatAvatar(imageUrl: imageUrl, name: name, size: 88),
          ),
          const SizedBox(height: Spacing.medium),
          Text(name, textAlign: TextAlign.center, style: textTheme.titleLarge),
          if (role.isNotEmpty) ...[
            const SizedBox(height: Spacing.small),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.xSmall),
              decoration: BoxDecoration(
                color: colorScheme.primary.applyOpacity(0.12),
                borderRadius: ShapeBorderRadius.large,
              ),
              child: Text(role, style: textTheme.labelMedium?.copyWith(color: colorScheme.primary)),
            ),
          ],
          if (details.isNotEmpty) ...[
            const SizedBox(height: Spacing.large),
            Material(
              color: colorScheme.surface,
              borderRadius: ShapeBorderRadius.medium,
              child: Column(
                children: [
                  for (var i = 0; i < details.length; i++) ...[
                    if (i > 0) Divider(height: 1, color: colorScheme.outline),
                    details[i],
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _ProfileDetail extends StatelessWidget {
  const _ProfileDetail({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
      child: Row(
        children: [
          Icon(icon, size: 20, color: context.colorScheme.onSurfaceVariant),
          const SizedBox(width: Spacing.medium),
          Expanded(child: Text(label, style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface))),
        ],
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  const _MenuRow({required this.icon, required this.label, this.color});

  final IconData icon;
  final String label;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final tint = color ?? context.colorScheme.onSurface;
    return Row(
      children: [
        Icon(icon, color: tint, size: 20),
        const SizedBox(width: Spacing.small),
        Text(label, style: context.textTheme.titleSmall?.copyWith(color: tint)),
      ],
    );
  }
}
