import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';

class PayrollListItemView extends StatelessWidget {
  const PayrollListItemView({super.key, required this.data, required this.onEditTap});

  final PayrollResponseData data;
  final VoidCallback onEditTap;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final localizations=context.localizations;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.normal.copyWith(bottom: Spacing.none),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      radius: 24,
                      backgroundColor: colorScheme.primary,
                      child: SvgImageFromAsset.square(SvgIcons.payroll, size: 24, color: colorScheme.onPrimary),
                    ),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (data.guardDetails?.name != null)
                            Text(
                              data.guardDetails?.name ?? '',
                              style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            ),
                          if (data.moduleType != null) ...[
                            const Gap(Spacing.xSmall),
                            Text(
                              localizations.moduleType(data.moduleType!),
                              style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                            ),
                          ],
                          if (data.basicWage != null) ...[
                            const Gap(Spacing.xSmall),
                            Text(localizations.basicWage(data.basicWage!), style: textTheme.bodySmall),
                          ],
                          if (data.grossWage != null) ...[
                            const Gap(Spacing.xSmall),
                            Text(localizations.grossWage(data.grossWage!), style: textTheme.bodySmall),
                          ],
                          if (data.netWage != null) ...[
                            const Gap(Spacing.xSmall),
                            Text(localizations.netWage(data.netWage!), style: textTheme.bodySmall),
                          ],
                          if (data.overTimeWage != null) ...[
                            const Gap(Spacing.xSmall),
                            Text(localizations.overTimeWage(data.overTimeWage!), style: textTheme.bodySmall),
                          ],
                          if (data.bankDetails != null) ...[
                            const Gap(Spacing.small),
                            Text(
                              localizations.bankDetails,
                              style: textTheme.bodySmall?.copyWith(
                                fontWeight: FontWeight.w600,
                                color: colorScheme.onSurfaceVariant,
                              ),
                            ),
                            const Gap(Spacing.xSmall),
                            Text(
                              localizations.bankName(data.bankDetails!.bankName ?? '-'),
                              style: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w500),
                            ),
                            Text(
                              localizations.accountNumber(data.bankDetails!.accountNumber ?? '-'),
                              style: textTheme.bodySmall,
                            ),
                            Text(
                              localizations.accountHolder(data.bankDetails!.accountHolderName ?? '-'),
                              style: textTheme.bodySmall,
                            ),
                          ],
                        ],
                      ),
                    ),

                  ],
                ),
              ),
              const Gap(Spacing.normal),
              const CommonDivider(paddingSize: Spacing.none),
              CommonTileButton(onTap: onEditTap, text: context.localizations.edit),
            ],
          ),
        ),
      ),
    );
  }
}

class PayrollListItemShimmer extends StatelessWidget {
  const PayrollListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          padding: EdgeInsets.only(
            top: Spacing.normal,
            left: Spacing.normal,
            right: Spacing.normal,
            bottom: Spacing.none,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  IconShimmer(size: 48), // avatar shimmer
                  Gap(Spacing.normal),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        TextShimmer(width: 120), // Guard name
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 160), // Module type
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 140), // Basic Wage
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 140), // Gross Wage
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 140), // Net Wage
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 160), // Overtime Wage
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 140), // Bank name
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 160), // Account number
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 160), // Account holder
                        Gap(Spacing.xSmall),
                      ],
                    ),
                  ),
                ],
              ),
              Gap(Spacing.normal),
              CommonDivider(paddingSize: Spacing.none),
              Center(child: TextShimmer(width: 48)),
            ],
          ),
        ),
      ),
    );
  }
}

class SliverPayrollList extends StatelessWidget {
  const SliverPayrollList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

Future<void> onDeleteTask(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.taskDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}
