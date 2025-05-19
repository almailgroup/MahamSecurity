import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'logic/shift_bloc.dart';
import 'logic/shift_event.dart';
import 'logic/shift_state.dart';

class ShiftModel {
  final String time;
  final String address;

  const ShiftModel({required this.time, required this.address});
}

class ShiftScreen extends StatelessWidget {
  const ShiftScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => ShiftBloc()..add(SetShiftList()), child: const _ShiftScreen());
  }
}

class _ShiftScreen extends StatefulWidget {
  const _ShiftScreen();

  @override
  State<_ShiftScreen> createState() => _ShiftScreenState();
}

class _ShiftScreenState extends State<_ShiftScreen> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final theme = context.textTheme;
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.shift),
      body: SafeArea(
        child: Column(
          children: [
            Container(
              padding: const EdgeInsetsDirectional.only(top: Spacing.large, end: Spacing.large, start: Spacing.large),
              child: BlocSelector<ShiftBloc, ShiftState, List<ShiftModel>>(
                selector: (state) => state.shiftList ?? [],
                builder: (context, shiftList) {
                  return LinkText(
                    spans: [
                      TextSpan(text: l10n.todayTotalShift, style: theme.bodyMedium),
                      TextSpan(
                        text: ' ${shiftList.length}',
                        style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w500, color: colorScheme.primary),
                      ),
                    ],
                  );
                },
              ),
            ),
            BlocSelector<ShiftBloc, ShiftState, List<ShiftModel>>(
              selector: (state) => state.shiftList ?? [],
              builder: (context, shiftList) {
                return Expanded(
                  child: ListView.separated(
                    padding: PaddingValue.large,
                    shrinkWrap: true,
                    itemBuilder: (context, index) {
                      return Container(
                        decoration: BoxDecoration(
                          borderRadius: ShapeBorderRadius.medium,
                          color: colorScheme.surfaceContainerHighest.applyOpacity(0.7),
                          border: Border.all(color: colorScheme.outline.applyOpacity(0.1)),
                        ),
                        padding: PaddingValue.medium,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SvgImageFromAsset(SvgIcons.shift, color: colorScheme.primary),
                            const Gap(Spacing.small),
                            Flexible(
                              child: Column(
                                children: [
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          l10n.general,
                                          style: theme.bodyMedium?.copyWith(
                                            color: colorScheme.surfaceContainerHigh,
                                            height: 1.2,
                                          ),
                                        ),
                                      ),
                                      const Gap(Spacing.small),
                                      Expanded(
                                        flex: 4,
                                        child: Text(
                                          shiftList[index].time,
                                          style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w500),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const Gap(Spacing.xSmall),
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          l10n.address,
                                          style: theme.bodyMedium?.copyWith(
                                            color: colorScheme.surfaceContainerHigh,
                                            height: 1.2,
                                          ),
                                        ),
                                      ),
                                      const Gap(Spacing.small),
                                      Expanded(
                                        flex: 4,
                                        child: Text(
                                          shiftList[index].address,
                                          style: theme.labelLarge?.copyWith(fontWeight: FontWeight.w500),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                    itemCount: shiftList.length,
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
