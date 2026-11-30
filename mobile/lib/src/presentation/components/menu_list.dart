import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'common_circle_icon.dart';

class MenuListWidget extends StatefulWidget {
  final String? icon;
  final String title;
  final String? svgIcon;
  final void Function()? onTap;
  final bool? isNotification;
  final bool showIcon;
  final bool showBullet;
  final Widget? widget;
  final int? badgeCount;

  const MenuListWidget({
    super.key,
    this.icon,
    this.svgIcon,
    required this.title,
    required this.onTap,
    this.isNotification,
    this.showIcon = true,
    this.showBullet = false,
    this.widget,
    this.badgeCount,
  });

  @override
  State<MenuListWidget> createState() => _MenuListWidgetState();
}

class _MenuListWidgetState extends State<MenuListWidget> {
  bool _pressed = false;

  void _setPressed(bool value) {
    if (_pressed == value) return;
    setState(() => _pressed = value);
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final onTap = widget.onTap;
    return Semantics(
      button: onTap != null,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: onTap == null ? null : (_) => _setPressed(true),
        onTapUp: onTap == null ? null : (_) => _setPressed(false),
        onTapCancel: onTap == null ? null : () => _setPressed(false),
        onTap: onTap,
        child: AnimatedOpacity(
          duration: const Duration(milliseconds: 90),
          opacity: _pressed ? 0.55 : 1,
          child: Container(
            margin: widget.showBullet ? const EdgeInsets.only(bottom: 2.0) : EdgeInsets.zero,
            padding: EdgeInsets.symmetric(
              horizontal: Spacing.large,
              vertical: widget.showIcon ? Spacing.none : Spacing.medium,
            ),
            constraints: widget.showIcon ? const BoxConstraints(minHeight: 36, maxHeight: 46) : null,
            decoration: widget.showBullet ? BoxDecoration(color: colorScheme.onSurface.withValues(alpha: 0.03)) : null,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                if (widget.showIcon) ...[
                  CommonCircularIcon(
                    backgroundColor: colorScheme.primary.applyOpacity(0.15),
                    foregroundColor: colorScheme.onPrimaryContainer,
                    icon: widget.icon,
                  ),
                  const Gap(Spacing.normal),
                ] else if (widget.showBullet) ...[
                  Container(
                    margin: const EdgeInsetsDirectional.only(start: 20, end: Spacing.normal),
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: colorScheme.onSurface.withValues(alpha: 0.4),
                    ),
                  ),
                ],
                Expanded(child: Text(widget.title, style: textTheme.titleSmall)),
                if (widget.badgeCount != null && widget.badgeCount! > 0)
                  Container(
                    margin: const EdgeInsetsDirectional.only(end: Spacing.small),
                    padding: const EdgeInsets.all(Spacing.xSmall),
                    decoration: BoxDecoration(color: colorScheme.error, shape: BoxShape.circle),
                    constraints: const BoxConstraints(minWidth: 20, minHeight: 20),
                    alignment: Alignment.center,
                    child: Text(
                      widget.badgeCount! > 99 ? '99+' : widget.badgeCount.toString(),
                      style: textTheme.labelSmall?.copyWith(
                        color: colorScheme.onError,
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                if (!(widget.isNotification ?? false))
                  SvgImageFromAsset.square(
                    widget.svgIcon ?? SvgIcons.icnArrowRight,
                    size: 18,
                    color: colorScheme.onSurface,
                    matchTextDirection: true,
                  ),
                widget.widget ?? const SizedBox.shrink(),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
