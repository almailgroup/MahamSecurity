import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';
import 'package:security_saas/src/data/services/network/response/payroll_setting_history_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class PayrollGuardHeaderCard extends StatelessWidget {
  const PayrollGuardHeaderCard({super.key, required this.guardDetails});

  final GuardData? guardDetails;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final name = guardDetails?.name ?? '-';
    final email = guardDetails?.email ?? '-';
    final mobile = guardDetails?.mobile ?? '-';

    return CommonCard(
      child: Padding(
        padding: PaddingValue.normal,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            (guardDetails?.profileImage).isNullOrEmpty
                ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                : Container(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: colorScheme.onSecondaryContainer),
                    ),
                    child: ClipOval(
                      child: NetworkImageBuilder(
                        imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${guardDetails?.profileImage}',
                        fit: BoxFit.cover,
                        height: 56,
                        width: 56,
                        placeholderBuilder: (context) => const UserAvatar(),
                      ),
                    ),
                  ),
            const Gap(Spacing.normal),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _InfoRow(
                    icon: Icons.person_outline,
                    text: name,
                    textStyle: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                  ),
                  const Gap(Spacing.xSmall),
                  _InfoRow(icon: Icons.email_outlined, text: email),
                  const Gap(Spacing.xSmall),
                  _InfoRow(icon: Icons.phone_outlined, text: mobile),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.icon, required this.text, this.textStyle});

  final IconData icon;
  final String text;
  final TextStyle? textStyle;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: colorScheme.onSurface.applyOpacity(0.7)),
        const Gap(Spacing.small),
        Expanded(
          child: Text(
            text,
            style: textStyle ?? context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.85)),
          ),
        ),
      ],
    );
  }
}

class SalaryRevisionTimeline extends StatelessWidget {
  const SalaryRevisionTimeline({super.key, required this.history});

  final List<PayrollSettingHistoryItem> history;

  @override
  Widget build(BuildContext context) {
    if (history.isEmpty) return const SizedBox.shrink();

    return Column(
      children: List.generate(history.length, (index) {
        final item = history[index];
        final isLast = index == history.length - 1;
        final isCurrent = item.isCurrent == true || (item.isCurrent == null && index == 0);

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 28,
                child: Column(
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: context.colorScheme.surfaceContainerHighest,
                        border: Border.all(color: context.colorScheme.onSurface.applyOpacity(0.25)),
                      ),
                      child: Icon(
                        Icons.show_chart_rounded,
                        size: 14,
                        color: context.colorScheme.onSurface.applyOpacity(0.75),
                      ),
                    ),
                    if (!isLast)
                      Expanded(
                        child: Container(
                          width: 1.5,
                          margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                          color: context.colorScheme.onSurface.applyOpacity(0.2),
                        ),
                      ),
                  ],
                ),
              ),
              const Gap(Spacing.normal),
              Expanded(
                child: Padding(
                  padding: EdgeInsets.only(bottom: isLast ? 0 : Spacing.normal),
                  child: SalaryRevisionCard(item: item, isCurrent: isCurrent),
                ),
              ),
            ],
          ),
        );
      }),
    );
  }
}

class SalaryRevisionCard extends StatelessWidget {
  const SalaryRevisionCard({super.key, required this.item, required this.isCurrent});

  final PayrollSettingHistoryItem item;
  final bool isCurrent;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final localizations = context.localizations;
    final successColor = StatusColor.of(context).success;
    final currency = localizations.usd;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    return CommonCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: PaddingValue.normal.copyWith(bottom: Spacing.small),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        localizations.salaryRevision,
                        style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ),
                    if (isCurrent)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
                        decoration: BoxDecoration(
                          color: successColor.applyOpacity(0.15),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: successColor.applyOpacity(0.35)),
                        ),
                        child: Text(
                          localizations.currentSalary,
                          style: textTheme.labelSmall?.copyWith(color: successColor, fontWeight: FontWeight.w600),
                        ),
                      ),
                  ],
                ),
                const Gap(Spacing.xSmall),
                if (item.effectedDate != null)
                  Text(
                    '${localizations.effectiveDate}: ${DateFormat('MMM yyyy').format(item.effectedDate!.toCompanyTimeZone(timezone))}',
                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.65)),
                  ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          Padding(
            padding: PaddingValue.normal,
            child: Row(
              children: [
                Expanded(
                  child: _WageMetric(
                    label: localizations.basicWage.toUpperCase(),
                    value: '$currency ${item.basicWage ?? 0}',
                  ),
                ),
                Text('+', style: textTheme.titleMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.5))),
                Expanded(
                  child: _WageMetric(
                    label: localizations.grossWage.toUpperCase(),
                    value: '$currency ${item.grossWage ?? 0}',
                  ),
                ),
                Text('=', style: textTheme.titleMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.5))),
                Expanded(
                  child: _WageMetric(
                    label: localizations.netWage.toUpperCase(),
                    value: '$currency ${item.netWage ?? 0}',
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _WageMetric extends StatelessWidget {
  const _WageMetric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return Column(
      children: [
        Text(
          label,
          textAlign: TextAlign.center,
          style: textTheme.labelSmall?.copyWith(
            color: colorScheme.onSurface.applyOpacity(0.55),
            fontWeight: FontWeight.w600,
            letterSpacing: 0.2,
          ),
        ),
        const Gap(Spacing.xSmall),
        Text(
          value,
          textAlign: TextAlign.center,
          style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
        ),
      ],
    );
  }
}

class PayrollGuardDetailsShimmer extends StatelessWidget {
  const PayrollGuardDetailsShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const Column(
      children: [
        CommonCard(
          child: Padding(
            padding: PaddingValue.normal,
            child: Row(
              children: [
                IconShimmer(size: 56),
                Gap(Spacing.normal),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      TextShimmer(width: 140),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 180),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 120),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        Gap(Spacing.large),
        CommonCard(
          child: Padding(
            padding: PaddingValue.normal,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextShimmer(width: 120),
                Gap(Spacing.small),
                TextShimmer(width: 160),
                Gap(Spacing.medium),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [TextShimmer(width: 70), TextShimmer(width: 70), TextShimmer(width: 70)],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
