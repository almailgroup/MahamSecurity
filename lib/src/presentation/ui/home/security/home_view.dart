import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/common_circle_icon.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/marquee_list.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class HomeView extends StatelessWidget {
  const HomeView({super.key});

  void _onStatusChanged(BuildContext context, HomeState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      context.read<HomeBloc>().add(const LogsList());
      context.read<HomeBloc>().add(const CheckInEvent());
    }
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return BlocProvider(
      create: (context) {
        final homeBloc = HomeBloc(
          guardRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          commonRepository: RepositoryProvider.of(context),
        );

        homeBloc.add(CurrentLocation(userType == UserType.guard));

        if (userType == UserType.guard) {
          homeBloc.add(const RunningSchedule());
          homeBloc.add(GuardAttendanceEvent());
        }
        return homeBloc;
      },
      child: BlocListener<HomeBloc, HomeState>(
        listener: _onStatusChanged,
        listenWhen: (previous, current) => previous.status != current.status,
        child: const _HomeView(),
      ),
    );
  }
}

class _HomeView extends StatefulWidget {
  const _HomeView();

  @override
  State<_HomeView> createState() => _HomeViewState();
}

class _HomeViewState extends State<_HomeView> {
  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    return Scaffold(
      appBar: CustomAppBar(
        centerTitle: false,
        height: kToolbarHeight + Spacing.medium,
        leadingWidget: InkWell(
          splashColor: Colors.transparent,
          highlightColor: Colors.transparent,
          onTap: () => context.push('${context.currentPath}/profile'),
          child: Padding(
            padding: const EdgeInsets.only(
              left: Spacing.large,
              right: Spacing.xMedium,
              top: Spacing.xSmall + 2,
              bottom: Spacing.xSmall + 2,
            ),
            child: CircleAvatar(
              radius: 34,
              child: Text(
                (userData?.name ?? 'Dev patel').toDefaultProfile(),
                style: TextStyle(color: colorScheme.onPrimary),
              ),
            ),
          ),
        ),
        leadingWidth: 74,
        titleWidget: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(userData?.name ?? 'Dev patel', style: textTheme.titleSmall),
            const Gap(Spacing.xSmall),
            BlocSelector<HomeBloc, HomeState, String>(
              selector: (state) => state.fullAddress,
              builder: (context, fullAddress) {
                if (fullAddress.isNullOrEmpty) {
                  return const SizedBox.shrink();
                }
                return SizedBox(
                  height: 15,
                  child: Marquee(
                    style: textTheme.bodySmall?.copyWith(color: AppColors.greyColor),
                    key: const Key('address'),
                    text: fullAddress,
                    velocity: 20,
                    startAfter: const Duration(milliseconds: 5000),
                    accelerationDuration: const Duration(milliseconds: 3000),
                    blankSpace: 30,
                  ),
                );
              },
            ),
          ],
        ),
        action: [
          const Gap(Spacing.small),
          GestureDetector(
            onTap: () => context.push('${context.currentPath}/notification-screen'),
            child: const CommonCircularIcon(icon: SvgIcons.icnNotification, iconSize: 26),
          ),
          const Gap(Spacing.small),
          GestureDetector(
            onTap: () => context.push('${context.currentPath}/sos-screen'),
            child: CommonCircularIcon(icon: SvgIcons.sos, foregroundColor: colorScheme.error, iconSize: 32),
          ),
          const Gap(Spacing.large),
        ],
      ),
      body: BlocBuilder<HomeBloc, HomeState>(
        builder: (context, state) {
          if (userType == UserType.company) {
            return Container();
          }
          return SingleChildScrollView(
            padding: PaddingValue.large,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CommonCard(
                  padding: PaddingValue.large,
                  child: Stack(
                    alignment: Alignment.topRight,
                    children: [
                      if (state.attendanceId.isNotEmpty) ...[
                        Material(
                          borderRadius: ShapeBorderRadius.xxxLarge,
                          type: MaterialType.transparency,
                          child: InkWell(
                            borderRadius: ShapeBorderRadius.xxxLarge,
                            splashColor: colorScheme.primary.applyOpacity(0.5),
                            splashFactory: InkSplash.splashFactory,
                            highlightColor: colorScheme.primary.applyOpacity(0.5),
                            onTap:
                                () => context.push(
                                  '${context.currentPath}/attendance-info',
                                  extra: AttendanceArgs(attendanceId: state.guardAttendanceId),
                                ),
                            child: SizedBox(
                              height: 25,
                              width: 25,
                              child: SvgImageFromAsset(
                                SvgIcons.icnArrowForward,
                                color: colorScheme.onPrimaryContainer,
                                height: 20,
                                fit: BoxFit.scaleDown,
                              ),
                            ),
                          ),
                        ),
                      ],
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Row(
                            spacing: Spacing.xSmall,
                            children: [
                              const Icon(Icons.calendar_month),
                              Text(
                                DateTime.now().toLocalString('EEEE d, MMM y'),
                                style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w500),
                              ),
                            ],
                          ),
                          const Gap(Spacing.medium),

                          Container(
                            padding: PaddingValue.large,
                            decoration: BoxDecoration(
                              border: Border.all(color: AppColors.dividerColor),
                              borderRadius: ShapeBorderRadius.medium,
                            ),
                            child: const Center(child: LiveClock()),
                          ),
                          const Gap(Spacing.medium),

                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            spacing: Spacing.small,
                            children: [
                              Text(AppLocalizations.of(context).totalHours, style: textTheme.bodyMedium),
                              const CheckInTimeDurationView(),
                            ],
                          ),
                          const Gap(Spacing.medium),
                          ElevatedButton(
                            onPressed: () {
                              locationPermission(
                                context,
                                () => showCheckInDialog(
                                  context,
                                  onTap: () {
                                    context.pop();
                                    if (!state.isCheckIn) {
                                      context.read<HomeBloc>().add(const GuardCheckIn());
                                    } else {
                                      context.read<HomeBloc>().add(const GuardCheckOut());
                                    }
                                  },
                                  isCheckIn: state.isCheckIn,
                                ),
                              );
                              // if (state.fullAddress.isNullOrEmpty) {
                              //   context.read<HomeBloc>().add(const CurrentLocation());
                              // } else {
                              //   showCheckInDialog(
                              //     context,
                              //     onTap: () {
                              //       context.pop();
                              //       context.read<HomeBloc>().add(const CheckInEvent());
                              //     },
                              //     isCheckIn: state.isCheckIn,
                              //   );
                              // }
                            },
                            style: ElevatedButtonPrimaryStyle(
                              context,
                              buttonColor: state.isCheckIn ? colorScheme.error : null,
                            ),
                            child: Row(
                              spacing: Spacing.medium,
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Icon(Icons.access_time_outlined),
                                Text(
                                  (state.isCheckIn)
                                      ? AppLocalizations.of(context).checkout
                                      : AppLocalizations.of(context).checkin,
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.large),
                Row(
                  spacing: Spacing.small,
                  children: [
                    _DashboardButton(
                      icon: Icons.task,
                      text: 'Tasks &\nReports',
                      backgroundColor: const Color(0xFFEFF6FF),
                      // light blue
                      iconColor: Colors.blue,
                      onTap: () {
                        context.read<MainNavigationBloc>().add(
                          const MainNavigationDestinationChanged(MainNavDestination.tasks),
                        );
                      },
                    ),
                    _DashboardButton(
                      icon: Icons.calendar_month,
                      text: 'Apply\nLeave',
                      backgroundColor: const Color(0xFFF0FFF4),
                      // light green
                      iconColor: Colors.green,
                      onTap: () {
                        context.push('${context.currentPath}/leave');
                      },
                    ),
                    _DashboardButton(
                      icon: Icons.person,
                      text: 'Visitor\nLog',
                      backgroundColor: const Color(0xFFF9F5FF),
                      // light purple
                      iconColor: Colors.purple,
                      onTap: () {
                        context.push('${context.currentPath}/visitor-log');
                      },
                    ),
                  ],
                ),
                const Gap(Spacing.medium),
                CommonCard(
                  padding: PaddingValue.large,
                  // title: AppLocalizations.of(context).todaySchedule,
                  child: Column(
                    spacing: Spacing.normal,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        AppLocalizations.of(context).todaySchedule,
                        style: textTheme.bodyLarge?.copyWith(color: colorScheme.onPrimaryContainer),
                      ),
                      const _ScheduleItem(
                        icon: Icons.access_time,
                        title: 'Morning Shift',
                        subtitle: '8:00 AM to 10:00 AM',
                      ),
                      const _ScheduleItem(
                        icon: Icons.location_on_outlined,
                        title: 'Work Location',
                        subtitle:
                            'opp. Naginawadi Road, Kasa Nagar, New Pushpakunj Society,\nKatargam, Surat, Gujarat 395004',
                      ),
                    ],
                  ),
                ),
                Gap(context.bottomPadding),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _ScheduleItem extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;

  const _ScheduleItem({required this.icon, required this.title, required this.subtitle});

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: Spacing.normal,
      children: [
        Container(
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.grey.shade200),
          child: Icon(icon, size: 20, color: Colors.black87),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: Spacing.xSmall,
            children: [
              Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
              Text(subtitle, style: TextStyle(fontSize: 13, color: Colors.grey.shade700)),
            ],
          ),
        ),
      ],
    );
  }
}

class _DashboardButton extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color backgroundColor;
  final Color iconColor;
  final VoidCallback onTap;

  const _DashboardButton({
    required this.icon,
    required this.text,
    required this.backgroundColor,
    required this.iconColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(
            color: backgroundColor.applyOpacity(0.4),
            borderRadius: ShapeBorderRadius.medium,
            border: Border.all(color: iconColor.withAlpha(60)),
          ),
          padding: const EdgeInsets.all(12),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: Spacing.small,
            children: [
              Icon(icon, size: 28, color: iconColor),
              Text(
                text,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class LiveClock extends StatefulWidget {
  const LiveClock({super.key});

  @override
  State<LiveClock> createState() => _LiveClockState();
}

class _LiveClockState extends State<LiveClock> {
  late String _currentTime;
  late Timer _timer;

  @override
  void initState() {
    super.initState();
    _currentTime = _formattedTime();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() {
        _currentTime = _formattedTime();
      });
    });
  }

  String _formattedTime() {
    return DateFormat('hh:mm:ss a').format(DateTime.now());
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Text(_currentTime, style: context.theme.textTheme.displaySmall);
  }
}

class CheckInTimeDurationView extends StatefulWidget {
  const CheckInTimeDurationView({super.key});

  @override
  State<CheckInTimeDurationView> createState() => _CheckInTimeDurationViewState();
}

class _CheckInTimeDurationViewState extends State<CheckInTimeDurationView> {
  final ValueNotifier<int> _currentCheckInDurationTime = ValueNotifier<int>(0);
  Timer? _timer;

  int getDurationFromCheckIn({DateTime? checkInTime}) {
    DateTime checkOutTime = DateTime.now();

    Duration workDuration = checkInTime != null ? checkOutTime.difference(checkInTime) : Duration.zero;
    return workDuration.inSeconds;
  }

  int calculateTotalDurationInSeconds(List<DateTime> logs) {
    int totalSeconds = 0;
    final now = DateTime.now();

    for (int i = 0; i < logs.length; i += 2) {
      final checkIn = logs[i];
      final checkOut = (i + 1 < logs.length) ? logs[i + 1] : now;

      final duration = checkOut.difference(checkIn).inSeconds;
      totalSeconds += duration;
    }

    return totalSeconds;
  }

  void startCheckInTimer(DateTime? checkInTime) {
    _timer?.cancel();
    if (checkInTime != null) {
      _currentCheckInDurationTime.value = getDurationFromCheckIn(checkInTime: checkInTime);
      _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
        _currentCheckInDurationTime.value = getDurationFromCheckIn(checkInTime: checkInTime);
      });
    } else {
      _currentCheckInDurationTime.value = 0;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocSelector<HomeBloc, HomeState, DateTime?>(
      selector: (state) => state.checkInTime,
      builder: (context, checkInTime) {
        startCheckInTimer(checkInTime);
        return ValueListenableBuilder<int>(
          valueListenable: _currentCheckInDurationTime,
          builder: (context, durationInSeconds, child) {
            final logsList = context.read<HomeBloc>().state.logsList ?? [];
            final totalSeconds = calculateTotalDurationInSeconds(logsList);
            return Text(
              formatDuration(totalSeconds), // Assuming formatDuration is available
              style: context.theme.textTheme.titleSmall,
            );
          },
        );
      },
    );
  }
}
