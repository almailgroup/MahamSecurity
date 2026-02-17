import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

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
    final isEditPayrollData =
        ((data.guardDetails?.isDeleted == 1 && !(data.isReleasedAllMonthSalary ?? false) ||
            data.guardDetails?.isDeleted != 1) &&
        (data.hasValidWorkPeriod ?? false));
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
                        (data.guardDetails?.profileImage).isNullOrEmpty
                            ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                            : Container(
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(color: context.colorScheme.onSecondaryContainer),
                                ),
                                child: ClipOval(
                                  child: NetworkImageBuilder(
                                    imageUrl:
                                        '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${(data.guardDetails?.profileImage)}',
                                    fit: BoxFit.cover,
                                    height: 48,
                                    width: 48,
                                    placeholderBuilder: (context) => const UserAvatar(),
                                  ),
                                ),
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
                          child: SvgImageFromAsset(SvgIcons.icnBank, height: 22, color: colorScheme.onSurface),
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
                  if (showEditButton && isEditPayrollData) ...[
                    Expanded(
                      child: CommonTileButton(onTap: onEditTap, text: context.localizations.edit),
                    ),
                  ],
                  if (showReleaseSalaryButton && showEditButton && isEditPayrollData)
                    SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  if (showReleaseSalaryButton)
                    Expanded(
                      child: CommonTileButton(onTap: onReleaseTap, text: localizations.payslips),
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
            BankInfoTile(
              label: localizations.bankName,
              value: data.bankName ?? '-',
              textTheme: textTheme,
              colorScheme: colorScheme,
            ),
            const Gap(Spacing.xSmall),
            BankInfoTile(
              label: localizations.accountNumber,
              value: data.accountNumber ?? '-',
              textTheme: textTheme,
              colorScheme: colorScheme,
            ),
            const Gap(Spacing.xSmall),
            BankInfoTile(
              label: localizations.accountHolderName,
              value: data.accountHolderName ?? '-',
              textTheme: textTheme,
              colorScheme: colorScheme,
            ),
            const Gap(Spacing.xSmall),
            BankInfoTile(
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

class BankInfoTile extends StatelessWidget {
  const BankInfoTile({
    super.key,
    required this.label,
    required this.value,
    required this.textTheme,
    required this.colorScheme,
  });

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
        Text(label, style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurface)),
        Container(
          padding: const EdgeInsets.all(Spacing.small),
          decoration: BoxDecoration(
            color: colorScheme.surfaceContainerHighest,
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
  const WageColumn({super.key, required this.label, required this.value, this.textStyle, this.isLoading});

  final String label;
  final String? value;
  final TextStyle? textStyle;
  final bool? isLoading;

  @override
  Widget build(BuildContext context) {
    if (value == null) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Text(label, style: textStyle, textAlign: TextAlign.center),
        const Gap(Spacing.xSmall),
        (isLoading ?? false) ? const TextShimmer(width: 30) : Text(value!, style: context.textTheme.bodySmall),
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
                        IconShimmer(),
                        Gap(Spacing.normal),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              TextShimmer(width: 140), // Guard name
                              TextShimmer(width: 140), // Guard email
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
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  TextShimmer(width: 80), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 50), // Value
                                ],
                              ),
                            ),
                            // Gross Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  TextShimmer(width: 80), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 50), // Value
                                ],
                              ),
                            ),
                            // Net Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  TextShimmer(width: 80), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 50), // Value
                                ],
                              ),
                            ),
                            // Overtime Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  TextShimmer(width: 80), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 50), // Value
                                ],
                              ),
                            ),

                            // Hourly Wage shimmer
                            SizedBox(
                              width: itemWidth,
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  TextShimmer(width: 80), // Label
                                  Gap(Spacing.xSmall),
                                  TextShimmer(width: 50), // Value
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
              Row(
                children: [
                  const Expanded(child: Center(child: TextShimmer(width: 100))),
                  SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  const Expanded(child: Center(child: TextShimmer(width: 100))),
                ],
              ),
              // Edit button shimmer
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
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}
