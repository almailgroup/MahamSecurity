import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';

import 'package:security_saas/src/presentation/resources/resources.dart';

SliverToBoxAdapter buildSectionWidget({
  required BuildContext context,
  required String title,
  required List<Widget> items,
}) {
  final ThemeData(:colorScheme) = context.theme;

  return SliverToBoxAdapter(
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: context.textTheme.titleSmall),
          const Gap(Spacing.small),
          TransparentCard(
            color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8.0),
              child: Column(children: _withDividers(items)),
            ),
          ),
        ],
      ),
    ),
  );
}

List<Widget> _withDividers(List<Widget> items) {
  return List.generate(
    items.length * 2 - 1,
        (index) => index.isEven ? items[index ~/ 2] : const CommonDivider(paddingSize: Spacing.medium),
  );
}