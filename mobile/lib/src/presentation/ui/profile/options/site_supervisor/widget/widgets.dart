import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class SiteSupervisorListItemView extends StatelessWidget {
  const SiteSupervisorListItemView({
    super.key,
    required this.data,
    required this.onViewTap,
    required this.onEditTap,
    required this.onDeleteTap,
    required this.onTapChangePassword,
    required this.onTapActiveInactive,
    this.showViewButton = true,
    this.showEditButton = true,
    this.showDeleteButton = false,
    this.showChangePasswordButton = true,
    this.showStatusButton = true,
  });

  final SiteSupervisorListItem data;
  final VoidCallback onViewTap;
  final VoidCallback onEditTap;
  final VoidCallback onDeleteTap;
  final VoidCallback onTapChangePassword;
  final VoidCallback onTapActiveInactive;
  final bool showViewButton;
  final bool showEditButton;
  final bool showDeleteButton;
  final bool showChangePasswordButton;
  final bool showStatusButton;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final isActive = data.isActive == ActiveStatus.active.value;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: Spacing.normal,
                  children: [
                    data.profileImage.isNullOrEmpty
                        ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                        : ClipOval(
                            child: NetworkImageBuilder(
                              imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.profileImage}',
                              fit: BoxFit.cover,
                              height: 48,
                              width: 48,
                              placeholderBuilder: (_) => const UserAvatar(),
                            ),
                          ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: Text(data.name ?? '-', style: textTheme.titleMedium)),
                              Container(
                                height: 8,
                                width: 8,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: isActive ? StatusColor.of(context).success : colorScheme.error,
                                ),
                              ),
                              const Gap(Spacing.xSmall),
                              Text(
                                isActive ? ActiveStatus.active.getLocalizedValue() : ActiveStatus.inactive.getLocalizedValue(),
                                style: textTheme.bodyMedium?.copyWith(
                                  color: isActive ? StatusColor.of(context).success : colorScheme.error,
                                ),
                              ),
                            ],
                          ),
                          if ((data.supervisorNumber ?? '').isNotEmpty)
                            _iconText(context, Icons.badge_outlined, data.supervisorNumber!),
                          if ((data.mobile ?? '').isNotEmpty) _iconText(context, Icons.phone, data.mobile!),
                          if ((data.email ?? '').isNotEmpty) _iconText(context, Icons.email_outlined, data.email!),
                          if (data.siteNames.isNotEmpty)
                            _iconText(context, Icons.location_city_outlined, data.siteNames),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (showStatusButton) ...[
                const CommonDivider(paddingSize: Spacing.none),
                TextButton(
                  onPressed: onTapActiveInactive,
                  child: Text(
                    isActive ? ActiveStatus.inactive.getLocalizedValue() : ActiveStatus.active.getLocalizedValue(),
                    style: textTheme.bodyMedium?.copyWith(
                      color: isActive ? colorScheme.error : StatusColor.of(context).success,
                    ),
                  ),
                ),
              ],
              if (showViewButton || showEditButton || showChangePasswordButton || showDeleteButton) ...[
                const CommonDivider(paddingSize: Spacing.none),
                ..._actionRows(context),
              ],
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _actionRows(BuildContext context) {
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;
    final actions = <Widget>[
      if (showViewButton) _action(context, localizations.viewDetails, onViewTap, colorScheme.onPrimaryContainer),
      if (showEditButton) _action(context, localizations.edit, onEditTap, colorScheme.onPrimaryContainer),
      if (showChangePasswordButton)
        _action(context, localizations.changePassword, onTapChangePassword, colorScheme.onSurface),
      if (showDeleteButton) _action(context, localizations.delete, onDeleteTap, colorScheme.error),
    ];

    final rows = <Widget>[];
    for (var index = 0; index < actions.length; index += 2) {
      if (index > 0) rows.add(const CommonDivider(paddingSize: Spacing.none));
      final hasSecond = index + 1 < actions.length;
      rows.add(
        Row(
          children: [
            Expanded(child: actions[index]),
            if (hasSecond) ...[
              const CommonVerticalDivider(),
              Expanded(child: actions[index + 1]),
            ] else
              const Expanded(child: SizedBox.shrink()),
          ],
        ),
      );
    }
    return rows;
  }

  Widget _iconText(BuildContext context, IconData icon, String text) {
    return Padding(
      padding: const EdgeInsets.only(top: Spacing.xSmall),
      child: Row(
        children: [
          Icon(icon, size: 16, color: context.colorScheme.onPrimaryContainer),
          const Gap(Spacing.xSmall),
          Expanded(child: Text(text, style: context.textTheme.bodyMedium)),
        ],
      ),
    );
  }

  Widget _action(BuildContext context, String label, VoidCallback onTap, Color color) {
    return TextButton(
      onPressed: onTap,
      child: Text(
        label,
        textAlign: TextAlign.center,
        style: context.textTheme.bodyMedium?.copyWith(color: color),
      ),
    );
  }
}
