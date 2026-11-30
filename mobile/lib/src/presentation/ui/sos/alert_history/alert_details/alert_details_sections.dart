import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

class AlertDetailsSenderHeader extends StatelessWidget {
  const AlertDetailsSenderHeader({super.key, required this.sender});

  final Sender? sender;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;

    final trimmedSenderName = (sender?.name ?? '').trim();
    final headline = trimmedSenderName.isEmpty ? l10n.someone : trimmedSenderName.capitalize;

    final profileImage = sender?.profileImage;
    final UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == sender?.userType);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!profileImage.isNullOrEmpty) ...[
          Container(
            padding: PaddingValue.xSmall,
            decoration: BoxDecoration(
              borderRadius: ShapeBorderRadius.small,
              border: Border.all(color: colorScheme.primary, width: 1.5),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(Spacing.small),
              child: NetworkImageBuilder(
                imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${profileImage!}',
                fit: BoxFit.cover,
                height: 48,
                width: 48,
                placeholderBuilder: (context) => const UserAvatar(),
              ),
            ),
          ),
        ] else
          CircleAvatar(
            radius: 28,
            child: Text(headline.toDefaultProfile(), style: TextStyle(color: colorScheme.onPrimary)),
          ),
        const Gap(Spacing.medium),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(headline, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              if (userType != null && sender != null) ...[
                Text(
                  sender!.guardTypeTitle.isNullOrEmpty
                      ? '(${userType.getLocalizedValue()})'
                      : '(${userType.getLocalizedValue()} / ${sender?.guardTypeTitle})',
                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class AlertDetailsResponseTile extends StatelessWidget {
  const AlertDetailsResponseTile({super.key, required this.response, required this.timezone, required this.lang});

  final AlertResponse response;
  final String timezone;
  final String lang;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final user = response.user;
    final message = (response.message ?? '').trim();
    final body = message.isEmpty ? '—' : message;

    String? timeLabel;
    if (response.createdAt != null) {
      timeLabel = DateFormat(
        'MMM dd, yyyy \u{2022} hh:mm a',
        lang,
      ).format(response.createdAt!.toCompanyTimeZone(timezone));
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.medium),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: colorScheme.surfaceContainerHighest.withValues(alpha: 0.35),
          borderRadius: BorderRadius.circular(Spacing.small),
          border: Border.all(color: colorScheme.outlineVariant.withValues(alpha: 0.5)),
        ),
        child: Padding(
          padding: const EdgeInsets.all(Spacing.medium),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (user?.profileImage != null && user!.profileImage!.trim().isNotEmpty) ...[
                    ClipOval(
                      child: NetworkImageBuilder(
                        imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${user.profileImage}',
                        fit: BoxFit.cover,
                        height: 40,
                        width: 40,
                        placeholderBuilder: (context) => const UserAvatar(size: 40),
                      ),
                    ),
                  ] else
                    CircleAvatar(
                      radius: 20,
                      child: Text(
                        (user?.name ?? context.localizations.someone).toDefaultProfile(),
                        style: TextStyle(color: colorScheme.onPrimary),
                      ),
                    ),
                  const Gap(Spacing.small),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Builder(
                          builder: (ctx) {
                            final UserType? userType = UserType.values.firstWhereOrNull(
                              (element) => element.value == user?.userType,
                            );
                            final nameLabel = user?.name?.trim().capitalize ?? ctx.localizations.someone;
                            return Text.rich(
                              TextSpan(
                                children: [
                                  TextSpan(
                                    text: nameLabel,
                                    style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                                  ),
                                  if (userType != null && user != null) ...[
                                    const TextSpan(text: ' '),
                                    TextSpan(
                                      text: user.guardTypeTitle.isNullOrEmpty
                                          ? '(${userType.getLocalizedValue()})'
                                          : '(${userType.getLocalizedValue()} / ${user.guardTypeTitle})',
                                      style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                    ),
                                  ],
                                ],
                              ),
                            );
                          },
                        ),
                        if (timeLabel case final formattedAt?)
                          Text(
                            formattedAt,
                            style: textTheme.bodySmall?.copyWith(color: colorScheme.onPrimaryContainer, fontSize: 11),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.small),
              Text(body, style: textTheme.bodyMedium?.copyWith(height: 1.42)),
            ],
          ),
        ),
      ),
    );
  }
}
