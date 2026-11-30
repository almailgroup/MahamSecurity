import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/widgets/widgets.dart';

export 'package:security_saas/src/presentation/ui/settings/option/news/widgets/widgets.dart'
    show
        NewsItemWidget,
        NewsItemShimmer,
        NewsListItemView,
        NewsListItemShimmer,
        formatNewsDateTime,
        showNewsFilterDialog,
        NewsFilterResult;

typedef AnnouncementItemWidget = NewsItemWidget;
typedef AnnouncementItemShimmer = NewsItemShimmer;
final showAnnouncementFilterDialog = showNewsFilterDialog;

Future<void> showDeleteAnnouncementDialog(BuildContext context, {required VoidCallback onConfirm}) async {
  final l10n = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (ctx) => CustomAlertDialog(
      icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
      title: l10n.delete,
      description: l10n.deleteDesc,
      action: Row(
        spacing: Spacing.small,
        children: [
          Expanded(
            child: ElevatedButton(
              onPressed: () => ctx.pop(),
              style: ElevatedButtonSecondaryStyle(ctx),
              child: Text(l10n.cancel),
            ),
          ),
          Expanded(
            child: ElevatedButton(
              onPressed: onConfirm,
              style: ElevatedButtonPrimaryStyle(ctx),
              child: Text(l10n.delete),
            ),
          ),
        ],
      ),
    ),
  );
}

// Backward compatible aliases
Future<void> onDeleteAnnouncement(BuildContext context, {required VoidCallback onTap}) =>
    showDeleteAnnouncementDialog(context, onConfirm: onTap);

Future<void> onToggleAnnouncementStatus(BuildContext context, {required VoidCallback onTap, required bool isActive}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: isActive ? localizations.inActive : localizations.active,
        description: isActive ? localizations.announcementInactiveConfirmDesc : localizations.announcementActiveConfirmDesc,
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
                child: Text(isActive ? localizations.inActive : localizations.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}

