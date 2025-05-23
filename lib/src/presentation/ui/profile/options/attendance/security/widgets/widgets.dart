import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

void showTimeLogDialog(BuildContext context, DateTime date) {
  showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: 'Time Logs',
        descriptionWidget: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const CommonDivider(paddingSize: Spacing.none),
            const Gap(Spacing.small),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [const Text('Total Hours : '), Text('4h 50m', style: context.textTheme.titleSmall)],
            ),
            const Gap(Spacing.small),
            const Text('Check-in'),
            const Gap(Spacing.small),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    SvgImageFromAsset(SvgIcons.icnArrowDownLeft, color: StatusColor.of(context).success, height: 18),
                    const Gap(Spacing.xSmall),
                    const Text('9:33:04 AM'),
                  ],
                ),
                Row(
                  children: [
                    SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: context.colorScheme.error, height: 18),
                    const Gap(Spacing.xSmall),
                    const Text('1:05:48 PM'),
                  ],
                ),
              ],
            ),
            // const Gap(Spacing.small),
          ],
        ),
        description: 'General Shift (${date.toLocalString('MMM d')})\n 9:00 AM - 6:00 PM',
      );
    },
  );
}
