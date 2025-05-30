import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class FillTabBar extends StatelessWidget implements PreferredSizeWidget {
  final TabController? controller;
  final List<Tab> tabs;
  final ValueChanged<int>? onTap;

  const FillTabBar({super.key, this.controller, required this.tabs, this.onTap});

  @override
  Size get preferredSize => const Size.fromHeight(40);

  @override
  Widget build(BuildContext context) {
    return Material(
      color: context.colorScheme.tertiaryContainer,
      borderRadius: ShapeBorderRadius.medium,
      child: TabBar(
        unselectedLabelColor: context.colorScheme.onSurface,
        indicatorSize: TabBarIndicatorSize.tab,
        dividerColor: context.colorScheme.surface,
        controller: controller,
        isScrollable: false,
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
