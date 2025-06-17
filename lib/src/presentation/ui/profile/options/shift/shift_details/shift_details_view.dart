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
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: Column(
          children: [
            CommonCard(
              padding: PaddingValue.medium,
              child: Column(
                children: [
                  Text('Shift Details', style: context.textTheme.bodyLarge),
                  const CommonDivider(paddingSize: Spacing.small),
                  ShiftRow(
                    title: 'Shift: ',
                    subTitle:
                        '${convertTo12HourFormat(widget.data?.shift?.startTime ?? '')} to ${convertTo12HourFormat(widget.data?.shift?.endTime ?? '')}',
                    flex: 2,
                  ),
                  ShiftRow(title: 'ShiftName:', subTitle: widget.data?.shift?.shiftName?.capitalize ?? '', flex: 2),
                  ShiftRow(
                    title: 'FromDate:',
                    subTitle: widget.data?.fromDate?.toLocalString('yyyy-MM-dd') ?? '',
                    flex: 2,
                  ),
                  ShiftRow(
                    title: 'ToDate:',
                    subTitle: widget.data?.fromDate?.toLocalString('yyyy-MM-dd') ?? '',
                    flex: 2,
                  ),
                  ShiftRow(title: 'Address:', subTitle: widget.data?.site?.address?.fullAddress ?? '', flex: 2),
                ],
              ),
            ),
            const Gap(Spacing.large),
            CommonCard(
              padding: PaddingValue.medium,
              child: Column(
                children: [
                  Text('Guard Details', style: context.textTheme.bodyLarge),
                  const CommonDivider(paddingSize: Spacing.small),
                  ShiftRow(title: 'Name:', subTitle: widget.data?.guard?.name?.capitalize ?? '', flex: 2),
                  ShiftRow(title: 'Email:', subTitle: widget.data?.guard?.email?.capitalize ?? '', flex: 2),
                  ShiftRow(title: 'Mobile:', subTitle: widget.data?.guard?.mobile?.capitalize ?? '', flex: 2),
                ],
              ),
            ),
            const Gap(Spacing.large),
            CommonCard(
              padding: PaddingValue.medium,
              child: Column(
                children: [
                  Text('Site Details', style: context.textTheme.bodyLarge),
                  const CommonDivider(paddingSize: Spacing.small),
                  ShiftRow(title: 'Name:', subTitle: widget.data?.site?.name?.capitalize ?? '', flex: 2),
                  ShiftRow(title: 'Email:', subTitle: widget.data?.site?.email?.capitalize ?? '', flex: 2),
                  ShiftRow(title: 'Mobile:', subTitle: widget.data?.site?.mobile?.capitalize ?? '', flex: 2),
                ],
              ),
            ),

            if (!(widget.data?.instructions?.isNullOrEmpty ?? false)) ...[
              const Gap(Spacing.large),
              CommonCard(
                padding: PaddingValue.medium,
                child: ListView.separated(
                  padding: EdgeInsetsDirectional.zero,
                  shrinkWrap: true,
                  itemBuilder: (context, index) {
                    return Column(
                      children: [
                        Text('Instruction', style: context.textTheme.bodyLarge),
                        const CommonDivider(paddingSize: Spacing.small),
                        ShiftRow(title: 'Title:', subTitle: widget.data?.instructions?[index].title ?? '', flex: 2),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(
                                'Description',
                                style: context.textTheme.bodyMedium?.copyWith(
                                  color: context.colorScheme.outline.applyOpacity(0.5),
                                ),
                              ),
                            ),
                            Expanded(
                              flex: 2,
                              child: QuillReadMoreViewer(
                                rawDescription: widget.data?.instructions?[index].description ?? '',
                              ),
                            ),
                          ],
                        ),
                      ],
                    );
                  },
                  separatorBuilder: (context, index) {
                    return const Gap(Spacing.medium);
                  },
                  itemCount: widget.data?.instructions?.length ?? 0,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
