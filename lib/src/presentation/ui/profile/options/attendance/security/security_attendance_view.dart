import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/security_attendance_bloc.dart';
import 'logic/security_attendance_event.dart';

class SecurityAttendanceView extends StatelessWidget {
  const SecurityAttendanceView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) =>
              SecurityAttendanceBloc(
                  guardRepository: RepositoryProvider.of(context),
                  loadingHandler: LoadingDialogHandler(context: context),
                )
                ..add(
                  GuardAttendanceEvent(
                    fromDate: DateTime.now().subtract(const Duration(days: 30)).toLocalString('yyyy-MM-dd'),
                    toDate: DateTime.now().toLocalString('yyyy-MM-dd'),
                  ),
                )
                ..add(MonthsList()),
      child: const _SecurityAttendanceView(),
    );
  }
}

class _SecurityAttendanceView extends StatefulWidget {
  const _SecurityAttendanceView();

  @override
  State<_SecurityAttendanceView> createState() => _SecurityAttendanceViewState();
}

class _SecurityAttendanceViewState extends State<_SecurityAttendanceView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final monthsList = context.select<SecurityAttendanceBloc, List<String>>((value) => value.state.monthsList ?? []);
    final attendanceList = context.select<SecurityAttendanceBloc, List<GuardAttendanceData>>(
      (value) => value.state.guardAttendanceList ?? [],
    );
    final selectMonthTab = context.select<SecurityAttendanceBloc, int>((value) => value.state.selectMonthTab);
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
                    onTap: () {
                      context.read<SecurityAttendanceBloc>().add(ChangeMonthTab(tabIndex: index));

                      DateTime now = DateTime.now();
                      DateTime fromDate, toDate;

                      if (index == 0) {
                        toDate = now;
                        fromDate = now.subtract(const Duration(days: 30));
                      } else {
                        DateTime selectedMonth = DateTime(now.year, now.month - index, 1);
                        fromDate = selectedMonth;
                        toDate = DateTime(selectedMonth.year, selectedMonth.month + 1, 0);
                      }

                      context.read<SecurityAttendanceBloc>().add(
                        GuardAttendanceEvent(
                          fromDate: fromDate.toLocalString('yyyy-MM-dd'),
                          toDate: toDate.toLocalString('yyyy-MM-dd'),
                        ),
                      );
                    },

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
            (attendanceList.isEmpty && !context.read<SecurityAttendanceBloc>().state.isLoading)
                ? Expanded(
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.attendance, height: 200, fit: BoxFit.cover),
                    title: 'No attendance data found for this month.',
                  ),
                )
                : Expanded(
                  child: Scrollbar(
                    child: CustomScrollView(
                      slivers: [
                        const SliverGap(Spacing.large),
                        SliverToBoxAdapter(
                          child: Container(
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
                          ),
                        ),
                        SliverList.separated(
                          itemCount: attendanceList.length,
                          itemBuilder: (context, index) {
                            final attendanceModel = attendanceList[index];
                            return Padding(
                              padding: const EdgeInsets.only(left: Spacing.medium, right: Spacing.xSmall),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(child: Text((attendanceModel.date?.toLocalString('MMM d, E') ?? ''))),
                                  Flexible(
                                    child: GestureDetector(
                                      onTap: () {
                                        context.push(
                                          '${context.currentPath}/location-provider',
                                          extra: LocationArgs(
                                            position:
                                                attendanceModel
                                                    .attendances
                                                    ?.first
                                                    .checkInLocation
                                                    ?.location
                                                    ?.coordinates,
                                            address:
                                                attendanceModel
                                                    .attendances
                                                    ?.first
                                                    .checkInLocation
                                                    ?.address
                                                    ?.fullAddress,
                                          ),
                                        );
                                      },
                                      child: SvgImageFromAsset(
                                        SvgIcons.icnLocation,
                                        color: colorScheme.outline.applyOpacity(0.3),
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(formatMinutesToHourMinute(attendanceList[index].effectiveMinutes ?? 0)),
                                  ),
                                  Flexible(
                                    child: IconButton(
                                      onPressed: () {
                                        showAttendanceTimeLogDialog(
                                          context: context,
                                          date: attendanceModel.date ?? DateTime.now(),
                                          checkIn:
                                              attendanceList[index].attendances
                                                  ?.map((e) => e.checkIn ?? DateTime.now())
                                                  .toList(),
                                          checkOut:
                                              attendanceList[index].attendances
                                                  ?.map((e) => e.checkOut ?? DateTime.now())
                                                  .toList(),
                                        );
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
