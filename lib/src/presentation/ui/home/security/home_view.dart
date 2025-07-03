import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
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
      context.read<HomeBloc>().add(GuardAttendanceEvent());
    }
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final position = context.select<MainNavigationBloc, Position?>((value) => value.state.position);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    return BlocProvider(
      create: (context) {
        final homeBloc = HomeBloc(
          guardRepository: RepositoryProvider.of(context),
          commonRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          localStorageService: DependencyHelper.instance.get(),
        );
        homeBloc.add(CurrentLocation({UserType.guard}.contains(userType), position, false));
        if ({UserType.supervisor, UserType.company}.contains(userType)) {
          homeBloc.add(GetDashboardData());
        }
        if ({UserType.guard}.contains(userType)) {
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
  StreamSubscription<dynamic>? _subscription;
  LocalStorageService pref = DependencyHelper.instance<LocalStorageService>();

  MainNavigationBloc get cubit => BlocProvider.of(context);
  @override
  void initState() {
    WidgetsFlutterBinding.ensureInitialized();
    WidgetsBinding.instance.addObserver(this);
    _subscription = Connectivity().onConnectivityChanged.listen(_onConnectivityChange);
    super.initState();
  }

  void _onConnectivityChange(List<ConnectivityResult> event) {
    final userData = /*context.select<UserProfileBloc, UserData?>((value) => value.state.data)*/ pref.userData;
    for (final element in event) {
      bool hasInternet = element != ConnectivityResult.none;
      if (hasInternet) {
        UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
        if ({UserType.supervisor, UserType.company}.contains(userType)) {
          context.read<HomeBloc>().add(GetDashboardData());
        }
        if ({UserType.guard}.contains(userType)) {
          context.read<HomeBloc>().add(const RunningSchedule());
          context.read<HomeBloc>().add(GuardAttendanceEvent());
          context.read<HomeBloc>().add(TodayShiftListEvent());
        }
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      isFirst = true;
    }
    if (state == AppLifecycleState.resumed && isFirst) {
      location(context);
      isFirst = false;
    }
  }

  @override
  void dispose() {
    _subscription?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final notificationCount = context.select<MainNavigationBloc, int?>((value) => value.state.notificationCount);
    LocalStorageService pref = DependencyHelper.instance<LocalStorageService>();
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final l10n = context.localizations;
    List<CardData> cardItems = [
      CardData(svgAsset: DrawerOptionEnum.guardType.icon, title: DrawerOptionEnum.guard.title),
      CardData(svgAsset: DrawerOptionEnum.site.icon, title: DrawerOptionEnum.site.title),
      CardData(svgAsset: DrawerOptionEnum.shifting.icon, title: DrawerOptionEnum.shifting.title),
      CardData(svgAsset: DrawerOptionEnum.guardType.icon, title: DrawerOptionEnum.assignGuard.title),
      CardData(svgAsset: DrawerOptionEnum.task.icon, title: DrawerOptionEnum.task.title),
      CardData(svgAsset: DrawerOptionEnum.leave.icon, title: DrawerOptionEnum.leave.title),
    ];

    if ({UserType.supervisor}.contains(userType)) {
      final permissionToKeyMap = {
        RolePermissionEnum.siteList.key: DrawerOptionEnum.site.title,
        RolePermissionEnum.leaveList.key: DrawerOptionEnum.leave.title,
        RolePermissionEnum.guardList.key: DrawerOptionEnum.guard.title,
        RolePermissionEnum.schedulingList.key: DrawerOptionEnum.assignGuard.title,
        RolePermissionEnum.shiftingList.key: DrawerOptionEnum.shifting.title,
        RolePermissionEnum.taskMainList.key: DrawerOptionEnum.task.title,
      };

      for (final entry in permissionToKeyMap.entries) {
        if (!rolePermissionList.contains(entry.key)) {
          cardItems.removeWhere((element) => element.title == entry.value);
        }
      }
    }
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
            child: Badge(
              offset: const Offset(-3, 2),
              isLabelVisible: true,
              label: Text(
                '$notificationCount',
                style: textTheme.headlineSmall?.copyWith(color: colorScheme.surface, fontSize: 8),
                textAlign: TextAlign.center,
              ),
              child: const CommonCircularIcon(icon: SvgIcons.icnNotification, iconSize: 26),
            ),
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
                        showErrorMessage(context: context, content: l10n.sosAlertMessage);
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
          if ( {UserType.supervisor, UserType.company}.contains(userType)) {
            context.read<HomeBloc>().add(GetDashboardData());
          }
          if ({UserType.guard}.contains(userType)) {
            context.read<HomeBloc>().add(const RunningSchedule());
            context.read<HomeBloc>().add(GuardAttendanceEvent());
            context.read<HomeBloc>().add(TodayShiftListEvent());
          }
          return Future.value();
        },
        child: BlocBuilder<HomeBloc, HomeState>(
          builder: (context, state) {
            if ({UserType.supervisor, UserType.company}.contains(userType)) {
              if ({UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.companyDashboard.key) )) {
                return const SizedBox.shrink();
              }
              return ListView(
                padding: PaddingValue.large,
                physics: const AlwaysScrollableScrollPhysics(),
                shrinkWrap: true,
                children: [
                  DashboardCardView(
                    color: StatusColor.of(context).pending,
                    title: l10n.totalSites,
                    todayTitle: l10n.todaySites,
                    totalCount: state.dashboardData?.sites?.totalSites ?? 0,
                    todayCount: state.dashboardData?.sites?.todaySites ?? 0,
                    image: DashboardIcons.siteIcon,
                  ),
                  const Gap(Spacing.large),
                  DashboardCardView(
                    color: colorScheme.error,
                    title: l10n.totalGuards,
                    todayTitle: l10n.todayGuards,
                    totalCount: state.dashboardData?.guard?.totalGuards ?? 0,
                    todayCount: state.dashboardData?.guard?.todayGuards ?? 0,
                    image: DashboardIcons.guardIcon,
                  ),
                  const Gap(Spacing.large),
                  WrapContainersView(rolePermissionList: rolePermissionList, userType: userType, cardItems: cardItems),
                  Gap(context.bottomPadding),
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
                              Text(l10n.totalHours, style: textTheme.bodyMedium),
                              const CheckInTimeDurationView(),
                            ],
                          ),
                          const Gap(Spacing.medium),
                          ElevatedButton(
                            onPressed:
                                !(pref.userAlreadyCheckIn ?? false)
                                    ? null
                                    : () {
                                      if (state.runningScheduleData?.id.isNullOrEmpty ?? false) {
                                        return showErrorMessage(
                                          context: context,
                                          content: l10n.youDoNotHaveAnActiveScheduleAtTheMoment,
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
                      text: l10n.tasksAndnlogs,
                      backgroundColor: AppColors.dashboard1,
                      // light blue
                      iconColor: AppColors.blue,
                      onTap:
                          () => context.read<MainNavigationBloc>().add(
                            const MainNavigationDestinationChanged(MainNavDestination.tasks),
                          ),
                    ),
                    _DashboardButton(
                      icon: Icons.calendar_month,
                      text: l10n.applynleave,
                      backgroundColor: AppColors.dashboard2,
                      // light green
                      iconColor: AppColors.green,
                      onTap: () => context.push('${context.currentPath}/leave'),
                    ),
                    _DashboardButton(
                      icon: Icons.person,
                      text: l10n.visitornlog,
                      backgroundColor: AppColors.dashboard3,
                      // light purple
                      iconColor: AppColors.purple,
                      onTap: () => context.push('${context.currentPath}/visitor-log'),
                    ),
                  ],
                ),
                const Gap(Spacing.large),
                CommonCard(
                  padding: PaddingValue.large,
                  child: Builder(
                    builder: (context) {
                      final data = state.guardShiftList;

                      if (state.shiftLoading) {
                        return const Center(child: HomeShiftingItemShimmer());
                      }

                      if (data == null) {
                        final error = context.select<HomeBloc, Object?>((value) => value.state.error);
                        return (error != null && error == const NetworkConnectionException())
                            ? EmptyDataView(
                              icon: LottieBuilder.asset(LottieFiles.noInternet, fit: BoxFit.contain, height: 80),
                              title: l10n.internetErrorTitle,
                              description: l10n.internetErrorDescription,
                            )
                            : SafeArea(
                              minimum: const EdgeInsets.all(Spacing.xLarge),
                              child: EmptyDataView(
                                icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                                title: l10n.noScheduleFoundForToday,
                              ),
                            );
                      }

                      if (data.isEmpty) {
                        return EmptyDataView(
                          icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                          title: l10n.noScheduleFoundForToday,
                        );
                      }

                      // ✅ Main content
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                l10n.todaySchedule,
                                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                                  color: Theme.of(context).colorScheme.onPrimaryContainer,
                                ),
                              ),
                              GestureDetector(
                                onTap: () {
                                  context.push('${context.currentPath}/shift-details', extra: data[0]);
                                },
                                child: Icon(
                                  Icons.info_outline,
                                  color: Theme.of(context).colorScheme.onPrimaryContainer,
                                ),
                              ),
                            ],
                          ),
                          const Gap(Spacing.normal),
                          ListView.separated(
                            padding: EdgeInsets.zero,
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            itemCount: data.length,
                            separatorBuilder: (_, __) => const CommonDivider(),
                            itemBuilder: (context, index) {
                              final shift = data[index].shift;
                              final site = data[index].site;

                              return Column(
                                children: [
                                  _ScheduleItem(
                                    icon: Icons.access_time,
                                    title: "${shift?.shiftName ?? ''} Shift",
                                    subtitle:
                                        '${convertTo12HourFormat(shift?.startTime ?? '')} to ${convertTo12HourFormat(shift?.endTime ?? '')}',
                                  ),
                                  const Gap(Spacing.medium),
                                  _ScheduleItem(
                                    icon: Icons.location_on_outlined,
                                    title: l10n.workLocation,
                                    subtitle: site?.address?.fullAddress ?? '',
                                  ),
                                ],
                              );
                            },
                          ),
                        ],
                      );
                    },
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
