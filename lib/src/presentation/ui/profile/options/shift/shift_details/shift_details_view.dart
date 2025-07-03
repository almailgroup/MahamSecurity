import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

import '../widgets/widgets.dart';

class ShiftDetailsView extends StatefulWidget {
  final GuardShiftData? data;

  const ShiftDetailsView({super.key, this.data});

  @override
  State<ShiftDetailsView> createState() => _ShiftDetailsViewState();
}

class _ShiftDetailsViewState extends State<ShiftDetailsView> {

  @override
  Widget build(BuildContext context) {
  double commonWidth = 80;
    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).shiftDetails),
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
                        Icon(Icons.apartment_outlined, color: context.colorScheme.primary, size: 20),
                        Text(AppLocalizations.of(context).shiftDetails, style: context.textTheme.labelLarge),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.schedule_outlined,
                      title: '${AppLocalizations.of(context).shift}: ',
                      subTitle:
                          '${convertTo12HourFormat(widget.data?.shift?.startTime ?? '')} to ${convertTo12HourFormat(widget.data?.shift?.endTime ?? '')}',
                    ),
                    ShiftRow(
                      icon: Icons.badge_outlined,
                      title: '${AppLocalizations.of(context).shiftName}:',
                      subTitle: widget.data?.shift?.shiftName?.capitalize ?? '',
                    ),
                    ShiftRow(
                      icon: Icons.calendar_today_outlined,
                      title: '${AppLocalizations.of(context).fromDate}:',
                      subTitle: widget.data?.fromDate?.toLocalString('yyyy-MM-dd') ?? '',
                    ),
                    ShiftRow(
                      icon: Icons.calendar_today_outlined,
                      title: '${AppLocalizations.of(context).toDate}:',
                      subTitle: widget.data?.fromDate?.toLocalString('yyyy-MM-dd') ?? '',
                    ),
                    ShiftRow(
                      icon: Icons.location_on_outlined,
                      title: '${AppLocalizations.of(context).address}:',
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
                        Icon(Icons.engineering, color: context.colorScheme.primary, size: 20),
                        Text(AppLocalizations.of(context).guardDetails, style: context.textTheme.labelLarge),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.person_outline,
                      title: '${AppLocalizations.of(context).name}:',
                      subTitle: widget.data?.guard?.name?.capitalize ?? '',
                      titleWidth: commonWidth,
                    ),
                    ShiftRow(
                      icon: Icons.email_outlined,
                      title: '${AppLocalizations.of(context).email}:',
                      subTitle: widget.data?.guard?.email?.capitalize ?? '',
                      titleWidth: commonWidth,

                    ),
                    ShiftRow(
                      icon: Icons.phone,
                      title: AppLocalizations.of(context).mobile,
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
                        Icon(Icons.apartment_outlined, color: context.colorScheme.primary, size: 20),
                        Text(AppLocalizations.of(context).siteDetails, style: context.textTheme.labelLarge),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.badge_outlined,
                      title: '${AppLocalizations.of(context).name}:',
                      subTitle: widget.data?.site?.name?.capitalize ?? '',
                      titleWidth: commonWidth,

                    ),
                    ShiftRow(
                      icon: Icons.email_outlined,
                      title: '${AppLocalizations.of(context).email}:',
                      subTitle: widget.data?.site?.email?.capitalize ?? '',
                      titleWidth: commonWidth,

                    ),
                    ShiftRow(
                      icon: Icons.phone,
                      title: AppLocalizations.of(context).mobile,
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
                          Text(AppLocalizations.of(context).instruction, style: context.textTheme.labelLarge),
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
                            color: context.colorScheme.onPrimary.applyOpacity(0.2),
                            child: Column(
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        '${AppLocalizations.of(context).title}: ',
                                        style: context.textTheme.bodySmall?.copyWith(
                                          color: context.colorScheme.outline.applyOpacity(0.5),
                                        ),
                                      ),
                                    ),
                                    Expanded(flex: 2, child: Text(widget.data?.instructions?[index].title ?? '',  style: context.textTheme.bodySmall)),
                                  ],
                                ),
                                const Gap(2),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        '${AppLocalizations.of(context).description}: ',
                                        style: context.textTheme.bodySmall?.copyWith(
                                          color: context.colorScheme.outline.applyOpacity(0.5),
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
