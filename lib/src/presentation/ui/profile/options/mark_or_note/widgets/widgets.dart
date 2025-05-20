import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class MarkOrNoteContainer extends StatelessWidget {
  final String title;
  final String description;
  final String date;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;

  const MarkOrNoteContainer({
    super.key,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.title,
    required this.description,
    required this.date,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final theme = context.textTheme;
    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.medium,
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.7),
        border: Border.all(color: colorScheme.outline.applyOpacity(0.1)),
      ),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SvgImageFromAsset(SvgIcons.mark, height: 28),
                const Gap(Spacing.small),
                Flexible(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Flexible(child: Text(title, style: theme.bodyMedium)),
                          const Gap(Spacing.xSmall),
                          Text(date, style: theme.bodySmall?.copyWith(color: colorScheme.onPrimaryContainer)),
                        ],
                      ),
                      Text(description, style: theme.bodySmall?.copyWith(color: colorScheme.onPrimaryContainer)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const Gap(Spacing.small),
          const CommonDivider(paddingSize: Spacing.none),
          Row(
            children: [
              Expanded(
                child: TextButton(
                  style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                  onPressed: onTapEdit,
                  child: Text(
                    AppLocalizations.of(context).edit,
                    style: theme.bodyMedium?.copyWith(color: colorScheme.primary),
                  ),
                ),
              ),
              const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
              Expanded(
                child: TextButton(
                  style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                  onPressed: onTapDelete,
                  child: Text(
                    AppLocalizations.of(context).delete,
                    style: theme.bodyMedium?.copyWith(color: colorScheme.error),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

Future<void> onDeleteMarkOrNote(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteMarkOrNote,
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
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onEditMarkOrNote(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: 'Edit',
        description: 'Are you sure want to edit?',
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
              child: ElevatedButton(onPressed: onTap, style: ElevatedButtonPrimaryStyle(context), child: const Text('Edit')),
            ),
          ],
        ),
      );
    },
  );
}
