import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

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
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: Spacing.xSmall),
        child: RadioListTile<bool>(
          value: true,
          controlAffinity: ListTileControlAffinity.trailing,
          groupValue: isSelected,
          onChanged: (_) => onTap(),
          activeColor: colorScheme.primary,
          title: Text(title.name, style: context.textTheme.bodyLarge),
          contentPadding: EdgeInsets.zero,
          secondary: SizedBox(height: 30, width: 30, child: ImageFromAsset.square(icon, fit: BoxFit.fill)),
        ),
      ),
    ),
  );
}
