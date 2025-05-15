import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class AuthTitle extends StatelessWidget {
  const AuthTitle({super.key, required this.title, this.description});

  final String title;
  final TextSpan? description;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;

    return Column(
      spacing: Spacing.xSmall,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: textTheme.headlineMedium?.copyWith(color: colorScheme.onSurface,)),
        if (description != null)
          Text.rich(
            description!,
            style: textTheme.bodyLarge?.copyWith(color: colorScheme.onSurface, fontWeight: FontWeight.w400),
          ),
      ],
    );
  }
}
