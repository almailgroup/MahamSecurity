import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

// ─────────────────────────────────────────────────────────────────────────────
// Public Helper to display CommonFilterBottomSheet
// ─────────────────────────────────────────────────────────────────────────────
Future<T?> showCommonFilterBottomSheet<T>({
  required BuildContext context,
  required Widget child,
  required VoidCallback onApply,
  String? title,
  String? subtitle,
  VoidCallback? onClear,
  String? applyButtonText,
  String? clearButtonText,
  double maxHeightFactor = 0.90,
  bool isDismissible = true,
  bool enableDrag = true,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    isDismissible: isDismissible,
    enableDrag: enableDrag,
    backgroundColor: Colors.transparent,
    builder: (ctx) => CommonFilterBottomSheet(
      title: title,
      subtitle: subtitle,
      onApply: onApply,
      onClear: onClear,
      applyButtonText: applyButtonText,
      clearButtonText: clearButtonText,
      maxHeightFactor: maxHeightFactor,
      child: child,
    ),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CommonFilterBottomSheet Widget
// ─────────────────────────────────────────────────────────────────────────────
class CommonFilterBottomSheet extends StatelessWidget {
  const CommonFilterBottomSheet({
    super.key,
    required this.child,
    required this.onApply,
    this.title,
    this.subtitle,
    this.onClear,
    this.applyButtonText,
    this.clearButtonText,
    this.maxHeightFactor = 0.90,
    this.scrollable = true,
  });

  final Widget child;
  final VoidCallback onApply;
  final String? title;
  final String? subtitle;
  final VoidCallback? onClear;
  final String? applyButtonText;
  final String? clearButtonText;
  final double maxHeightFactor;
  final bool scrollable;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final isDark = colorScheme.brightness == Brightness.dark;

    final sheetBgColor = isDark ? colorScheme.surfaceContainerHighest : Colors.white;
    final fieldFillColor = isDark ? colorScheme.surfaceContainerHigh : const Color(0xFFF7F8FA);
    final fieldBorderColor = isDark ? colorScheme.outlineVariant : const Color(0xFFE2E4E8);
    final fieldBorderRadius = BorderRadius.circular(12);

    final customInputTheme = InputDecorationTheme(
      filled: true,
      fillColor: fieldFillColor,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: fieldBorderRadius,
        borderSide: BorderSide(color: fieldBorderColor, width: 1),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: fieldBorderRadius,
        borderSide: BorderSide(color: fieldBorderColor, width: 1),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: fieldBorderRadius,
        borderSide: BorderSide(color: colorScheme.primary, width: 1.5),
      ),
      hintStyle: textTheme.bodyMedium?.copyWith(
        color: colorScheme.onPrimaryContainer.applyOpacity(0.6),
      ),
    );

    return Material(
      color: sheetBgColor,
      elevation: 8,
      shadowColor: Colors.black.applyOpacity(0.08),
      borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      clipBehavior: Clip.antiAlias,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * maxHeightFactor,
        ),
        child: Theme(
          data: Theme.of(context).copyWith(inputDecorationTheme: customInputTheme),
          child: Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // ── Drag Handle ───────────────────────────────────────────────
              Padding(
                padding: const EdgeInsets.only(top: 10, bottom: 6),
                child: Container(
                  width: 36,
                  height: 4,
                  decoration: BoxDecoration(
                    color: isDark ? colorScheme.outlineVariant : const Color(0xFFDCDFE4),
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),

              // ── Header Row ────────────────────────────────────────────────
              Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.none, Spacing.normal, Spacing.small),
                child: Row(
                  children: [
                    const FilterBadgeIcon(),
                    const Gap(12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title ?? l10n.filter,
                            style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                          ),
                          if (subtitle != null && subtitle!.isNotEmpty)
                            Text(
                              subtitle!,
                              style: textTheme.labelSmall?.copyWith(
                                color: colorScheme.onPrimaryContainer.applyOpacity(0.6),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const FilterCloseButton(),
                  ],
                ),
              ),
              CommonDivider(
                paddingSize: Spacing.none,
                color: isDark ? colorScheme.outlineVariant : const Color(0xFFEAECEF),
              ),

              // ── Body Area ─────────────────────────────────────────────────
              if (scrollable)
                Flexible(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                    child: Material(type: MaterialType.transparency, child: child),
                  ),
                )
              else
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                  child: Material(type: MaterialType.transparency, child: child),
                ),

              // ── Footer Action Buttons ─────────────────────────────────────
              CommonDivider(
                paddingSize: Spacing.none,
                color: isDark ? colorScheme.outlineVariant : const Color(0xFFEAECEF),
              ),
              SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(
                    Spacing.medium,
                    Spacing.xSmall,
                    Spacing.medium,
                    Spacing.xSmall,
                  ),
                  child: Row(
                    spacing: Spacing.small,
                    children: [
                      if (onClear != null)
                        Expanded(
                          child: ElevatedButton(
                            onPressed: onClear,
                            style: ElevatedButtonSecondaryStyle(context),
                            child: Text(clearButtonText ?? l10n.clearFilters),
                          ),
                        ),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: onApply,
                          style: ElevatedButtonPrimaryStyle(context),
                          child: Text(applyButtonText ?? l10n.apply),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Production-Grade Filter Badge Icon (Square Shape)
// ─────────────────────────────────────────────────────────────────────────────
class FilterBadgeIcon extends StatelessWidget {
  const FilterBadgeIcon({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final isDark = colorScheme.brightness == Brightness.dark;

    return Container(
      decoration: BoxDecoration(
        color: isDark ? colorScheme.surfaceContainerHigh : const Color(0xFFF2F4F7),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: isDark ? colorScheme.outlineVariant : const Color(0xFFE4E7EC),
          width: 1,
        ),
      ),
      padding: const EdgeInsets.all(7),
      child: SvgImageFromAsset(
        SvgIcons.icnFilter,
        height: 16,
        width: 16,
        color: isDark ? colorScheme.onSurface : const Color(0xFF475467),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Production-Grade Filter Close Button (Circular Shape)
// ─────────────────────────────────────────────────────────────────────────────
class FilterCloseButton extends StatelessWidget {
  const FilterCloseButton({super.key, this.onTap});

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final isDark = colorScheme.brightness == Brightness.dark;

    return Material(
      color: isDark ? colorScheme.surfaceContainerHigh : const Color(0xFFF2F4F7),
      shape: CircleBorder(
        side: BorderSide(
          color: isDark ? colorScheme.outlineVariant : const Color(0xFFE4E7EC),
          width: 1,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap ?? () => context.pop(),
        child: Padding(
          padding: const EdgeInsets.all(7),
          child: Icon(
            Icons.close_rounded,
            size: 16,
            color: isDark ? colorScheme.onSurface : const Color(0xFF475467),
          ),
        ),
      ),
    );
  }
}
