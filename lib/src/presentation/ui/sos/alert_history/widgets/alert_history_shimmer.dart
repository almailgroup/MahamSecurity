import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class AlertHistoryShimmer extends StatelessWidget {
  const AlertHistoryShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final w = context.width;
    return CommonCard(
      child: Padding(
        padding: const EdgeInsetsDirectional.only(
          start: Spacing.medium,
          end: Spacing.medium,
          top: Spacing.medium,
          bottom: Spacing.medium,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const IconShimmer(size: 28),
            const Gap(Spacing.small),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Expanded(child: TextShimmer()),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 72),
                    ],
                  ),
                  const Gap(Spacing.xSmall),
                  TextShimmer(width: w * 0.55),
                  const Gap(Spacing.xSmall),
                  TextShimmer(width: w * 0.4),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
