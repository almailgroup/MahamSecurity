import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'common_circle_icon.dart';

class MenuListWidget extends StatelessWidget {
  final String icon;
  final String title;
  final void Function()? onTap;
  final bool? isNotification;
  final Widget? widget;

  const MenuListWidget({
    super.key,
    required this.icon,
    required this.title,
    required this.onTap,
    this.isNotification,
    this.widget,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    return InkWell(
      splashColor: Colors.transparent,
      highlightColor: Colors.transparent,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            CommonCircularIcon(
              backgroundColor: colorScheme.primary.applyOpacity(0.15),
              foregroundColor: colorScheme.primary,
              icon: icon,
            ),
            const Gap(Spacing.normal),
            Expanded(child: Align(alignment: Alignment.centerLeft, child: Text(title, style: textTheme.titleSmall))),
            if (!(isNotification ?? false)) const SvgImageFromAsset(SvgIcons.icnArrowForward),
            widget ?? const SizedBox.shrink(),
          ],
        ),
      ),
    );
  }
}
