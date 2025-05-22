import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/attendance_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/widgets/widgets.dart';
import 'logic/attendance_bloc.dart';
import 'logic/attendance_event.dart';

class AttendanceView extends StatelessWidget {
  const AttendanceView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) =>
              AttendanceBloc()
                ..add(MonthsList())
                ..add(AttendanceList()),
      child: const _AttendanceView(),
    );
  }
}

class _AttendanceView extends StatefulWidget {
  const _AttendanceView();

  @override
  State<_AttendanceView> createState() => _AttendanceViewState();
}

class _AttendanceViewState extends State<_AttendanceView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final monthsList = context.select<AttendanceBloc, List<String>>((value) => value.state.monthsList ?? []);
    final attendanceList = context.select<AttendanceBloc, List<AttendanceModel>>(
      (value) => value.state.attendanceList ?? [],
    );
    final selectMonthTab = context.select<AttendanceBloc, int>((value) => value.state.selectMonthTab);
    return Scaffold(
      appBar: CustomAppBar(title: l10n.attendance),
      body: SafeArea(
        child: Column(
          children: [
            const Gap(Spacing.large),
            SizedBox(
              height: 50,
              child: ListView.builder(
                scrollDirection: Axis.horizontal,
                itemCount: monthsList.length,
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal),
                itemBuilder: (context, index) {
                  final radius = RadiusValues.xSmall;
                  final isFirst = index == 0;
                  final isLast = index == monthsList.length - 1;
                  final month = monthsList[index];
                  final isSelected = selectMonthTab == index;
                  return InkWell(
                    onTap: () => context.read<AttendanceBloc>().add(ChangeMonthTab(tabIndex: index)),
                    child: Container(
                      width: 100,
                      decoration: BoxDecoration(
                        color: isSelected ? colorScheme.primary : Colors.transparent,
                        border: Border.all(color: colorScheme.onSecondaryContainer),
                        borderRadius: BorderRadius.only(
                          topLeft: isFirst ? radius : Radius.zero,
                          topRight: isLast ? radius : Radius.zero,
                          bottomLeft: isFirst ? radius : Radius.zero,
                          bottomRight: isLast ? radius : Radius.zero,
                        ),
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        month,
                        style: textTheme.labelLarge?.copyWith(
                          color: isSelected ? colorScheme.onPrimary : colorScheme.primary,
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
            const Gap(Spacing.large),
            Expanded(
              child: Scrollbar(
                child: CustomScrollView(
                  slivers: [
                    const SliverGap(Spacing.large),
                    SliverList.separated(
                      itemCount: attendanceList.length,
                      itemBuilder: (context, index) {
                        final attendanceModel = attendanceList[index];
                        if (index == 0) {
                          return Container(
                            padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
                            color: colorScheme.onSecondaryContainer,
                            child: const Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(child: Text('DATE')),
                                Flexible(child: Text('\t')),
                                Expanded(child: Text('ARRIVAL')),
                                Flexible(child: Text('LOG')),
                              ],
                            ),
                          );
                        }
                        return Padding(
                          padding: const EdgeInsets.only(left: Spacing.medium, right: Spacing.xSmall),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(child: Text((attendanceModel.dateTime.toLocalString('MMM d, E')))),
                              Flexible(
                                child: GestureDetector(
                                  onTap: () {
                                    context.push('${context.currentPath}/location-provider');
                                  },
                                  child: SvgImageFromAsset(
                                    SvgIcons.icnLocation,
                                    color: colorScheme.outline.applyOpacity(0.3),
                                  ),
                                ),
                              ),
                              Expanded(child: Text(attendanceModel.duration)),
                              Flexible(
                                child: IconButton(
                                  onPressed: () {
                                    showTimeLogDialog(context, attendanceModel.dateTime);
                                  },

                                  icon: const SvgImageFromAsset(SvgIcons.icnInfo),
                                  visualDensity: VisualDensity.comfortable,
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                      separatorBuilder:
                          (context, index) => Divider(color: colorScheme.surfaceContainerHigh.applyOpacity(0.5)),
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
