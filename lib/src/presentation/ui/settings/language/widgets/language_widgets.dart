import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import '../../../../logic/localization/localization_state.dart';

Widget buildLanguageOption(
  BuildContext context, {
  required Language title,
  required String icon,
  required bool isSelected,
  required VoidCallback onTap,
}) {
  final ThemeData(:colorScheme) = context.theme;

  return InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(Spacing.medium),
    child: CommonCard(
      color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        child: Row(
          children: [
            SizedBox(height: 30, width: 30, child: SvgImageFromAsset.square(icon)),
            const Gap(12),
            Expanded(child: Text(title.name, style: context.textTheme.bodyLarge)),
            Radio<bool>(
              value: true,
              groupValue: isSelected,
              onChanged: (_) => onTap(),
              activeColor: colorScheme.primary,
            ),
          ],
        ),
      ),
    ),
  );
}
