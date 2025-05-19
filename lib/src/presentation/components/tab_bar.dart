import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';


class RoundedTabBar extends StatelessWidget implements PreferredSizeWidget {
  final TabController? controller;
  final List<Tab> tabs;
  final ValueChanged<int>? onTap;
  final TabAlignment? tabAlignment;
  final bool isScrollable;

  const RoundedTabBar({super.key, this.controller, this.tabAlignment, required this.tabs, this.onTap, this.isScrollable = true});

  @override
  Size get preferredSize => const Size.fromHeight(40);

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 50,
      decoration: ShapeDecoration(
        color: context.colorScheme.surfaceContainerHighest,
        shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.xMedium),
      ),
      child: TabBar(
        dividerColor: Colors.transparent,
        overlayColor: const WidgetStatePropertyAll(Colors.transparent),
        controller: controller,
        isScrollable: isScrollable,
        onTap: onTap,
        padding: const EdgeInsets.all(Spacing.xSmall + 2),
        indicatorSize: TabBarIndicatorSize.tab,
        tabAlignment: tabAlignment ?? TabAlignment.center,
        indicator: BoxDecoration(
          borderRadius: BorderRadius.circular(Spacing.small),
          color: context.colorScheme.primary,
        ),
        tabs: tabs,
        labelColor: context.colorScheme.onPrimary,
        unselectedLabelColor: context.colorScheme.onSurfaceVariant,
      ),
    );
  }
}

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
