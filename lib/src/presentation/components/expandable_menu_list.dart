import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'common_circle_icon.dart';

class ExpandableMenuListWidget extends StatefulWidget {
  final String? icon;
  final String title;
  final String? svgIcon;
  final bool showIcon;
  final List<Widget> children;
  final bool initiallyExpanded;
  final int? badgeCount;

  const ExpandableMenuListWidget({
    super.key,
    this.icon,
    this.svgIcon,
    required this.title,
    this.showIcon = true,
    required this.children,
    this.initiallyExpanded = false,
    this.badgeCount,
  });

  @override
  State<ExpandableMenuListWidget> createState() => _ExpandableMenuListWidgetState();
}

class _ExpandableMenuListWidgetState extends State<ExpandableMenuListWidget> {
  late bool _isExpanded;
  final WidgetStatesController _states = WidgetStatesController();
  bool _pressed = false;

  @override
  void initState() {
    super.initState();
    _isExpanded = widget.initiallyExpanded;
    _states.addListener(_onStates);
  }

  void _onStates() {
    final pressed = _states.value.contains(WidgetState.pressed);
    if (pressed == _pressed) return;
    setState(() => _pressed = pressed);
  }

  @override
  void dispose() {
    _states.removeListener(_onStates);
    _states.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    return Theme(
      data: Theme.of(context).copyWith(
        dividerColor: Colors.transparent,
        splashFactory: NoSplash.splashFactory,
        splashColor: Colors.transparent,
        highlightColor: Colors.transparent,
        hoverColor: Colors.transparent,
        focusColor: Colors.transparent,
        listTileTheme: const ListTileThemeData(
          minVerticalPadding: 0,
          dense: true,
          horizontalTitleGap: Spacing.small,
          visualDensity: VisualDensity(vertical: -4, horizontal: 0),
        ),
      ),
      child: AnimatedOpacity(
        duration: const Duration(milliseconds: 90),
        opacity: _pressed ? 0.55 : 1,
        child: ExpansionTile(
          statesController: _states,
          splashColor: Colors.transparent,
          initiallyExpanded: widget.initiallyExpanded,
          onExpansionChanged: (expanded) {
            setState(() {
              _isExpanded = expanded;
            });
          },
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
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
              AnimatedRotation(
                turns: _isExpanded ? 0.25 : 0.0,
                duration: const Duration(milliseconds: 200),
                child: SvgImageFromAsset.square(
                  widget.svgIcon ?? SvgIcons.icnArrowRight,
                  size: 18,
                  color: colorScheme.onSurface,
                  matchTextDirection: true,
                ),
              ),
            ],
          ),
          tilePadding: EdgeInsets.symmetric(
            horizontal: Spacing.large,
            vertical: !widget.showIcon ? Spacing.medium : Spacing.none,
          ),
          title: Row(
            children: [
              if (widget.showIcon) ...[
                CommonCircularIcon(
                  backgroundColor: colorScheme.primary.applyOpacity(0.15),
                  foregroundColor: colorScheme.onPrimaryContainer,
                  icon: widget.icon,
                ),
                const Gap(Spacing.normal),
              ],
              Expanded(child: Text(widget.title, style: textTheme.titleSmall)),
            ],
          ),
          iconColor: colorScheme.onSurface,
          collapsedIconColor: colorScheme.onSurface,
          childrenPadding: const EdgeInsets.only(top: Spacing.small),
          children: widget.children,
        ),
      ),
    );
  }
}
