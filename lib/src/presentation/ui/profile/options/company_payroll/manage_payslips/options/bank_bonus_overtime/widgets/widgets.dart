import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class BankBonusOvertimeArgs {
  final String? id;
  final int? month;
  final int? year;

  const BankBonusOvertimeArgs({this.id, this.month, this.year});

  Map<String, dynamic> toMap() {
    return {'id': id, 'month': month, 'year': year};
  }

  factory BankBonusOvertimeArgs.fromMap(Map<String, dynamic> map) {
    return BankBonusOvertimeArgs(id: map['id'] as String?, month: map['month'] as int?, year: map['year'] as int?);
  }
}

class SliverBankBonusOvertimeList extends StatelessWidget {
  const SliverBankBonusOvertimeList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class BankBonusOvertimeItemView extends StatelessWidget {
  const BankBonusOvertimeItemView({super.key, required this.data, this.showBankDetails = false});

  final BankBonusOvertimeResponse data;
  final bool showBankDetails;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final localizations = context.localizations;
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsetsDirectional.only(
              start: Spacing.normal,
              end: Spacing.normal,
              top: Spacing.normal,
              bottom: Spacing.normal,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  spacing: Spacing.normal,
                  children: [
                    data.profileImage.isNullOrEmpty
                        ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                        : Container(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: colorScheme.onSecondaryContainer),
                            ),
                            child: ClipOval(
                              child: NetworkImageBuilder(
                                imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.profileImage}',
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
                          Text(data.name ?? '', style: context.textTheme.titleMedium),
                          const Gap(Spacing.xSmall),
                          Text(data.email ?? '', style: context.textTheme.titleSmall),
                          const Gap(Spacing.xSmall),
                          CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                        ],
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.medium),
                if (showBankDetails) ...[
                  Text(localizations.bankDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                  const Gap(Spacing.xSmall),
                  Text('${localizations.accountHolderName}: ${_safeValue(data.bankDetails?.accountHolderName)}'),
                  Text('${localizations.accountNumber}: ${_safeValue(data.bankDetails?.accountNumber)}'),
                  Text('${localizations.bankName}: ${_safeValue(data.bankDetails?.bankName)}'),
                  Text('${localizations.swiftCode}: ${_safeValue(data.bankDetails?.swiftCode)}'),
                ] else ...[
                  Text('${localizations.bonus}: \$${_safeBonusValue(data.salaryData?.bonus.toString())}'),
                  Text(
                    '${localizations.overtime}: ${_safeBonusValue(formatDuration(data.salaryData?.overtimeMinutes ?? 0))}',
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _safeValue(String? value) {
    return value?.trim().isNotEmpty == true ? value! : '-';
  }

  String _safeBonusValue(String? value) {
    return value?.trim().isNotEmpty == true ? value! : '0';
  }
}

class BankBonusOvertimeShimmer extends StatelessWidget {
  const BankBonusOvertimeShimmer({super.key, this.showBankDetails = false});

  final bool showBankDetails;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsets.all(Spacing.normal),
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
                          TextShimmer(width: 120),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 160),
                          Gap(Spacing.xSmall),
                          CommonDivider(paddingSize: Spacing.none),
                        ],
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.medium),
                if (showBankDetails) ...[
                  const TextShimmer(width: 90),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                ] else ...[
                  const TextShimmer(width: 120),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 100),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
