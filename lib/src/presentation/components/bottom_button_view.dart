import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class BottomButtonView extends StatelessWidget {
  const BottomButtonView({super.key, required this.child, this.color});

  final Widget child;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: context.colorScheme.surfaceContainerHighest,
      padding: EdgeInsets.only(
        top: Spacing.small,
        right: Spacing.large,
        left: Spacing.large,
        bottom: context.mediaQuery.padding.bottom + Spacing.small,
      ),
      child: IntrinsicHeight(
        child: Center(
          child: ConstrainedBox(constraints: LayoutConstraints.forms, child: child),
        ),
      ),
    );
  }
}
