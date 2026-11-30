import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

/// Guard and site-supervisor reasons already stored on a selfie reminder.
class SelfieReminderSubmittedReasons extends StatelessWidget {
  const SelfieReminderSubmittedReasons({super.key, this.guardReason, this.siteReviewNotes});

  final String? guardReason;
  final String? siteReviewNotes;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final guard = guardReason?.trim() ?? '';
    final site = siteReviewNotes?.trim() ?? '';
    if (guard.isEmpty && site.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (guard.isNotEmpty) ...[
          Text(l10n.selfieReminderGuardReason, style: context.textTheme.bodySmall),
          const Gap(Spacing.xSmall),
          Text(guard, style: context.textTheme.bodyMedium),
          const Gap(Spacing.medium),
        ],
        if (site.isNotEmpty) ...[
          Text(l10n.selfieReminderSiteReviewReason, style: context.textTheme.bodySmall),
          const Gap(Spacing.xSmall),
          Text(site, style: context.textTheme.bodyMedium),
          const Gap(Spacing.medium),
        ],
      ],
    );
  }
}
