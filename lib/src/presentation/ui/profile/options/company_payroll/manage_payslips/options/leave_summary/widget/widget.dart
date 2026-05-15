import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class LeaveSummaryListItem extends StatelessWidget {
  final LeaveResponseData data;

  const LeaveSummaryListItem({super.key, required this.data});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();

    return CommonCard(
      padding: PaddingValue.normal,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              (data.userId?.profileImage).isNullOrEmpty
                  ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                  : Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: context.colorScheme.onSecondaryContainer),
                      ),
                      child: ClipOval(
                        child: NetworkImageBuilder(
                          imageUrl:
                              '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${(data.userId?.profileImage)}',
                          fit: BoxFit.cover,
                          height: 48,
                          width: 48,
                          placeholderBuilder: (context) => const UserAvatar(),
                        ),
                      ),
                    ),
              const Gap(Spacing.small),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(data.userId?.name?.capitalize ?? '', style: textTheme.titleMedium),
                    Text(data.userId?.email ?? ''),
                  ],
                ),
              ),
              const Gap(Spacing.small),
              TextButton(
                onPressed: () {},
                style: ButtonStyle(
                  backgroundColor: WidgetStatePropertyAll(data.status?.color),
                  foregroundColor: WidgetStatePropertyAll(colorScheme.onPrimary),
                  visualDensity: VisualDensity.compact,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                child: Text(
                  data.status?.name ?? '',
                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onPrimary, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
          Divider(color: colorScheme.onSurface.applyOpacity(0.08), height: Spacing.large),

          Row(
            children: [
              Expanded(
                child: _CommonTextWidget(title: '${l10n.leaveType}:', value: data.leaveType?.getLocalizedValue() ?? ''),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: _CommonTextWidget(title: '${l10n.totalDays}:', value: data.totalDays?.toString() ?? ''),
              ),
            ],
          ),
          if (!data.approvedAt.isNullOrEmpty) ...[
            const Gap(Spacing.small),
            _CommonTextWidget(
              title: '${l10n.approvedDate}:',
              value: DateFormat(
                'MMMM dd, yyyy',
                commonRepo.getLanguageCode() ?? 'en',
              ).format(DateTime.parse(data.approvedAt ?? '').toCompanyTimeZone(timezone)),
            ),
          ],
          if (data.rejectionReason != null) ...[
            const Gap(Spacing.small),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${l10n.rejectionReason}: ', style: textTheme.labelLarge),
                Expanded(child: Text(data.rejectionReason ?? '')),
              ],
            ),
          ],
          if (!data.leaveDate.isNullOrEmpty) ...[
            const Gap(Spacing.small),
            Text('${l10n.leaveDate}: ', style: textTheme.labelLarge),
            Wrap(
              spacing: Spacing.small,
              children: List.generate(
                data.leaveDate!.length,
                (index) => Chip(
                  labelStyle: textTheme.bodySmall,
                  labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
                  padding: PaddingValue.zero,
                  visualDensity: VisualDensity.compact,
                  label: Text(
                    '${DateFormat('MMMM dd, yyyy', commonRepo.getLanguageCode() ?? 'en').format(DateTime.parse(data.leaveDate![index].date ?? '').toCompanyTimeZone(timezone))} (${LeaveOptions.values.firstWhere((element) => element.value == data.leaveDate![index].durationType).getLocalizedValue()})',
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _CommonTextWidget extends StatelessWidget {
  final String title;
  final String value;

  const _CommonTextWidget({required this.title, required this.value});

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: textTheme.labelLarge),
        Text(value),
      ],
    );
  }
}

class LeaveSummaryListItemShimmer extends StatelessWidget {
  const LeaveSummaryListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return CommonCard(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.xMedium, vertical: Spacing.normal),

      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              IconShimmer(),
              Gap(Spacing.small),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [TextShimmer(width: 120), TextShimmer(width: 100)],
                ),
              ),
              Gap(Spacing.small),
              BoxShimmer(width: 100, height: 30, radius: 20),
            ],
          ),
          const CommonDivider(paddingSize: Spacing.large),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const TextShimmer(width: 100),
              TextShimmer(width: context.width),
            ],
          ),
          const Gap(Spacing.small),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const TextShimmer(width: 100),
                    TextShimmer(width: context.width),
                  ],
                ),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const TextShimmer(width: 100),
                    TextShimmer(width: context.width),
                  ],
                ),
              ),
            ],
          ),
          const Gap(Spacing.small),

          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const TextShimmer(width: 100),
              TextShimmer(width: context.width),
            ],
          ),
        ],
      ),
    );
  }
}
