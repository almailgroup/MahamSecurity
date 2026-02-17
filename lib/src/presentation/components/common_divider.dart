import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class CommonDivider extends StatelessWidget {
  final Color? color;
  final double? paddingSize;
  final double? indent;
  final double? endIndent;

  const CommonDivider({super.key, this.color, this.paddingSize, this.indent, this.endIndent});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Gap(paddingSize ?? Spacing.large),
        Divider(color: color ?? context.colorScheme.outline.applyOpacity(0.1), indent: indent, endIndent: endIndent),
        Gap(paddingSize ?? Spacing.large),
      ],
    );
  }
}
