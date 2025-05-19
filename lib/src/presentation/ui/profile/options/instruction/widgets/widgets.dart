import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class NotificationTile extends StatelessWidget {
  const NotificationTile({super.key, required this.timeAgo, required this.instructionModel});

  final String timeAgo;
  final InstructionModel instructionModel;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final isRead = instructionModel.isRead;
    final color = isRead ? colorScheme.onSurfaceVariant : colorScheme.primary;
    return Column(
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.start,
          children: [
            CircleAvatar(
              radius: 24,
              backgroundColor: color.applyOpacity(.1),
              child: SvgImageFromAsset.square(SvgIcons.instruction, size: 24, color: color),
            ),
            const Gap(Spacing.small),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    instructionModel.title,
                    style: textTheme.titleSmall?.copyWith(color: isRead ? colorScheme.onSurfaceVariant : null),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const Gap(Spacing.xSmall),
                  ReadMoreText(
                    instructionModel.subTitle,
                    trimMode: TrimMode.Line,
                    trimLines: 3,
                    trimCollapsedText: AppLocalizations.of(context).readMore,
                    trimExpandedText: AppLocalizations.of(context).readLess,
                    lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      height: 1.2,
                      color: colorScheme.onSurfaceVariant,
                    ),
                    moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            Center(
              child: Text(
                timeAgo,
                style: textTheme.labelMedium?.copyWith(color: isRead ? colorScheme.onSurfaceVariant : null),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
