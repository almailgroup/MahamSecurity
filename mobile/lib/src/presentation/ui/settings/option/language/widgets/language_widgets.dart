// ignore_for_file: deprecated_member_use
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Widget buildLanguageOption(
  BuildContext context, {
  required Language language,
  required String icon,
}) {
  final ThemeData(:colorScheme) = context.theme;

  return Material(
    color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
    shape: RoundedRectangleBorder(
      borderRadius: ShapeBorderRadius.medium,
      side: BorderSide(color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
    ),
    clipBehavior: Clip.antiAlias,
    child: RadioListTile<String>(
      value: language.languageCode,
      controlAffinity: ListTileControlAffinity.trailing,
      activeColor: colorScheme.onPrimaryContainer,
      title: Text(language.nativeName, style: context.textTheme.bodyLarge),
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: Spacing.xSmall),
      secondary: SizedBox(height: 30, width: 30, child: ImageFromAsset.square(icon, fit: BoxFit.fill)),
    ),
  );
}
