import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class FillTabBar extends StatelessWidget implements PreferredSizeWidget {
  final TabController? controller;
  final List<Tab> tabs;
  final ValueChanged<int>? onTap;
  final bool isScrollable;
  final EdgeInsetsGeometry labelPadding;
  final EdgeInsetsGeometry? padding;

  const FillTabBar({
    super.key,
    this.controller,
    required this.tabs,
    this.onTap,
    this.isScrollable = false,
    this.labelPadding = const EdgeInsets.symmetric(horizontal: 8),
    this.padding,
  });

  @override
  Size get preferredSize => const Size.fromHeight(40);

  @override
  Widget build(BuildContext context) {
    return Material(
      color: context.colorScheme.surface,
      borderRadius: ShapeBorderRadius.medium,
      child: TabBar(
        controller: controller,
        isScrollable: isScrollable,
        tabAlignment: isScrollable ? TabAlignment.start : TabAlignment.fill,
        padding: padding,
        labelPadding: labelPadding,
        indicatorSize: TabBarIndicatorSize.tab,
        dividerColor: Colors.transparent,
        onTap: onTap,
        tabs: tabs,
        overlayColor: WidgetStateProperty.resolveWith<Color?>((states) {
          return states.contains(WidgetState.focused) ? null : Colors.transparent;
        }),
      ),
    );
  }
}

class TabBarItem {
  final String label;
  final Widget view;

  const TabBarItem({required this.label, required this.view});
}
