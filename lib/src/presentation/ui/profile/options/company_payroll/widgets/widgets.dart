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
  const PayrollListItemView({
    super.key,
    required this.data,
    required this.onEditTap,
    required this.onReleaseTap,
    this.showEditButton = true,
    this.showReleaseSalaryButton = true,
  });

  final PayrollResponseData data;
  final VoidCallback onEditTap;
  final VoidCallback onReleaseTap;
  final bool showEditButton;
  final bool showReleaseSalaryButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final localizations = context.localizations;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.normal.copyWith(bottom: Spacing.none),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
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
                              if (data.guardDetails?.email != null)
                                Text(data.guardDetails?.email ?? '', style: textTheme.titleSmall),
                            ],
                          ),
                        ),
                        GestureDetector(
                          onTap: () {
                            if (data.bankDetails != null) {
                              showBankDetailsDialog(context: context, data: data.bankDetails!);
                            }
                          },
                          child: SvgImageFromAsset(SvgIcons.icnBank, height: 22, color: colorScheme.primary),
                        ),
                      ],
                    ),
                    const Gap(Spacing.medium),
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final itemWidth = (constraints.maxWidth - (Spacing.medium * 2)) / 3;
                        return Wrap(
                          spacing: Spacing.medium,
                          runSpacing: Spacing.small,
                          children: [
                            if (data.basicWage != null)
                              SizedBox(
                                width: itemWidth,
                                child: WageColumn(
                                  label: localizations.basicWage,
                                  value: data.basicWage?.toString(),
                                  textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                ),
                              ),
                            if (data.grossWage != null)
                              SizedBox(
                                width: itemWidth,
                                child: WageColumn(
                                  label: localizations.grossWage,
                                  value: data.grossWage?.toString(),
                                  textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                ),
                              ),
                            if (data.netWage != null)
                              SizedBox(
                                width: itemWidth,
                                child: WageColumn(
                                  label: localizations.netWage,
                                  value: data.netWage?.toString(),
                                  textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                ),
                              ),
                            if (data.overTimeWage != null)
                              SizedBox(
                                width: itemWidth,
                                child: WageColumn(
                                  label: localizations.overTimeWage,
                                  value: data.overTimeWage?.toString(),
                                  textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                ),
                              ),
                            if (data.hourlyWage != null)
                              SizedBox(
                                width: itemWidth,
                                child: WageColumn(
                                  label: localizations.hourlyWage,
                                  value: data.hourlyWage?.toString(),
                                  textStyle: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                                ),
                              ),
                          ],
                        );
                      },
                    ),
                  ],
                ),
              ),
              const Gap(Spacing.normal),
              if (showReleaseSalaryButton || showEditButton) const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  if (showEditButton) ...[
                    Expanded(child: CommonTileButton(onTap: onEditTap, text: context.localizations.edit)),
                  ],
                  if (showReleaseSalaryButton && showEditButton)
                    const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  if (showReleaseSalaryButton)
                    Expanded(
                      child: CommonTileButton(onTap: onReleaseTap, text: AppLocalizations.of(context).releaseSalary),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

void showBankDetailsDialog({required BuildContext context, required BankDetails data}) {
  showDialog<void>(
    context: context,
    builder: (context) {
      final colorScheme = context.colorScheme;
      final textTheme = context.textTheme;
      final localizations = context.localizations;

      return CustomAlertDialog(
        title: localizations.bankDetails,
        description: '',
        descriptionWidget: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _BankInfoTile(
              label: localizations.bankName,
              value: data.bankName ?? '-',
              textTheme: textTheme,
              colorScheme: colorScheme,
            ),
            const Gap(Spacing.xSmall),
            _BankInfoTile(
              label: localizations.accountNumber,
              value: data.accountNumber ?? '-',
              textTheme: textTheme,
              colorScheme: colorScheme,
            ),
            const Gap(Spacing.xSmall),
            _BankInfoTile(
              label: localizations.accountHolderName,
              value: data.accountHolderName ?? '-',
              textTheme: textTheme,
              colorScheme: colorScheme,
            ),
            const Gap(Spacing.xSmall),
            _BankInfoTile(
              label: localizations.swiftCode,
              value: data.swiftCode ?? '-',
              textTheme: textTheme,
              colorScheme: colorScheme,
            ),
          ],
        ),
      );
    },
  );
}

class _BankInfoTile extends StatelessWidget {
  const _BankInfoTile({required this.label, required this.value, required this.textTheme, required this.colorScheme});

  final String label;
  final String value;
  final TextTheme textTheme;
  final ColorScheme colorScheme;

  @override
  Widget build(BuildContext context) {
    return Column(
      spacing: Spacing.small,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurfaceVariant)),
        Container(
          padding: const EdgeInsets.all(Spacing.small),
          decoration: BoxDecoration(
            color: colorScheme.surfaceContainer,
            borderRadius: BorderRadius.circular(Spacing.xSmall.toDouble()),
            border: Border.all(color: colorScheme.outline.applyOpacity(0.1)),
          ),
          width: double.infinity,
          child: Align(
            alignment: AlignmentDirectional.centerStart,
            child: Text(value, style: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w500)),
          ),
        ),
      ],
    );
  }
}

class WageColumn extends StatelessWidget {
  const WageColumn({super.key, required this.label, required this.value, this.textStyle});

  final String label;
  final String? value;
  final TextStyle? textStyle;

  @override
  Widget build(BuildContext context) {
    if (value == null) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Text(label, style: textStyle),
        const Gap(Spacing.xSmall),
        Text(value!, style: context.textTheme.bodySmall),
      ],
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
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.normal.copyWith(bottom: Spacing.none),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        IconShimmer(size: 48), // CircleAvatar shimmer
                        Gap(Spacing.normal),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              TextShimmer(width: 140), // Guard name
                            ],
                          ),
                        ),
                        IconShimmer(size: 22), // Bank icon shimmer
                      ],
                    ),
                    const Gap(Spacing.medium),
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final itemWidth = (constraints.maxWidth - (Spacing.medium * 2)) / 3;
                        return Wrap(
                          spacing: Spacing.medium,
                          runSpacing: Spacing.small,
                          children: [
                            // Basic Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  TextShimmer(width: 60), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 80), // Value
                                ],
                              ),
                            ),
                            // Gross Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  TextShimmer(width: 65), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 75), // Value
                                ],
                              ),
                            ),
                            // Net Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  TextShimmer(width: 55), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 70), // Value
                                ],
                              ),
                            ),
                            // Overtime Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  TextShimmer(width: 75), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 65), // Value
                                ],
                              ),
                            ),
                            // Hourly Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  TextShimmer(width: 70), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 60), // Value
                                ],
                              ),
                            ),
                          ],
                        );
                      },
                    ),
                  ],
                ),
              ),
              const Gap(Spacing.normal),
              const CommonDivider(paddingSize: Spacing.none),
              const Padding(
                padding: PaddingValue.small,
                child: Center(child: TextShimmer(width: 48)),
              ), // Edit button shimmer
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
        description: localizations.deleteDesc,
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
