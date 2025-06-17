import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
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
import 'package:security_saas/src/utils/log.dart';

class HomeView extends StatelessWidget {
  const HomeView({super.key});

  void _onStatusChanged(BuildContext context, HomeState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      context.read<HomeBloc>().add(GuardAttendanceEvent());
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
          commonRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
        );

        homeBloc.add(CurrentLocation(userType == UserType.guard));
        if (userType == UserType.company) {
          homeBloc.add(GetDashboardData());
        }
        if (userType == UserType.guard) {
          homeBloc.add(const RunningSchedule());
          homeBloc.add(GuardAttendanceEvent());
          homeBloc.add(TodayShiftListEvent());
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

bool isFirst = true;

class _HomeViewState extends State<_HomeView> with WidgetsBindingObserver {
  @override
  void initState() {
    WidgetsFlutterBinding.ensureInitialized();
    WidgetsBinding.instance.addObserver(this);
    super.initState();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      isFirst = true;
    }
    if (state == AppLifecycleState.resumed && isFirst) {
      Log.debug('locationPermission called');
      location(context);
      isFirst = false;
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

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
            child:
                userData != null && !userData.profileImage.isNullOrEmpty
                    ? Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: colorScheme.onSecondaryContainer),
                      ),
                      child: ClipOval(
                        child: NetworkImageBuilder(
                          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${userData.profileImage}',
                          fit: BoxFit.cover,
                          height: 34,
                          width: 34,
                          placeholderBuilder: (context) => const UserAvatar(),
                        ),
                      ),
                    )
                    : CircleAvatar(
                      radius: 34,
                      child: Text(
                        (userData?.name ?? '').toDefaultProfile(),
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
            Text(userData?.name ?? '', style: textTheme.titleSmall),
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
          if (userType == UserType.guard) ...[
            const Gap(Spacing.small),
            BlocSelector<HomeBloc, HomeState, bool>(
              selector: (state) => state.isCheckIn,
              builder: (context, isCheckIn) {
                return GestureDetector(
                  onTap: () async {
                    await locationPermission(context, () {
                      if (isCheckIn) {
                        context.push('${context.currentPath}/sos-screen');
                      } else {
                        showErrorMessage(
                          context: context,
                          content: 'To send an SOS alert, please ensure you have checked in first.',
                        );
                      }
                    });
                  },
                  child: CommonCircularIcon(icon: SvgIcons.sos, foregroundColor: colorScheme.error, iconSize: 32),
                );
              },
            ),
          ],
          const Gap(Spacing.large),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () {
          if (userType == UserType.company) {
            context.read<HomeBloc>().add(GetDashboardData());
          }
          if (userType == UserType.guard) {
            context.read<HomeBloc>().add(const RunningSchedule());
            context.read<HomeBloc>().add(GuardAttendanceEvent());
            context.read<HomeBloc>().add(TodayShiftListEvent());
          }
          return Future.value();
        },
        child: BlocBuilder<HomeBloc, HomeState>(
          builder: (context, state) {
            if (userType == UserType.company) {
              return ListView(
                padding: PaddingValue.large,
                physics: const AlwaysScrollableScrollPhysics(),
                shrinkWrap: true,
                children: [
                  DashboardCardView(
                    color: StatusColor.of(context).pending,
                    title: 'Total Sites',
                    todayTitle: 'Today sites',
                    totalCount: state.dashboardData?.sites?.totalSites ?? 0,
                    todayCount: state.dashboardData?.sites?.todaySites ?? 0,
                    image: DashboardIcons.siteIcon,
                  ),
                  const Gap(Spacing.large),
                  DashboardCardView(
                    color: colorScheme.error,
                    title: 'Total Guards',
                    todayTitle: 'Today guards',
                    totalCount: state.dashboardData?.guard?.totalGuards ?? 0,
                    todayCount: state.dashboardData?.guard?.todayGuards ?? 0,
                    image: DashboardIcons.guardIcon,
                  ),
                ],
              );
            }
            return ListView(
              padding: PaddingValue.large,
              physics: const AlwaysScrollableScrollPhysics(),
              shrinkWrap: true,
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
                                  extra: AttendanceArgs(attendanceId: state.guardAttendanceList?.first.id),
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
                              if (state.runningScheduleData?.id.isNullOrEmpty ?? false) {
                                return showErrorMessage(
                                  context: context,
                                  content:
                                      'You do not have an active schedule at the moment, so check-in is not allowed.',
                                );
                              }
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
                const Gap(Spacing.large),
                CommonCard(
                  padding: PaddingValue.large,
                  child: Visibility(
                    visible: !(state.shiftLoading || (state.guardShiftList?.isEmpty ?? false)),
                    replacement:
                        state.shiftLoading
                            ? const Center(child: HomeShiftingItemShimmer())
                            : EmptyDataView(
                              icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                              title: 'No schedule found for today!',
                            ),
                    child: Column(
                      spacing: Spacing.normal,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          AppLocalizations.of(context).todaySchedule,
                          style: textTheme.bodyLarge?.copyWith(color: colorScheme.onPrimaryContainer),
                        ),
                        ListView.separated(
                          physics: const NeverScrollableScrollPhysics(),
                          padding: EdgeInsetsDirectional.zero,
                          shrinkWrap: true,
                          itemBuilder: (context, index) {
                            return Column(
                              children: [
                                _ScheduleItem(
                                  icon: Icons.access_time,
                                  title: "${state.guardShiftList?[index].shift?.shiftName ?? ''} Shift",
                                  subtitle:
                                      '${convertTo12HourFormat(state.guardShiftList?[index].shift?.startTime ?? '')} to ${convertTo12HourFormat(state.guardShiftList?[index].shift?.endTime ?? '')}',
                                ),
                                const Gap(Spacing.medium),
                                _ScheduleItem(
                                  icon: Icons.location_on_outlined,
                                  title: 'Work Location',
                                  subtitle: state.guardShiftList?[index].site?.address?.fullAddress ?? '',
                                ),
                              ],
                            );
                          },
                          separatorBuilder: (context, index) {
                            return const CommonDivider();
                          },
                          itemCount: state.guardShiftList?.length ?? 0,
                        ),
                      ],
                    ),
                  ),
                ),
                Gap(context.bottomPadding),
              ],
            );
          },
        ),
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
