import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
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
    return Scaffold(
      appBar: const CustomAppBar(title: 'Shift Details'),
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
                        const Icon(Icons.apartment_outlined, color: Colors.transparent),
                        Text('Shift Details', style: context.textTheme.titleMedium),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.schedule_outlined,
                      title: 'Shift: ',
                      subTitle:
                          '${convertTo12HourFormat(widget.data?.shift?.startTime ?? '')} to ${convertTo12HourFormat(widget.data?.shift?.endTime ?? '')}',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.badge_outlined,
                      title: 'Shift Name:',
                      subTitle: widget.data?.shift?.shiftName?.capitalize ?? '',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.calendar_today_outlined,
                      title: 'From Date:',
                      subTitle: widget.data?.fromDate?.toLocalString('yyyy-MM-dd') ?? '',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.calendar_today_outlined,
                      title: 'To Date:',
                      subTitle: widget.data?.fromDate?.toLocalString('yyyy-MM-dd') ?? '',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.location_on_outlined,
                      title: 'Address:',
                      subTitle: widget.data?.site?.address?.fullAddress ?? '',
                      flex: 2,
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
                        Icon(Icons.engineering, color: context.colorScheme.primary),
                        Text('Guard Details', style: context.textTheme.titleMedium),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.person_outline,
                      title: 'Name:',
                      subTitle: widget.data?.guard?.name?.capitalize ?? '',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.email_outlined,
                      title: 'Email:',
                      subTitle: widget.data?.guard?.email?.capitalize ?? '',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.phone,
                      title: 'Mobile:',
                      subTitle: widget.data?.guard?.mobile?.capitalize ?? '',
                      flex: 2,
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
                        Icon(Icons.apartment_outlined, color: context.colorScheme.primary),
                        Text('Site Details', style: context.textTheme.titleMedium),
                      ],
                    ),
                    const CommonDivider(paddingSize: Spacing.small),
                    ShiftRow(
                      icon: Icons.badge_outlined,
                      title: 'Name:',
                      subTitle: widget.data?.site?.name?.capitalize ?? '',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.email_outlined,
                      title: 'Email:',
                      subTitle: widget.data?.site?.email?.capitalize ?? '',
                      flex: 2,
                    ),
                    ShiftRow(
                      icon: Icons.phone,
                      title: 'Mobile:',
                      subTitle: widget.data?.site?.mobile?.capitalize ?? '',
                      flex: 2,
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
                          Icon(Icons.description_outlined, color: context.colorScheme.primary),
                          Text('Instruction', style: context.textTheme.titleMedium),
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
                                        'Title: ',
                                        style: context.textTheme.bodyMedium?.copyWith(
                                          color: context.colorScheme.outline.applyOpacity(0.5),
                                        ),
                                      ),
                                    ),
                                    Expanded(flex: 2, child: Text(widget.data?.instructions?[index].title ?? '')),
                                  ],
                                ),
                                const Gap(2),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        'Description: ',
                                        style: context.textTheme.bodyMedium?.copyWith(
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
