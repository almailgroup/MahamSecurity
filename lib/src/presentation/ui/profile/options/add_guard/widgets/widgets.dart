import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

Widget iconTextRow({
  required IconData icon,
  required String text,
  required Color color,
  required Color textColor,
  required BuildContext context,
  bool isReadMore = false,
}) {
  if (text.trim().isEmpty) return const SizedBox.shrink();
  final l10n = context.localizations;
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: color),
        const Gap(Spacing.small),
        if (isReadMore) ...[
          Expanded(
            child: ReadMoreText(
              text,
              trimMode: TrimMode.line,
              trimLines: 2,
              trimCollapsedText: l10n.readMore,
              trimExpandedText: l10n.readLess,
              style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
              lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
              moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
            ),
          ),
        ] else ...[
          Expanded(
            child: Text(text, style: TextStyle(color: textColor)),
          ),
        ],
      ],
    ),
  );
}

class SliverGuardList extends StatelessWidget {
  const SliverGuardList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class GuardItemView extends StatelessWidget {
  const GuardItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapChangePassword,
    required this.onTapDelete,
    required this.onTapActiveInactive,
    this.showActiveButton = true,
    this.showDeleteButton = true,
    this.showEditButton = true,
    this.showChangePasswordButton = true,
    this.showSendSelfieReminderButton = false,
    this.showSendManualNotificationButton = false,
    this.showPeerVerificationButton = false,
    this.onTapSendSelfieReminder,
    this.onTapSendManualNotification,
    this.onTapPeerVerification,
    required this.onTap,
  });

  final GuardResponseData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapChangePassword;
  final VoidCallback onTapDelete;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTap;
  final VoidCallback? onTapSendSelfieReminder;
  final VoidCallback? onTapSendManualNotification;
  final VoidCallback? onTapPeerVerification;
  final bool showActiveButton;
  final bool showDeleteButton;
  final bool showEditButton;
  final bool showChangePasswordButton;
  final bool showSendSelfieReminderButton;
  final bool showSendManualNotificationButton;
  final bool showPeerVerificationButton;

  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final ThemeData(:colorScheme) = context.theme;
    final l10n = context.localizations;

    final bool isActive = data.isActive == ActiveStatus.active.value;
    final upperActions = <({String label, Color color, VoidCallback onPressed})>[
      if (showPeerVerificationButton)
        (
          label: l10n.peerVerification,
          color: colorScheme.primary,
          onPressed: onTapPeerVerification ?? () {},
        ),
      if (showSendSelfieReminderButton)
        (
          label: l10n.sendSelfieReminderTooltip,
          color: colorScheme.primary,
          onPressed: onTapSendSelfieReminder ?? () {},
        ),
      if (showSendManualNotificationButton)
        (
          label: l10n.sendNotification,
          color: const Color(0xFFD97706),
          onPressed: onTapSendManualNotification ?? () {},
        ),
      if (showActiveButton)
        (
          label: isActive ? ActiveStatus.inactive.getLocalizedValue() : ActiveStatus.active.getLocalizedValue(),
          color: isActive ? colorScheme.error : StatusColor.of(context).success,
          onPressed: onTapActiveInactive,
        ),
    ];
    final bool hasActions =
        showPeerVerificationButton ||
        showSendSelfieReminderButton ||
        showSendManualNotificationButton ||
        showActiveButton ||
        showEditButton ||
        showChangePasswordButton ||
        showDeleteButton;

    return InkWell(
      onTap: onTap,
      borderRadius: const BorderRadius.all(Radius.circular(12.0)),
      child: Center(
        child: ConstrainedBox(
          constraints: LayoutConstraints.medium,
          child: CommonCard(
            padding: EdgeInsets.zero,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.all(Spacing.normal),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          data.profileImage.isNullOrEmpty
                              ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                              : Container(
                                  decoration: BoxDecoration(
                                    shape: BoxShape.circle,
                                    border: Border.all(color: colorScheme.onSecondaryContainer),
                                  ),
                                  child: ClipOval(
                                    child: NetworkImageBuilder(
                                      imageUrl:
                                          '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.profileImage}',
                                      fit: BoxFit.cover,
                                      height: 48,
                                      width: 48,
                                      placeholderBuilder: (context) => const UserAvatar(),
                                    ),
                                  ),
                                ),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  data.name ?? '',
                                  style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                if (!data.guard!.guardNumber.isNullOrEmpty)
                                  Text(
                                    'ID: ${data.guard?.guardNumber}',
                                    style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                const Gap(Spacing.xSmall),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: isActive
                                        ? StatusColor.of(context).success.applyOpacity(0.1)
                                        : colorScheme.error.applyOpacity(0.1),
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Container(
                                        height: 6,
                                        width: 6,
                                        decoration: BoxDecoration(
                                          shape: BoxShape.circle,
                                          color: isActive ? StatusColor.of(context).success : colorScheme.error,
                                        ),
                                      ),
                                      const Gap(Spacing.xSmall),
                                      Text(
                                        isActive
                                            ? ActiveStatus.active.getLocalizedValue()
                                            : ActiveStatus.inactive.getLocalizedValue(),
                                        style: context.textTheme.bodySmall?.copyWith(
                                          fontWeight: FontWeight.w500,
                                          color: isActive ? StatusColor.of(context).success : colorScheme.error,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),

                      const Gap(Spacing.normal),

                      if (!(data.email).isNullOrEmpty)
                        iconTextRow(
                          icon: Icons.email_outlined,
                          text: data.email!,
                          color: colorScheme.onSurfaceVariant,
                          textColor: colorScheme.onSurface,
                          context: context,
                        )
                      else if (!(data.mobile).isNullOrEmpty)
                        iconTextRow(
                          icon: Icons.phone_outlined,
                          text: data.mobile!,
                          color: colorScheme.onSurfaceVariant,
                          textColor: colorScheme.onSurface,
                          context: context,
                        ),
                      if (!(data.guard?.notes).isNullOrEmpty)
                        iconTextRow(
                          isReadMore: true,
                          icon: Icons.info_outline,
                          text: (data.guard?.notes ?? '').toString(),
                          color: colorScheme.onSurfaceVariant,
                          textColor: colorScheme.onSurface,
                          context: context,
                        ),
                      if (data.guard?.dateOfBirth != null || data.guard?.joinDate != null)
                        iconTextRow(
                          icon: Icons.calendar_today_outlined,
                          text: ((data.guard?.dateOfBirth ?? data.guard?.joinDate) ?? DateTime.now())
                              .convertUtcToZone(timezone),
                          color: colorScheme.onSurfaceVariant,
                          textColor: colorScheme.onSurface,
                          context: context,
                        ),
                      if (!(data.nationalityDisplay ?? data.guard?.nationalityDisplay).isNullOrEmpty)
                        iconTextRow(
                          icon: Icons.flag_outlined,
                          text: (data.nationalityDisplay ?? data.guard?.nationalityDisplay)!,
                          color: colorScheme.onSurfaceVariant,
                          textColor: colorScheme.onSurface,
                          context: context,
                        )
                      else if (!(data.guardType?.title).isNullOrEmpty)
                        iconTextRow(
                          icon: Icons.badge_outlined,
                          text: data.guardType!.title!,
                          color: colorScheme.onSurfaceVariant,
                          textColor: colorScheme.onSurface,
                          context: context,
                        )
                      else if (!(data.siteDetails?.name).isNullOrEmpty)
                        iconTextRow(
                          icon: Icons.business_outlined,
                          text: data.siteDetails!.name!,
                          color: colorScheme.onSurfaceVariant,
                          textColor: colorScheme.onSurface,
                          context: context,
                        ),
                    ],
                  ),
                ),

                if (hasActions)
                Container(
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(
                    color: colorScheme.surfaceContainerHighest.applyOpacity(0.3),
                    borderRadius: const BorderRadius.vertical(bottom: Radius.circular(12.0)),
                    border: Border(top: BorderSide(color: colorScheme.outlineVariant)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      ..._pairedTextActionRows(actions: upperActions, dividerColor: colorScheme.outlineVariant),
                      if (showEditButton || showChangePasswordButton || showDeleteButton) ...[
                        if (showPeerVerificationButton ||
                            showSendSelfieReminderButton ||
                            showSendManualNotificationButton ||
                            showActiveButton)
                          Divider(height: 1, color: colorScheme.outlineVariant),
                        IntrinsicHeight(
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (showEditButton)
                                _GuardTextAction(
                                  label: l10n.edit,
                                  color: colorScheme.onSurface,
                                  onPressed: onTapEdit,
                                ),
                              if (showChangePasswordButton) ...[
                                if (showEditButton) VerticalDivider(width: 1, color: colorScheme.outlineVariant),
                                _GuardTextAction(
                                  label: l10n.changePassword,
                                  color: colorScheme.onSurface,
                                  onPressed: onTapChangePassword,
                                ),
                              ],
                              if (showDeleteButton) ...[
                                if (showEditButton || showChangePasswordButton)
                                  VerticalDivider(width: 1, color: colorScheme.outlineVariant),
                                _GuardTextAction(
                                  label: l10n.delete,
                                  color: colorScheme.error,
                                  onPressed: onTapDelete,
                                ),
                              ],
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

List<Widget> _pairedTextActionRows({
  required List<({String label, Color color, VoidCallback onPressed})> actions,
  required Color dividerColor,
}) {
  final rows = <Widget>[];
  for (var index = 0; index < actions.length; index += 2) {
    if (rows.isNotEmpty) rows.add(Divider(height: 1, color: dividerColor));
    final hasSecond = index + 1 < actions.length;
    rows.add(
      IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _GuardTextAction(
              label: actions[index].label,
              color: actions[index].color,
              onPressed: actions[index].onPressed,
            ),
            if (hasSecond) ...[
              VerticalDivider(width: 1, color: dividerColor),
              _GuardTextAction(
                label: actions[index + 1].label,
                color: actions[index + 1].color,
                onPressed: actions[index + 1].onPressed,
              ),
            ],
          ],
        ),
      ),
    );
  }
  return rows;
}

class _GuardTextAction extends StatelessWidget {
  const _GuardTextAction({required this.label, required this.color, required this.onPressed});

  final String label;
  final Color color;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: TextButton(
        style: TextButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          padding: const EdgeInsets.symmetric(vertical: Spacing.small, horizontal: Spacing.xSmall),
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
          foregroundColor: color,
        ),
        onPressed: onPressed,
        child: Text(
          label,
          style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
        ),
      ),
    );
  }
}

class GuardItemShimmer extends StatelessWidget {
  const GuardItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: TextShimmer(width: 120)),
                              Gap(Spacing.small),
                              TextShimmer(width: 60),
                            ],
                          ),
                          CommonDivider(paddingSize: Spacing.xSmall),
                          TextShimmer(width: 140),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 180),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 160),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 100),
                          Gap(Spacing.xSmall),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(padding: EdgeInsets.symmetric(vertical: 16), child: TextShimmer(width: 100)),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                  CommonVerticalDivider(),
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> onSendSelfieReminderConfirmation(
  BuildContext context, {
  required String guardName,
  required VoidCallback onTap,
}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: Container(
          padding: const EdgeInsets.all(Spacing.small),
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: context.colorScheme.primary.applyOpacity(0.5), width: 3),
          ),
          child: Icon(Icons.help_outline, size: 60, color: context.colorScheme.primary.applyOpacity(0.7)),
        ),
        title: localizations.sendSelfieReminderTitle,
        description: localizations.sendSelfieReminderDescription(guardName),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.okay),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onDeleteGuard(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onActiveInActiveGuard(BuildContext context, {required VoidCallback onTap, required bool isActive}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: isActive ? localizations.inactiveEmployee : localizations.activeEmployee,
        description: localizations.activeInactiveEmployeeDesc(
          isActive ? localizations.inActiveThisEmployee : localizations.activeThisEmployee,
        ),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(isActive ? localizations.inActive : localizations.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onSendManualNotificationConfirmation(
  BuildContext context, {
  required String guardName,
  required VoidCallback onTap,
}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: Container(
          padding: const EdgeInsets.all(Spacing.small),
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: context.colorScheme.primary.applyOpacity(0.5), width: 3),
          ),
          child: Icon(Icons.help_outline, size: 60, color: context.colorScheme.primary.applyOpacity(0.7)),
        ),
        title: 'Send Expired Document Notification',
        description: 'Are you sure you want to send an expired document notification to $guardName?',
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: const Text('Yes'),
              ),
            ),
          ],
        ),
      );
    },
  );
}
