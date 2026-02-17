import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class ReviewAllEmployeeContent extends StatelessWidget {
  final MonthlyPayrollSummaryData data;

  const ReviewAllEmployeeContent({super.key, required this.data});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final workingDays = data.summary?.totalWorkingDays ?? 0;
    final presentDays = data.summary?.totalPresentDays ?? 0;
    final percentage = workingDays > 0 ? '${((presentDays / workingDays) * 100).toRound.toStringAsFixed(2)}%' : '0%';
    final basicWage =
        ((data.payrollSetting?.basicWage ?? 0) +
        (data.payrollSetting?.netWage ?? 0) +
        (data.payrollSetting?.netWage ?? 0));
    return CommonCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(
              start: Spacing.normal,
              end: Spacing.normal,
              top: Spacing.normal,
              bottom: Spacing.normal,
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                data.guard!.profileImage.isNullOrEmpty
                    ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                    : Container(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(color: context.colorScheme.onSecondaryContainer),
                        ),
                        child: ClipOval(
                          child: NetworkImageBuilder(
                            imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.guard?.profileImage}',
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
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child: Text(data.guard?.name ?? '', style: context.textTheme.titleMedium)),
                          Container(
                            padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.xSmall),
                            decoration: BoxDecoration(
                              border: Border.all(
                                color: (data.isSalaryGiven ?? false)
                                    ? StatusColor.of(context).success
                                    : colorScheme.error,
                              ),
                              color: (data.isSalaryGiven ?? false)
                                  ? StatusColor.of(context).success.applyOpacity(0.1)
                                  : colorScheme.error.applyOpacity(0.1),
                              borderRadius: ShapeBorderRadius.xSmall,
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                (data.isSalaryGiven ?? false)
                                    ? Icon(
                                        Icons.check_circle_outlined,
                                        size: 16,
                                        color: StatusColor.of(context).success,
                                      )
                                    : Icon(Icons.close, size: 16, color: colorScheme.error),
                                const Gap(Spacing.xSmall),
                                Text(
                                  (data.isSalaryGiven ?? false) ? 'Paid' : 'Pending',
                                  style: context.textTheme.bodyMedium?.copyWith(
                                    color: (data.isSalaryGiven ?? false)
                                        ? StatusColor.of(context).success
                                        : colorScheme.error,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      Text(
                        data.guard?.guardDetails?.guardNumber ?? '',
                        style: context.textTheme.bodySmall?.copyWith(color: colorScheme.surfaceContainerHigh),
                      ),
                      CommonDivider(paddingSize: Spacing.small, color: colorScheme.outline.applyOpacity(0.1)),
                      iconTextRow(
                        icon: Icons.email,
                        text: data.guard?.email ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurface,
                      ),
                      iconTextRow(
                        icon: Icons.phone,
                        text: data.guard?.mobile ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurface,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l10n.bankDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                const Gap(Spacing.xSmall),
                Text(
                  l10n.account(
                    (data.payrollSetting?.bankDetails?.accountNumber?.isNullOrEmpty ?? false)
                        ? 'N/A'
                        : data.payrollSetting?.bankDetails?.accountNumber ?? '-',
                  ),
                ),
                Text(
                  l10n.accountName(
                    (data.payrollSetting?.bankDetails?.accountHolderName?.isNullOrEmpty ?? false)
                        ? 'N/A'
                        : data.payrollSetting?.bankDetails?.accountHolderName?.capitalize ?? '-',
                  ),
                ),
                Text(
                  l10n.bankAccountName(
                    (data.payrollSetting?.bankDetails?.bankName?.isNullOrEmpty ?? false)
                        ? 'N/A'
                        : data.payrollSetting?.bankDetails?.bankName?.capitalize ?? '-',
                  ),
                ),
                Text(
                  l10n.swift(
                    (data.payrollSetting?.bankDetails?.swiftCode?.isNullOrEmpty ?? false)
                        ? 'N/A'
                        : data.payrollSetting?.bankDetails?.swiftCode ?? '-',
                  ),
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l10n.department, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                const Gap(Spacing.xSmall),
                Text(data.guard?.guardDetails?.guardType?.title ?? '-'),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l10n.attendance, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                const Gap(Spacing.xSmall),
                Row(
                  children: [
                    SvgImageFromAsset(SvgIcons.icnCalendar, color: colorScheme.primary, height: 20),
                    const Gap(Spacing.xSmall),
                    Text('$presentDays/$workingDays'),
                    Text(
                      ' ($percentage)',
                      style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.surfaceContainerHigh),
                    ),
                  ],
                ),
                // Text(percentage),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(l10n.leaves, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    const Gap(Spacing.xSmall),
                    Text(
                      l10n.total(data.summary?.totalLeaves ?? '0'),
                      style: context.textTheme.titleMedium?.copyWith(fontSize: 14),
                    ),
                  ],
                ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(l10n.paid(data.summary?.leaves?.paid ?? '0')),
                    Text(l10n.floaterLeaves(data.summary?.leaves?.floater ?? '0')),
                  ],
                ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(l10n.unpaid(data.summary?.leaves?.unpaid ?? '0')),
                    Text(l10n.compOffsData(data.summary?.leaves?.compOffs ?? '0')),
                  ],
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l10n.salarySummary, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                const Gap(Spacing.xSmall),
                Row(
                  children: [
                    Text(l10n.basicWageData('\$$basicWage')),
                    const Gap(Spacing.xSmall),
                    Flexible(
                      child: Text(
                        l10n.perDay('\$${data.payrollSummary?.perDayWage ?? '0'}'),
                        style: context.textTheme.bodySmall?.copyWith(color: colorScheme.surfaceContainerHigh),
                      ),
                    ),
                  ],
                ),
                Row(
                  children: [
                    Text(l10n.presentDayWage('\$${data.payrollSummary?.presentDaysWage.toRound ?? '0'}')),
                    const Gap(Spacing.xSmall),
                    Flexible(
                      child: Text(
                        l10n.presentDays(data.summary?.totalPresentDays ?? '0'),
                        style: context.textTheme.bodySmall?.copyWith(color: colorScheme.surfaceContainerHigh),
                      ),
                    ),
                  ],
                ),
                Row(
                  children: [
                    Text(
                      AppLocalizations.of(
                        context,
                      ).overtimeMin('\$${data.payrollSummary?.overTimeAmount.toRound ?? '0'}'),
                    ),
                    const Gap(Spacing.xSmall),
                    Flexible(
                      child: Text(
                        l10n.overtimeWages(formatDuration(data.summary?.overtimeMinutes ?? 0)),
                        style: context.textTheme.bodySmall?.copyWith(color: colorScheme.surfaceContainerHigh),
                      ),
                    ),
                  ],
                ),
                Text(l10n.bonusData('\$${data.bonus ?? '0'}')),
                Text(l10n.deduction('\$${data.payrollSummary?.unpaidLeaveCut.toRound ?? '0'}')),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
            child: Text(
              l10n.netSalaryData('\$${data.payrollSummary?.netSalary.toRound ?? '0'}'),
              style: context.textTheme.titleMedium?.copyWith(fontSize: 14),
            ),
          ),
        ],
      ),
    );
  }
}

Widget iconTextRow({
  IconData? icon,
  Widget? iconWidget,
  required String text,
  required Color color,
  required Color textColor,
}) {
  assert(icon != null || iconWidget != null, 'Either icon or iconWidget must be provided');
  return Row(
    crossAxisAlignment: CrossAxisAlignment.center,
    children: [
      if (icon != null) Icon(icon, size: 16, color: color) else if (iconWidget != null) iconWidget,
      const Gap(Spacing.small),
      Expanded(
        child: Text(text, style: TextStyle(color: textColor)),
      ),
    ],
  );
}

class SliverSalarySummaryList extends StatelessWidget {
  const SliverSalarySummaryList({
    super.key,
    required this.itemCount,
    required this.itemBuilder,
    required this.topSpacing,
  });

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;
  final double topSpacing;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large).copyWith(top: topSpacing),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class SalarySummeryItemShimmer extends StatelessWidget {
  const SalarySummeryItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              /// Guard Section Shimmer
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.medium),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [TextShimmer(width: 140), TextShimmer(width: 60)],
                          ), // Guard name
                          Gap(Spacing.xSmall),
                          CommonDivider(paddingSize: Spacing.none),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 90),
                          TextShimmer(width: 130),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              /// Site Details Section Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 100),
                    Gap(Spacing.small),
                    _IconTextRowShimmer(),
                    _IconTextRowShimmer(),
                    _IconTextRowShimmer(),
                  ],
                ),
              ),

              /// Shift Details Section Shimmer
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [TextShimmer(width: 100), Gap(Spacing.small), _IconTextRowShimmer(), _IconTextRowShimmer()],
                ),
              ),

              /// salary summery shimmer
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 100),
                    Gap(Spacing.small),
                    _IconTextRowShimmer(),
                    _IconTextRowShimmer(),
                    _IconTextRowShimmer(),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _IconTextRowShimmer extends StatelessWidget {
  const _IconTextRowShimmer();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconShimmer(size: 20), // Icon shimmer
          Gap(Spacing.xSmall),
          TextShimmer(width: 100), // Text shimmer
        ],
      ),
    );
  }
}

class MonthlySalaryArgs {
  final int? month;
  final int? year;

  const MonthlySalaryArgs({this.month, this.year});

  Map<String, dynamic> toMap() {
    return {'month': month, 'year': year};
  }

  factory MonthlySalaryArgs.fromMap(Map<String, dynamic> map) {
    return MonthlySalaryArgs(month: map['month'] as int, year: map['year'] as int);
  }
}
