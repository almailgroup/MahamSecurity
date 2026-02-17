import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class ProcessPayrollArgs {
  final String? id;
  final int? month;
  final int? year;

  const ProcessPayrollArgs({this.id, this.month, this.year});

  Map<String, dynamic> toMap() {
    return {'id': id, 'month': month, 'year': year};
  }

  factory ProcessPayrollArgs.fromMap(Map<String, dynamic> map) {
    return ProcessPayrollArgs(id: map['id'] as String?, month: map['month'] as int?, year: map['year'] as int?);
  }
}

class SliverProcessPayroll extends StatelessWidget {
  const SliverProcessPayroll({super.key, required this.itemCount, required this.itemBuilder});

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
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class ProcessPayrollItemView extends StatelessWidget {
  const ProcessPayrollItemView({
    super.key,
    required this.data,
    required this.isSelected,
    required this.onChanged,
  });

  final MonthlyPayrollSummaryData data;
  final bool isSelected;
  final ValueChanged<bool?> onChanged;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    final hasBankDetails = !(data.payrollSetting?.bankDetails?.id.isNullOrEmpty ?? true);
    final isSalaryGiven = data.isSalaryGiven ?? false;
    final isEmailSent = data.isEmailSent ?? false;

    final canRelease = !isSalaryGiven && hasBankDetails;
    final canEmail = isSalaryGiven && !isEmailSent;
    final canSelect = (canRelease || canEmail) && hasBankDetails;

    return Row(
      children: [
        Expanded(
          child: GestureDetector(
            onTap: () {
              if (canSelect) {
                onChanged(!isSelected);
              }
            },
            child: CommonCard(
              child: Padding(
                padding: const EdgeInsetsDirectional.only(
                  start: Spacing.normal,
                  end: Spacing.normal,
                  top: Spacing.normal,
                  bottom: Spacing.normal,
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.start,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      spacing: Spacing.normal,
                      children: [
                        (data.guard?.profileImage).isNullOrEmpty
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
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(data.guard?.name ?? '', style: context.textTheme.titleMedium),
                              const Gap(Spacing.xSmall),
                              Text(data.guard?.email ?? '', style: context.textTheme.titleSmall),
                              const Gap(Spacing.xSmall),
                              CommonDivider(
                                paddingSize: Spacing.none,
                                color: context.colorScheme.outline.applyOpacity(0.1),
                              ),
                            ],
                          ),
                        ),
                        if (canSelect)
                          Checkbox(value: isSelected, onChanged: onChanged),
                      ],
                    ),
                    const Gap(Spacing.xMedium),
                    Text(localizations.guardDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                    const Gap(Spacing.xSmall),
                    Text('${localizations.guardType}: ${data.guard?.guardDetails?.guardType?.title ?? '-'}'),
                    Text('${localizations.netSalary}: ${data.payrollSummary?.netSalary.toString() ?? '-'}'),
                    Text('${localizations.payslipReleased}: ${isSalaryGiven ? localizations.yesLabel : localizations.noLabel}'),
                    Text('${localizations.emailSent}: ${isEmailSent ? localizations.yesLabel : localizations.noLabel}'),
                    if (!hasBankDetails)
                      Text(localizations.noBankDetailsCaps, style: context.textTheme.bodyMedium?.copyWith(color: Colors.red)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class ProcessPayrollShimmer extends StatelessWidget {
  const ProcessPayrollShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Padding(
            padding: EdgeInsets.all(Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 120),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 160),
                          Gap(Spacing.xSmall),
                          CommonDivider(paddingSize: Spacing.none),
                        ],
                      ),
                    ),
                    IconShimmer(radius: 5,size: 20,),
                    Gap(Spacing.normal),
                  ],
                ),
                Gap(Spacing.medium),
                TextShimmer(width: 200),
                Gap(Spacing.small),
                TextShimmer(width: 180),
                Gap(Spacing.small),
                TextShimmer(width: 160),
                Gap(Spacing.small),
                TextShimmer(width: 150),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
