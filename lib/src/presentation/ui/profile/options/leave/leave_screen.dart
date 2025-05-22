import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class LeaveScreen extends StatefulWidget {
  const LeaveScreen({super.key});

  @override
  State<LeaveScreen> createState() => _LeaveScreenState();
}

class _LeaveScreenState extends State<LeaveScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const CustomAppBar(title: 'Leave'),
      body: Padding(
        padding: PaddingValue.normal,
        child: Column(
          children: [
            Row(
              spacing: Spacing.normal,
              children: [
                Expanded(
                  child: Material(
                    child: InkWell(
                      splashColor: context.colorScheme.primary,
                      overlayColor: WidgetStatePropertyAll(context.colorScheme.primary.applyOpacity(0.3)),
                      borderRadius: ShapeBorderRadius.medium,
                      onTap: () => context.push('${context.currentPath}/apply-leave'),
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 150),
                        decoration: BoxDecoration(
                          border: Border.all(color: context.colorScheme.primary),
                          borderRadius: ShapeBorderRadius.medium,
                        ),
                        padding: PaddingValue.small,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          child: Column(
                            spacing: Spacing.xMedium,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const SvgImageFromAsset(SvgIcons.leave),
                              Text('Apply Leave', style: context.textTheme.titleMedium),
                              Text('Apply for your next leave here', style: context.textTheme.bodySmall),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: Material(
                    child: InkWell(
                      splashColor: context.colorScheme.primary,
                      overlayColor: WidgetStatePropertyAll(context.colorScheme.primary.applyOpacity(0.3)),
                      borderRadius: ShapeBorderRadius.medium,
                      onTap: () => context.push('${context.currentPath}/leave-balance'),
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 150),
                        decoration: BoxDecoration(
                          border: Border.all(color: context.colorScheme.primary), // Border color
                          borderRadius: BorderRadius.circular(12), // Rounded corners
                        ),
                        padding: PaddingValue.small,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          child: Column(
                            spacing: Spacing.xMedium,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const SvgImageFromAsset(SvgIcons.leave),
                              Text('Leave Balances', style: context.textTheme.titleMedium),
                              Text('View your leave balances and history', style: context.textTheme.bodySmall),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
