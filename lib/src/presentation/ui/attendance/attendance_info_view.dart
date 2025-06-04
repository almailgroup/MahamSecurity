import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/attendance/logic/attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/attendance/logic/attendance_info_state.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/attendance_info_event.dart';

class AttendanceInfoView extends StatelessWidget {
  const AttendanceInfoView({super.key, this.args});

  final AttendanceArgs? args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => AttendanceInfoBloc(
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
            id: args?.attendanceId ?? '',
          )..add(GuardAttendanceInfoEvent()),
      child: const _AttendanceInfoView(),
    );
  }
}

class _AttendanceInfoView extends StatefulWidget {
  const _AttendanceInfoView();

  @override
  State<_AttendanceInfoView> createState() => _AttendanceInfoViewState();
}

class _AttendanceInfoViewState extends State<_AttendanceInfoView> {
  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return BlocBuilder<AttendanceInfoBloc, AttendanceInfoState>(
      builder: (context, state) {
        return Scaffold(
          appBar: CustomAppBar(
            title: AppLocalizations.of(context).attendanceInfo,
            action: [
              IconButton(
                onPressed: () => context.push('${context.currentPath}/attendance'),
                icon: const SvgImageFromAsset(SvgIcons.icnInfo),
              ),
              const Gap(Spacing.small),
            ],
          ),
          body: Visibility(
            visible: !(state.isLoading || (state.guardAttendanceInfoList?.attendances?.isEmpty ?? false)),
            replacement:
                state.isLoading
                    ? const Center(child: LoadingIndicator())
                    : EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.attendance, height: 200, fit: BoxFit.cover),
                      title: 'No attendance data found for this month.',
                    ),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: PaddingValue.large,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(DateTime.now().toLocalString('d MMM EEEE')),
                        const Gap(Spacing.xSmall),
                        const Text('GENERAL(09:00 AM - 11:00 AM)'),
                        const Gap(Spacing.medium),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text('CLOCK IN', style: textTheme.labelMedium),
                            Text('CLOCK OUT', style: textTheme.labelMedium),
                          ],
                        ),
                        const Gap(Spacing.small),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              state.guardAttendanceInfoList?.attendances?.first.checkIn?.toLocalString('hh:mm a') ?? '',
                              style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.error),
                            ),
                            Text(
                              state.guardAttendanceInfoList?.attendances?.last.checkOut != null
                                  ? (state.guardAttendanceInfoList?.attendances?.first.checkOut?.toLocalString(
                                        'hh:mm a',
                                      ) ??
                                      '')
                                  : 'MISSING',
                              style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.error),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const CommonDivider(paddingSize: Spacing.none),
                  Padding(
                    padding: const EdgeInsetsDirectional.only(
                      start: Spacing.large,
                      end: Spacing.large,
                      top: Spacing.large,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('TIME LOGS'),
                        const Gap(Spacing.normal),
                        Row(
                          children: [
                            Flexible(
                              child: ListView.separated(
                                shrinkWrap: true,
                                padding: EdgeInsets.zero,
                                itemBuilder: (context, index) {
                                  final list = state.guardAttendanceInfoList?.attendances;
                                  return Column(
                                    children: [
                                      Container(
                                        decoration: BoxDecoration(
                                          color: AppColors.greyColor.applyOpacity(0.2),
                                          borderRadius: ShapeBorderRadius.xSmall,
                                        ),
                                        padding: PaddingValue.small,
                                        child: Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          children: [
                                            Row(
                                              children: [
                                                SvgImageFromAsset(
                                                  SvgIcons.icnArrowDownLeft,
                                                  color: StatusColor.of(context).success,
                                                ),
                                                const Gap(Spacing.small),
                                                Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      list?[index].checkIn?.toLocalString('hh:mm:ss a') ?? '',
                                                      style: textTheme.labelLarge?.copyWith(
                                                        fontWeight: FontWeight.w500,
                                                      ),
                                                    ),
                                                    Text(
                                                      list?[index].checkInLocation?.address?.fullAddress ?? '',
                                                      style: textTheme.bodySmall?.copyWith(
                                                        color: colorScheme.onSecondary,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ],
                                            ),
                                            Row(
                                              children: [
                                                GestureDetector(
                                                  onTap:
                                                      () {
                                                        // showTimeLogDialog(context: context, date: DateTime.now());
                                                      },
                                                  child: SvgImageFromAsset(
                                                    SvgIcons.icnLocation,
                                                    height: 22,
                                                    color: colorScheme.outline.applyOpacity(0.5),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ],
                                        ),
                                      ),
                                      const Gap(Spacing.small),
                                      if (list?[index].checkOut != null) ...[
                                        Container(
                                          decoration: BoxDecoration(
                                            color: colorScheme.error.applyOpacity(0.1),
                                            borderRadius: ShapeBorderRadius.xSmall,
                                          ),
                                          padding: PaddingValue.small,
                                          child: Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Row(
                                                children: [
                                                  SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: colorScheme.error),
                                                  const Gap(Spacing.small),
                                                  Column(
                                                    crossAxisAlignment: CrossAxisAlignment.start,
                                                    children: [
                                                      Text(
                                                        list?[index].checkOut?.toLocalString('hh:mm:ss a') ?? '',
                                                        style: textTheme.labelLarge?.copyWith(
                                                          fontWeight: FontWeight.w500,
                                                        ),
                                                      ),
                                                      Text(
                                                        list?[index].checkOutLocation?.address?.fullAddress ?? '',
                                                        style: textTheme.bodySmall?.copyWith(
                                                          color: colorScheme.onSecondary,
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ],
                                              ),
                                              Row(
                                                children: [
                                                  GestureDetector(
                                                    onTap:
                                                        () {
                                                          // showTimeLogDialog(context: context, date: DateTime.now());
                                                        },
                                                    child: SvgImageFromAsset(
                                                      SvgIcons.icnLocation,
                                                      height: 22,
                                                      color: colorScheme.outline.applyOpacity(0.5),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ],
                                          ),
                                        ),
                                      ] else ...[
                                        Container(
                                          decoration: BoxDecoration(
                                            color: colorScheme.error.applyOpacity(0.1),
                                            borderRadius: ShapeBorderRadius.xSmall,
                                          ),
                                          padding: PaddingValue.small,
                                          child: Row(
                                            mainAxisAlignment: MainAxisAlignment.start,
                                            children: [
                                              SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: colorScheme.error),
                                              const Gap(Spacing.small),
                                              Text(
                                                'OUT missing',
                                                style: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w500),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ],
                                  );
                                },
                                separatorBuilder: (context, index) {
                                  return const Gap(Spacing.small);
                                },
                                itemCount: state.guardAttendanceInfoList?.attendances?.length ?? 0,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
