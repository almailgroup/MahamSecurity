import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'common_circle_icon.dart';

class MenuListWidget extends StatelessWidget {
  final String? icon;
  final String title;
  final String? svgIcon;
  final void Function()? onTap;
  final bool? isNotification;
  final bool showIcon;
  final Widget? widget;

  const MenuListWidget({
    super.key,
    this.icon,
    this.svgIcon,
    required this.title,
    required this.onTap,
    this.isNotification,
    this.showIcon = true,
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
        padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: !showIcon ? Spacing.medium : Spacing.none),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            if (showIcon) ...[
              CommonCircularIcon(
                backgroundColor: colorScheme.primary.applyOpacity(0.15),
                foregroundColor: colorScheme.primary,
                icon: icon,
              ),
              const Gap(Spacing.normal),
            ],
            Expanded(
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(title, style: textTheme.titleSmall),
              ),
            ),
            if (!(isNotification ?? false))
              SvgImageFromAsset.square(svgIcon ?? SvgIcons.icnArrowRight, size: 18, color: colorScheme.onSurface),
            widget ?? const SizedBox.shrink(),
          ],
        ),
      ),
    );
  }
}
