import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_format.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/widgets/chat_placeholders.dart';
import 'package:security_saas/src/utils/enum.dart';

class ChatContactsPage extends StatelessWidget {
  const ChatContactsPage({super.key, required this.searchController});

  final TextEditingController searchController;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocBuilder<ChatCubit, ChatState>(
      builder: (context, state) {
        return Padding(
          padding: EdgeInsets.only(bottom: context.bottomPadding),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.medium, Spacing.normal, Spacing.small),
                child: TextField(
                  controller: searchController,
                  onChanged: context.read<ChatCubit>().onContactSearchChanged,
                  decoration: InputDecoration(
                    hintText: l10n.chatSearchPeople,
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
              Expanded(child: _body(context, state, l10n)),
            ],
          ),
        );
      },
    );
  }

  Widget _body(BuildContext context, ChatState state, AppLocalizations l10n) {
    final cubit = context.read<ChatCubit>();
    final contacts = cubit.visibleContacts();
    if (state.contactsStatus == ChatSectionStatus.loading && contacts.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (state.contactsStatus == ChatSectionStatus.error && contacts.isEmpty) {
      return ChatPlaceholder(
        icon: Icons.error_outline,
        iconColor: context.colorScheme.error,
        title: l10n.chatSomethingWrong,
        message: l10n.chatLoadRecipientsFailed,
        actionLabel: l10n.retry,
        actionIcon: Icons.refresh,
        filledAction: false,
        onAction: () => cubit.loadContacts(state.contactQuery),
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
          cubit.loadMoreContacts();
        }
        return false;
      },
      child: ListView(
        padding: const EdgeInsets.only(bottom: Spacing.large),
        children: [
          for (final type in sections) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 6),
              child: Text(chatGroupTitle(type, l10n), style: context.textTheme.titleSmall),
            ),
            for (final contact in groups[type]!) _ContactTile(contact: contact, imageBaseUrl: cubit.imageBaseUrl),
          ],
          if (state.contactsLoadingMore)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: Spacing.medium),
              child: Center(child: CircularProgressIndicator()),
            ),
        ],
      ),
    );
  }
}

class _ContactTile extends StatelessWidget {
  const _ContactTile({required this.contact, required this.imageBaseUrl});

  final ChatContact contact;
  final String imageBaseUrl;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final role = chatRoleLabel(contact.userType, l10n);
    return InkWell(
      onTap: () => context.read<ChatCubit>().startWithContact(contact),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            ChatAvatar(imageUrl: chatMediaUrl(imageBaseUrl, contact.profileImage), name: contact.name),
            const Gap(12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    contact.name.isEmpty ? l10n.chatUnknown : contact.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: context.textTheme.titleSmall,
                  ),
                  if (role.isNotEmpty) Text(role, style: context.textTheme.bodySmall),
                ],
              ),
            ),
            Icon(Icons.chevron_right, color: context.colorScheme.onSurfaceVariant),
          ],
        ),
      ),
    );
  }
}
