import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/widgets/widgets.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

class ShiftDetailsView extends StatefulWidget {
  final GuardShiftData? data;

  const ShiftDetailsView({super.key, this.data});

  @override
  State<ShiftDetailsView> createState() => _ShiftDetailsViewState();
}

class _ShiftDetailsViewState extends State<ShiftDetailsView> {
  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final l10n = context.localizations;
    double commonWidth = 80;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.shiftDetails),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: PaddingValue.large,
          child: Column(
            children: [
              CommonCard(
                padding: PaddingValue.medium,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: Spacing.xSmall,
                  children: [
                    Row(
                      spacing: Spacing.small,
                      children: [
                        Icon(Icons.apartment_outlined, color: context.colorScheme.onPrimaryContainer, size: 20),
                        Text(l10n.shiftDetails, style: context.textTheme.labelLarge),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.schedule_outlined,
                      title: '${l10n.shift}: ',
                      subTitle:
                          '${convertTo12HourFormat(widget.data?.shift?.startTime ?? '')} to ${convertTo12HourFormat(widget.data?.shift?.endTime ?? '')}',
                    ),
                    ShiftRow(
                      icon: Icons.badge_outlined,
                      title: '${l10n.shiftName}:',
                      subTitle: widget.data?.shift?.shiftName?.capitalize ?? '',
                    ),
                    ShiftRow(
                      icon: Icons.calendar_today_outlined,
                      title: '${l10n.fromDate}:',
                      subTitle: widget.data?.fromDate?.convertUtcToZone(timezone) ?? '',
                    ),
                    ShiftRow(
                      icon: Icons.calendar_today_outlined,
                      title: '${l10n.toDate}:',
                      subTitle: widget.data?.toDate?.convertUtcToZone(timezone) ?? '',
                    ),
                    ShiftRow(
                      icon: Icons.location_on_outlined,
                      title: '${l10n.address}:',
                      subTitle: widget.data?.site?.address?.fullAddress ?? '',
                    ),
                  ],
                ),
              ),
              const Gap(Spacing.large),
              CommonCard(
                padding: PaddingValue.medium,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: Spacing.xSmall,
                  children: [
                    Row(
                      spacing: Spacing.small,
                      children: [
                        Icon(Icons.engineering, color: context.colorScheme.onPrimaryContainer, size: 20),
                        Text(l10n.employeeDetails, style: context.textTheme.labelLarge),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.person_outline,
                      title: '${l10n.name}:',
                      subTitle: widget.data?.guard?.name?.capitalize ?? '',
                      titleWidth: commonWidth,
                    ),
                    ShiftRow(
                      icon: Icons.email_outlined,
                      title: '${l10n.email}:',
                      subTitle: widget.data?.guard?.email?.capitalize ?? '',
                      titleWidth: commonWidth,
                    ),
                    ShiftRow(
                      icon: Icons.phone,
                      title: l10n.mobile,
                      subTitle: widget.data?.guard?.mobile?.capitalize ?? '',
                      titleWidth: commonWidth,
                    ),
                  ],
                ),
              ),
              const Gap(Spacing.large),
              CommonCard(
                padding: PaddingValue.medium,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: Spacing.xSmall,
                  children: [
                    Row(
                      spacing: Spacing.small,
                      children: [
                        Icon(Icons.apartment_outlined, color: context.colorScheme.onPrimaryContainer, size: 20),
                        Text(l10n.siteDetails, style: context.textTheme.labelLarge),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.badge_outlined,
                      title: '${l10n.name}:',
                      subTitle: widget.data?.site?.name?.capitalize ?? '',
                      titleWidth: commonWidth,
                    ),
                    ShiftRow(
                      icon: Icons.email_outlined,
                      title: '${l10n.email}:',
                      subTitle: widget.data?.site?.email?.capitalize ?? '',
                      titleWidth: commonWidth,
                    ),
                    ShiftRow(
                      icon: Icons.phone,
                      title: l10n.mobile,
                      subTitle: widget.data?.site?.mobile?.capitalize ?? '',
                      titleWidth: commonWidth,
                    ),
                  ],
                ),
              ),

              if (!(widget.data?.instructions?.isNullOrEmpty ?? false)) ...[
                const Gap(Spacing.large),
                CommonCard(
                  padding: PaddingValue.medium,
                  child: Column(
                    children: [
                      Row(
                        spacing: Spacing.small,
                        children: [
                          Icon(Icons.description_outlined, color: context.colorScheme.primary, size: 20),
                          Text(l10n.instruction, style: context.textTheme.labelLarge),
                        ],
                      ),
                      const CommonDivider(paddingSize: Spacing.small),

                      ListView.separated(
                        padding: EdgeInsetsDirectional.zero,
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemBuilder: (context, index) {
                          return CommonCard(
                            padding: const EdgeInsets.all(Spacing.normal),
                            color: context.colorScheme.surfaceContainerHighest,
                            child: Column(
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        '${l10n.title}: ',
                                        style: context.textTheme.bodySmall?.copyWith(
                                          color: context.colorScheme.onPrimaryContainer,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      flex: 2,
                                      child: Text(
                                        widget.data?.instructions?[index].title ?? '',
                                        style: context.textTheme.bodySmall,
                                      ),
                                    ),
                                  ],
                                ),
                                const Gap(2),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        '${l10n.description}: ',
                                        style: context.textTheme.bodySmall?.copyWith(
                                          color: context.colorScheme.onPrimaryContainer,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      flex: 2,
                                      child: IgnorePointer(
                                        ignoring: true,
                                        child: QuillReadMoreViewer(
                                          rawDescription: widget.data?.instructions?[index].description ?? '',
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          );
                        },
                        separatorBuilder: (context, index) => const Gap(Spacing.medium),
                        itemCount: widget.data?.instructions?.length ?? 0,
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
