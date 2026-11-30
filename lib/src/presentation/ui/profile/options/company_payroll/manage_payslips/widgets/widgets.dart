import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/services/network/response/manage_payslips_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class MonthStatusCardShimmer extends StatelessWidget {
  const MonthStatusCardShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        CommonCard(
          width: 120,
          borderRadius: ShapeBorderRadius.medium,
          child: Column(
            children: [
              const Expanded(
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [TextShimmer(width: 60), Gap(Spacing.small), TextShimmer(width: 80)],
                  ),
                ),
              ),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
                decoration: const BoxDecoration(
                  color: AppColors.greyColor,
                  borderRadius: BorderRadius.only(
                    topLeft: Radius.zero,
                    topRight: Radius.zero,
                    bottomLeft: Radius.circular(12),
                    bottomRight: Radius.circular(12),
                  ),
                ),
              ),
            ],
          ),
        ),
        const Gap(Spacing.small),
      ],
    );
  }
}

class ManagePayslipShimmer extends StatelessWidget {
  const ManagePayslipShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final totalWidth = context.width;
    final spacing = Spacing.small.toDouble();

    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      child: Padding(
        padding: PaddingValue.large,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const BoxShimmer(width: 100, height: 60),
            const Gap(Spacing.medium),
            SizedBox(
              height: 120,
              child: ListView.builder(
                scrollDirection: Axis.horizontal,
                padding: EdgeInsets.zero,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: 6,
                itemBuilder: (c, _) => const MonthStatusCardShimmer(),
              ),
            ),
            const Gap(Spacing.medium),

            const IntrinsicHeight(
              child: Row(
                children: [
                  Expanded(child: BoxShimmer(height: 40, width: double.infinity)),
                  SizedBox(width: Spacing.small),
                  Expanded(child: BoxShimmer(height: 40, width: double.infinity)),
                ],
              ),
            ),

            const Gap(Spacing.medium),

            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: List.generate(
                3,
                (_) => SizedBox(
                  width: (totalWidth - (2 * spacing + PaddingValue.large.horizontal)) / 3,
                  child: const BoxShimmer(height: 100, width: double.infinity),
                ),
              ),
            ),

            const Gap(Spacing.medium),

            // Card section
            const CommonCard(
              padding: PaddingValue.large,
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 30),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 80),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Column(children: [TextShimmer(width: 50), TextShimmer(width: 10)]),
                        Column(children: [TextShimmer(width: 50), TextShimmer(width: 10)]),
                        Column(children: [TextShimmer(width: 50), TextShimmer(width: 10)]),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class MonthStatusCard extends StatelessWidget {
  const MonthStatusCard({super.key, required this.data, required this.isSelected});

  final MonthlyStatusResponse data;
  final bool isSelected;

  @override
  Widget build(BuildContext context) {
    var status = (data.status ?? '').toUpperCase();

    if (_formatMonthYear(data) ==
        _formatMonthYear(MonthlyStatusResponse(month: DateTime.now().month, year: DateTime.now().year))) {
      status = 'CURRENT';
    }
    if (_checkIsFutureMonth(
      data,
    ).isAfter(_checkIsFutureMonth(MonthlyStatusResponse(month: DateTime.now().month, year: DateTime.now().year)))) {
      status = 'UPCOMING';
    }
    final color = _getColorForStatus(context, status);
    final textColor = _getColorForTextStatus(context, status);
    final textTheme = context.textTheme;
    return Row(
      children: [
        CommonCard(
          border: Border.all(color: isSelected ? context.colorScheme.primary : AppColors.greyColor),
          borderRadius: const BorderRadius.all(Radius.circular(13)),
          width: 120,
          child: Column(
            children: [
              Expanded(
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    spacing: Spacing.small,
                    children: [
                      Text(_formatMonthYear(data), style: textTheme.titleMedium),
                      Text(_formatRange(data), style: textTheme.labelMedium),
                    ],
                  ),
                ),
              ),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 4),
                decoration: BoxDecoration(
                  color: color,
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.zero,
                    topRight: Radius.zero,
                    bottomLeft: Radius.circular(12),
                    bottomRight: Radius.circular(12),
                  ),
                ),
                child: Text(
                  _getLocalizedStatus(context, status),
                  textAlign: TextAlign.center,
                  style: textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600, color: textColor),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  String _formatMonthYear(MonthlyStatusResponse data) {
    if (data.month != null && data.year != null) {
      return '${DateFormat.MMM().format(DateTime(data.year!, data.month!))} ${data.year}';
    }
    return '--';
  }

  DateTime _checkIsFutureMonth(MonthlyStatusResponse data) {
    if (data.month != null && data.year != null) {
      return DateTime(data.year!, data.month!);
    }
    return DateTime.now();
  }

  String _formatRange(MonthlyStatusResponse data) {
    if (data.month != null && data.year != null) {
      final start = DateTime(data.year!, data.month!, 1);
      final end = DateTime(data.year!, data.month! + 1, 0);
      final formatter = DateFormat('MMM dd');
      return '${formatter.format(start)} - ${formatter.format(end)}';
    }
    return '';
  }

  Color _getColorForStatus(BuildContext context, String status) {
    switch (status) {
      case 'COMPLETED':
        return AppColors.greenColor;
      case 'PARTIAL':
        return AppColors.yellowColor;
      case 'NO_EMPLOYEES':
        return AppColors.redColor;
      case 'PENDING':
        return AppColors.greyColor;
      case 'CURRENT':
        return context.colorScheme.primary;
      case 'UPCOMING':
        return AppColors.greyColor;
      default:
        return AppColors.greyColor;
    }
  }

  String _getLocalizedStatus(BuildContext context, String status) {
    switch (status) {
      case 'COMPLETED':
        return context.localizations.statusCompleted;
      case 'PARTIAL':
        return context.localizations.statusPartial;
      case 'NO_EMPLOYEES':
        return context.localizations.statusNoEmployees;
      case 'PENDING':
        return context.localizations.statusPending;
      case 'CURRENT':
        return context.localizations.statusCurrent;
      case 'UPCOMING':
        return context.localizations.statusUpcoming;
      default:
        return status;
    }
  }

  Color _getColorForTextStatus(BuildContext context, String status) {
    switch (status) {
      case 'COMPLETED':
        return context.colorScheme.onPrimary;
      case 'PARTIAL':
        return context.colorScheme.onTertiary;
      case 'NO_EMPLOYEES':
        return context.colorScheme.onPrimary;
      case 'PENDING':
        return context.colorScheme.onTertiary;
      case 'CURRENT':
        return context.colorScheme.onPrimary;
      case 'UPCOMING':
        return context.colorScheme.onTertiary;
      default:
        return context.colorScheme.onTertiary;
    }
  }
}
