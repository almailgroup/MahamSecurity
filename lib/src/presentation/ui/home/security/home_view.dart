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
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/bottom_bar.dart';
import 'package:security_saas/src/presentation/components/common_circle_icon.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_state.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/active_sos_alerts_cubit.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/active_sos_alerts_widget.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/employee_availability_overview_cubit.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/employee_availability_overview_widget.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class HomeView extends StatelessWidget {
  const HomeView({super.key});

  void _onStatusChanged(BuildContext context, HomeState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      context.read<HomeBloc>().add(GuardAttendanceEvent());
      final userType = context.read<UserProfileBloc>().state.data?.userType;
      final skipSelfie = userType == UserType.siteSupervisor.value;
      if (!skipSelfie &&
          state.isSelfieVerificationRequired &&
          !state.isSelfieVerificationCompleted &&
          state.pendingQrKey.isNotEmpty) {
        context.push('${context.currentPath}/selfie-verification', extra: context.read<HomeBloc>());
        return;
      }
    } else if (state.status case ProgressStatusFailed<Object>()) {
      showErrorMessage(context: context, content: (state.status as ProgressStatusFailed).error.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final position = context.select<MainNavigationBloc, Position?>((value) => value.state.position);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    return MultiBlocProvider(
      providers: [
        BlocProvider(
          create: (context) {
            final homeBloc = HomeBloc(
              guardRepository: RepositoryProvider.of(context),
              commonRepository: RepositoryProvider.of(context),
              loadingHandler: LoadingDialogHandler(context: context),
              localStorageService: DependencyHelper.instance.get(),
              amazonRepository: RepositoryProvider.of(context),
            );
            context.read<MainNavigationBloc>().add(const MainSocketConnect());
            homeBloc.add(CurrentLocation({UserType.guard}.contains(userType), position, true));
            homeBloc.add(const CheckLocationService());
            if ({UserType.companyRole, UserType.company, UserType.siteSupervisor}.contains(userType)) {
              homeBloc.add(GetDashboardData());
            }
            if ({UserType.guard, UserType.siteSupervisor}.contains(userType)) {
              homeBloc.add(const RunningSchedule());
              homeBloc.add(GuardAttendanceEvent());
              homeBloc.add(TodayShiftListEvent());
            }

            return homeBloc;
          },
        ),
        BlocProvider(
          create: (context) {
            final cubit = EmployeeAvailabilityOverviewCubit(companyRepository: RepositoryProvider.of(context));
            final rolePermissionList = context.read<UserProfileBloc>().state.rolePermissionList;
            if ({UserType.companyRole, UserType.company}.contains(userType) &&
                (!{UserType.companyRole}.contains(userType) ||
                    rolePermissionList.contains(RolePermissionEnum.employeeAvailabilityList.key))) {
              cubit.fetchOverview();
            }
            return cubit;
          },
        ),
        BlocProvider(
          create: (context) {
            final cubit = ActiveSosAlertsCubit(socketClientService: DependencyHelper.instance.get());
            if ({UserType.companyRole, UserType.company, UserType.siteSupervisor, UserType.guard}.contains(userType)) {
              cubit.initialize();
            }
            return cubit;
          },
        ),
      ],
      child: MultiBlocListener(
        listeners: [
          BlocListener<HomeBloc, HomeState>(
            listener: _onStatusChanged,
            listenWhen: (previous, current) => previous.status != current.status,
          ),
          BlocListener<UserProfileBloc, UserProfileState>(
            listenWhen: (previous, current) =>
                previous.data != current.data || previous.rolePermissionList != current.rolePermissionList,
            listener: (context, profileState) {
              _HomeViewState._refreshInitialData(context, userOverride: profileState.data);
            },
          ),
        ],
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

class _HomeViewState extends State<_HomeView> with WidgetsBindingObserver {
  StreamSubscription<dynamic>? _subscription;
  late final LocalStorageService _pref;
  bool _isInitialConnectivity = true;
  bool _isFirst = true;

  MainNavigationBloc get cubit => BlocProvider.of(context);

  @override
  void initState() {
    super.initState();
    _pref = DependencyHelper.instance<LocalStorageService>();
    WidgetsFlutterBinding.ensureInitialized();
    WidgetsBinding.instance.addObserver(this);
    _subscription = Connectivity().onConnectivityChanged.listen(_onConnectivityChange);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _refreshInitialData(context);
    });
  }

  static void _refreshInitialData(BuildContext context, {UserData? userOverride}) {
    final profileBloc = context.read<UserProfileBloc>();
    final userData = userOverride ?? profileBloc.state.data;
    if (userData == null) return;

    final type = UserType.values.firstWhereOrNull((element) => element.value == userData.userType);
    final homeBloc = context.read<HomeBloc>();
    if ({UserType.companyRole, UserType.company}.contains(type)) {
      if (homeBloc.state.dashboardData == null) {
        homeBloc.add(GetDashboardData());
      }
      final rolePermissionList = profileBloc.state.rolePermissionList;
      if (!{UserType.companyRole}.contains(type) ||
          rolePermissionList.contains(RolePermissionEnum.employeeAvailabilityList.key)) {
        context.read<EmployeeAvailabilityOverviewCubit>().fetchOverview();
      }
      context.read<ActiveSosAlertsCubit>().initialize();
    }
    if ({UserType.siteSupervisor, UserType.guard}.contains(type)) {
      homeBloc.add(const RunningSchedule());
      homeBloc.add(GuardAttendanceEvent());
      if (homeBloc.state.guardShiftList == null) {
        homeBloc.add(TodayShiftListEvent());
      }
      context.read<ActiveSosAlertsCubit>().initialize();
    }
  }

  void _onConnectivityChange(List<ConnectivityResult> event) {
    if (_isInitialConnectivity) {
      _isInitialConnectivity = false;
      return;
    }
    final userData = _pref.userData;
    for (final element in event) {
      bool hasInternet = element != ConnectivityResult.none;
      if (hasInternet) {
        _refreshInitialData(context, userOverride: userData);
        UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
        if ({UserType.companyRole, UserType.company, UserType.siteSupervisor}.contains(userType)) {
          context.read<HomeBloc>().add(GetDashboardData());
          final rolePermissionList = context.read<UserProfileBloc>().state.rolePermissionList;
          if ({UserType.company}.contains(userType) ||
              ({UserType.companyRole}.contains(userType) &&
                  rolePermissionList.contains(RolePermissionEnum.employeeAvailabilityList.key))) {
            context.read<EmployeeAvailabilityOverviewCubit>().fetchOverview();
          }
          context.read<ActiveSosAlertsCubit>().requestActiveAlerts();
        }
        if ({UserType.guard, UserType.siteSupervisor}.contains(userType)) {
          context.read<HomeBloc>().add(const CheckLocationService());
          context.read<ActiveSosAlertsCubit>().requestActiveAlerts();
        }
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused || state == AppLifecycleState.inactive) {
      _isFirst = true;
    }
    if (state == AppLifecycleState.resumed && _isFirst) {
      location(context);
      _isFirst = false;
      context.read<MainNavigationBloc>().add(const MainSocketConnect());
      context.read<HomeBloc>().add(const CheckLocationService());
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
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final l10n = context.localizations;
    List<CardData> cardItems = [
      CardData(
        svgAsset: DrawerOptionEnum.site.icon,
        title: DrawerOptionEnum.site.getLocalizedValue(context),
        text: 'Site',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.siteSupervisor.icon,
        title: DrawerOptionEnum.siteSupervisor.getLocalizedValue(context),
        text: 'Site Supervisor',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.guardType.icon,
        title: DrawerOptionEnum.guard.getLocalizedValue(context),
        text: 'Guard',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.shifting.icon,
        title: DrawerOptionEnum.shifting.getLocalizedValue(context),
        text: 'Shifting',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.guardType.icon,
        title: DrawerOptionEnum.assignGuard.getLocalizedValue(context),
        text: 'Assign Guard (Scheduling)',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.task.icon,
        title: DrawerOptionEnum.task.getLocalizedValue(context),
        text: 'Task',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.penalties.icon,
        title: DrawerOptionEnum.penalties.getLocalizedValue(context),
        text: 'Penalties',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.leave.icon,
        title: DrawerOptionEnum.leave.getLocalizedValue(context),
        text: 'Leave',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.delivery.icon,
        title: DrawerOptionEnum.delivery.getLocalizedValue(context),
        text: 'Delivery',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.deliveryTypes.icon,
        title: DrawerOptionEnum.deliveryTypes.getLocalizedValue(context),
        text: 'Delivery Types',
      ),
    ];

    if ({UserType.companyRole}.contains(userType)) {
      final permissionToKeyMap = {
        RolePermissionEnum.siteList.key: 'Site',
        RolePermissionEnum.siteSupervisorList.key: 'Site Supervisor',
        RolePermissionEnum.leaveList.key: 'Leave',
        RolePermissionEnum.employeeList.key: 'Guard',
        RolePermissionEnum.schedulingList.key: 'Assign Guard (Scheduling)',
        RolePermissionEnum.shiftingList.key: 'Shifting',
        RolePermissionEnum.taskMainList.key: 'Task',
      };

      for (final entry in permissionToKeyMap.entries) {
        if (!rolePermissionList.contains(entry.key)) {
          cardItems.removeWhere((element) => element.text == entry.value);
        }
      }
      if (!rolePermissionList.contains(RolePermissionEnum.penaltyList.key)) {
        cardItems.removeWhere((element) => element.text == 'Penalties');
      }
      if (!rolePermissionList.contains(RolePermissionEnum.deliveryList.key)) {
        cardItems.removeWhere((element) => element.text == 'Delivery');
      }
      if (!rolePermissionList.contains(RolePermissionEnum.deliveryTypeList.key)) {
        cardItems.removeWhere((element) => element.text == 'Delivery Types');
      }
    }
    final siteCardItems = [
      CardData(
        svgAsset: DrawerOptionEnum.task.icon,
        title: DrawerOptionEnum.task.getLocalizedValue(context),
        text: 'Task',
      ),
      CardData(svgAsset: DrawerOptionEnum.task.icon, title: l10n.taskPenalties, text: 'Task Penalties'),
      CardData(
        svgAsset: DrawerOptionEnum.leave.icon,
        title: DrawerOptionEnum.leave.getLocalizedValue(context),
        text: 'Leave',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.visitor.icon,
        title: DrawerOptionEnum.visitor.getLocalizedValue(context),
        text: 'Visitor',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.delivery.icon,
        title: DrawerOptionEnum.delivery.getLocalizedValue(context),
        text: 'Delivery',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.shifting.icon,
        title: DrawerOptionEnum.shifting.getLocalizedValue(context),
        text: 'Shifting',
      ),
      CardData(
        svgAsset: DrawerOptionEnum.assignGuard.icon,
        title: DrawerOptionEnum.assignGuard.getLocalizedValue(context),
        text: 'Assign Guard (Scheduling)',
      ),
    ];
    final dashboardCardItems = userType == UserType.siteSupervisor ? siteCardItems : cardItems;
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
            child: _HomeUserAvatar(userData: userData),
          ),
        ),
        leadingWidth: 74,
        titleWidget: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            userData == null
                ? const TextShimmer(width: 100)
                : Text(userData.name, style: textTheme.titleSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            const Gap(Spacing.xSmall),
            BlocSelector<HomeBloc, HomeState, String>(
              selector: (state) => state.fullAddress,
              builder: (context, fullAddress) {
                if (fullAddress.isNullOrEmpty) {
                  return const SizedBox.shrink();
                }
                return Text(
                  fullAddress,
                  key: const Key('address'),
                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onPrimaryContainer),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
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
              offset: const Offset(-8, 3),
              isLabelVisible: (notificationCount ?? 0) > 0,
              label: Text(
                (notificationCount ?? 0) > 99 ? '99+' : '$notificationCount',
                style: textTheme.labelSmall?.copyWith(color: Colors.white, fontSize: 12),
                textAlign: TextAlign.center,
              ),
              child: const CommonCircularIcon(icon: SvgIcons.icnNotification, iconSize: 26),
            ),
          ),
          if (userType == UserType.guard || userType == UserType.siteSupervisor) ...[
            const Gap(Spacing.small),
            BlocSelector<HomeBloc, HomeState, bool>(
              selector: (state) => state.isCheckIn,
              builder: (context, isCheckIn) {
                return GestureDetector(
                  onTap: () async {
                    await locationPermission(context, () {
                      final canSend = userType == UserType.siteSupervisor || isCheckIn;
                      if (canSend) {
                        context.push('${context.currentPath}/sos-screen');
                      } else {
                        showErrorMessage(context: context, content: l10n.sosAlertMessage);
                      }
                    });
                  },
                  child: CommonCircularIcon(icon: SvgIcons.icnSos, foregroundColor: colorScheme.error, iconSize: 32),
                );
              },
            ),
          ],
          const Gap(Spacing.large),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () {
          context.read<UserProfileBloc>().add(const FetchUserProfile());
          if ({UserType.companyRole, UserType.company, UserType.siteSupervisor}.contains(userType)) {
            context.read<HomeBloc>().add(GetDashboardData());
            final rolePermissionList = context.read<UserProfileBloc>().state.rolePermissionList;
            if ({UserType.company}.contains(userType) ||
                ({UserType.companyRole}.contains(userType) &&
                    rolePermissionList.contains(RolePermissionEnum.employeeAvailabilityList.key))) {
              context.read<EmployeeAvailabilityOverviewCubit>().fetchOverview();
            }
            context.read<ActiveSosAlertsCubit>().requestActiveAlerts();
          }
          if ({UserType.guard, UserType.siteSupervisor}.contains(userType)) {
            context.read<HomeBloc>().add(const RunningSchedule());
            context.read<HomeBloc>().add(GuardAttendanceEvent());
            context.read<HomeBloc>().add(TodayShiftListEvent());
            context.read<HomeBloc>().add(const CheckLocationService());
            context.read<ActiveSosAlertsCubit>().requestActiveAlerts();
          }
          return Future.value();
        },
        child: BlocBuilder<HomeBloc, HomeState>(
          builder: (context, state) {
            // Show Shimmer loading only when userData is null (profile not loaded yet)
            if (userData == null) {
              return const DashboardHomeShimmer();
            }

            if ({UserType.companyRole, UserType.company, UserType.siteSupervisor}.contains(userType)) {
              if (state.dashboardData == null) {
                return const DashboardHomeShimmer();
              }
              if ({UserType.companyRole}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.companyDashboard.key))) {
                return SafeArea(
                  child: AccessDeniedView(
                    title: l10n.sorryYouDontHavePermissionToViewTheDashboard,
                    showBackButton: false,
                  ),
                );
              }

              return ListView(
                padding: PaddingValue.large,
                physics: const AlwaysScrollableScrollPhysics(),
                shrinkWrap: true,
                children: [
                  const ActiveSosAlertsWidget(),
                  if (userType == UserType.siteSupervisor) ...[
                    const Gap(Spacing.large),
                    HomeAttendanceCard(
                      state: state,
                      userData: userData,
                      showCheckInAction: _pref.userAlreadyCheckIn ?? false,
                    ),
                    const Gap(Spacing.large),
                    _TodayScheduleCard(state: state, onlyRunningSchedule: true),
                    const Gap(Spacing.large),
                  ],
                  if (userType == UserType.company && state.dashboardData?.isCeoAssigned == false) ...[
                    const CeoRoleAssignmentAlertBanner(),
                    const Gap(Spacing.large),
                  ],
                  if (userType != UserType.siteSupervisor) ...[
                    DashboardCardView(
                      title: l10n.totalSites,
                      todayTitle: l10n.todaySites,
                      totalCount: state.dashboardData?.sites?.totalSites ?? 0,
                      todayCount: state.dashboardData?.sites?.todaySites ?? 0,
                      image: SvgIcons.icnSiteFill,
                    ),
                    const Gap(Spacing.large),
                  ],
                  DashboardCardView(
                    title: l10n.totalEmployees,
                    todayTitle: l10n.todayEmployees,
                    totalCount: state.dashboardData?.guard?.totalGuards ?? 0,
                    todayCount: state.dashboardData?.guard?.todayGuards ?? 0,
                    image: SvgIcons.icnMultiPersonFill,
                  ),
                  const Gap(Spacing.normal),
                  if (dashboardCardItems.isNotEmpty) Text(l10n.mainFeatures, style: context.textTheme.bodyLarge),
                  const Gap(Spacing.normal),
                  WrapContainersView(userType: userType, cardItems: dashboardCardItems),
                  if ({UserType.company}.contains(userType) ||
                      ({UserType.companyRole}.contains(userType) &&
                          rolePermissionList.contains(RolePermissionEnum.employeeAvailabilityList.key))) ...[
                    const Gap(Spacing.xxLarge),
                    const EmployeeAvailabilityOverviewWidget(),
                  ],
                  Gap(AppBottomBar.occupiedHeight(context) + Spacing.medium),
                ],
              );
            }

            if (state.loading && state.guardShiftList == null) {
              return const GuardHomeShimmer();
            }
            return ListView(
              padding: PaddingValue.large,
              physics: const AlwaysScrollableScrollPhysics(),
              shrinkWrap: true,
              children: [
                const ActiveSosAlertsWidget(senderUserTypes: {UserType.siteSupervisor, UserType.siteManagement}),
                HomeAttendanceCard(
                  state: state,
                  userData: userData,
                  showCheckInAction: _pref.userAlreadyCheckIn ?? false,
                ),
                const Gap(Spacing.large),
                Row(
                  spacing: Spacing.small,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    DashboardButton(
                      icon: SvgIcons.icnTask,
                      text: l10n.tasksAndnlogs,
                      backgroundColor: AppColors.dashboard1,
                      iconColor: AppColors.blue,
                      onTap: () => context.read<MainNavigationBloc>().add(
                        const MainNavigationDestinationChanged(MainNavDestination.tasks),
                      ),
                    ),
                    DashboardButton(
                      icon: SvgIcons.icnNote,
                      text: l10n.incidentReport,
                      backgroundColor: AppColors.dashboard2,
                      iconColor: AppColors.green,
                      onTap: () => context.push('${context.currentPath}/incident-reports'),
                    ),
                    DashboardButton(
                      icon: SvgIcons.icnProfile,
                      text: l10n.visitornlog,
                      backgroundColor: AppColors.dashboard3,
                      iconColor: AppColors.purple,
                      onTap: () => context.push('${context.currentPath}/visitor-log'),
                    ),
                  ],
                ),
                const Gap(Spacing.small),
                Row(
                  spacing: Spacing.small,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    DashboardButton(
                      icon: SvgIcons.icnChat,
                      text: l10n.chat,
                      backgroundColor: AppColors.dashboard1,
                      iconColor: AppColors.blue,
                      onTap: () => context.push('${context.currentPath}/chat'),
                    ),
                    DashboardButton(
                      icon: SvgIcons.icnTask,
                      text: l10n.assets,
                      backgroundColor: AppColors.dashboard2,
                      iconColor: AppColors.green,
                      onTap: () => context.push('${context.currentPath}/assets'),
                    ),
                    DashboardButton(
                      icon: SvgIcons.icnUploadDocument,
                      text: l10n.deliveryTitle,
                      backgroundColor: AppColors.dashboard3,
                      iconColor: AppColors.purple,
                      onTap: () => context.push('${context.currentPath}/delivery'),
                    ),
                  ],
                ),
                const Gap(Spacing.large),
                _TodayScheduleCard(state: state),
                Gap(AppBottomBar.occupiedHeight(context) + Spacing.medium),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _TodayScheduleCard extends StatelessWidget {
  const _TodayScheduleCard({required this.state, this.onlyRunningSchedule = false});

  final HomeState state;
  final bool onlyRunningSchedule;

  /// The running-schedule API returns one record. Match that record in today's
  /// assignments so the card can show its shift time, and never the full list.
  GuardShiftData? get _runningShift {
    final running = state.runningScheduleData;
    final list = state.guardShiftList;
    if (running == null || list == null || list.isEmpty) return null;

    final runningId = running.id;
    if (runningId != null && runningId.isNotEmpty) {
      final byId = list.where((item) => item.id == runningId);
      if (byId.isNotEmpty) return byId.first;
    }

    final siteId = running.site?.id;
    if (siteId == null || siteId.isEmpty) return null;
    final atSite = list.where((item) => item.siteId == siteId || item.site?.id == siteId);
    if (atSite.length == 1) return atSite.first;

    final samePeriod = atSite.where((item) {
      final sameStart = running.fromDate == null || _sameInstant(item.fromDate, running.fromDate);
      final sameEnd = running.toDate == null || _sameInstant(item.toDate, running.toDate);
      return sameStart && sameEnd;
    });
    return samePeriod.length == 1 ? samePeriod.first : null;
  }

  bool _sameInstant(DateTime? left, DateTime? right) {
    if (left == null || right == null) return false;
    return left.toUtc().millisecondsSinceEpoch == right.toUtc().millisecondsSinceEpoch;
  }

  String? _runningPeriodLabel(BuildContext context) {
    final schedule = state.runningScheduleData;
    if (schedule == null) return null;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final from = schedule.fromDate?.convertUtcToZone(timezone) ?? '';
    final to = schedule.toDate?.convertUtcToZone(timezone) ?? '';
    final label = [from, to].where((part) => part.isNotEmpty).join(' - ');
    return label.isEmpty ? null : label;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final runningSchedule = onlyRunningSchedule ? state.runningScheduleData : null;
    final hasRunningSchedule = runningSchedule?.id?.isNotEmpty ?? false;
    final runningShift = onlyRunningSchedule ? _runningShift : null;
    final schedules = onlyRunningSchedule
        ? (runningShift == null ? <GuardShiftData>[] : [runningShift])
        : state.guardShiftList;

    return CommonCard(
      padding: PaddingValue.large,
      child: Builder(
        builder: (context) {
          if (state.shiftLoading && schedules == null) {
            return const Center(child: HomeShiftingItemShimmer());
          }
          if (onlyRunningSchedule && !hasRunningSchedule && state.shiftLoading) {
            return const Center(child: HomeShiftingItemShimmer());
          }

          if (!onlyRunningSchedule && schedules == null) {
            final error = context.select<HomeBloc, Object?>((value) => value.state.error);
            if (error != null && error == const NetworkConnectionException()) {
              return _SchedulePlaceholder(
                icon: LottieBuilder.asset(LottieFiles.noInternet, fit: BoxFit.contain, height: 96),
                title: l10n.internetErrorTitle,
                description: l10n.internetErrorDescription,
              );
            }
            return _SchedulePlaceholder(
              icon: LottieBuilder.asset(LottieFiles.emptyView, height: 110, fit: BoxFit.contain),
              title: l10n.noScheduleFoundForToday,
            );
          }

          if (onlyRunningSchedule && !hasRunningSchedule) {
            return _SchedulePlaceholder(
              icon: LottieBuilder.asset(LottieFiles.emptyList, height: 110, fit: BoxFit.contain),
              title: l10n.noScheduleFoundForToday,
            );
          }

          if (!onlyRunningSchedule && (schedules?.isEmpty ?? true)) {
            return _SchedulePlaceholder(
              icon: LottieBuilder.asset(LottieFiles.emptyList, height: 110, fit: BoxFit.contain),
              title: l10n.noScheduleFoundForToday,
            );
          }

          final visible = schedules ?? <GuardShiftData>[];
          final siteName = runningShift?.site?.name ?? runningSchedule?.site?.name;
          final address = runningShift?.site?.address?.fullAddress ?? runningSchedule?.site?.address?.fullAddress;

          return Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l10n.todaySchedule,
                    style: Theme.of(
                      context,
                    ).textTheme.bodyLarge?.copyWith(color: Theme.of(context).colorScheme.onPrimaryContainer),
                  ),
                  if (visible.isNotEmpty)
                    GestureDetector(
                      onTap: () {
                        context.push('${context.currentPath}/shift-details', extra: visible.first);
                      },
                      child: Icon(Icons.info_outline, color: Theme.of(context).colorScheme.onPrimaryContainer),
                    ),
                ],
              ),
              const Gap(Spacing.normal),
              if (onlyRunningSchedule)
                _AssignedScheduleBody(
                  shift: runningShift?.shift,
                  siteName: siteName,
                  address: address,
                  timeSubtitle: runningShift?.shift == null ? _runningPeriodLabel(context) : null,
                )
              else
                ListView.separated(
                  padding: EdgeInsets.zero,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: visible.length,
                  separatorBuilder: (c, _) => const CommonDivider(),
                  itemBuilder: (context, index) {
                    final item = visible[index];
                    return _AssignedScheduleBody(
                      shift: item.shift,
                      siteName: item.site?.name,
                      address: item.site?.address?.fullAddress,
                    );
                  },
                ),
            ],
          );
        },
      ),
    );
  }
}

class _AssignedScheduleBody extends StatelessWidget {
  const _AssignedScheduleBody({required this.shift, required this.siteName, required this.address, this.timeSubtitle});

  final Shift? shift;
  final String? siteName;
  final String? address;
  final String? timeSubtitle;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final shiftName = shift?.shiftName?.trim() ?? '';
    return Column(
      children: [
        _ScheduleItem(
          icon: Icons.access_time,
          title: shiftName.isEmpty ? l10n.todaySchedule : '$shiftName Shift',
          subtitle:
              timeSubtitle ??
              '${convertTo12HourFormat(shift?.startTime ?? '')} to ${convertTo12HourFormat(shift?.endTime ?? '')}',
        ),
        const Gap(Spacing.medium),
        _ScheduleItem(icon: Icons.assignment, title: l10n.site, subtitle: siteName ?? ''),
        const Gap(Spacing.medium),
        _ScheduleItem(icon: Icons.location_on_outlined, title: l10n.workLocation, subtitle: address ?? ''),
      ],
    );
  }
}

class _SchedulePlaceholder extends StatelessWidget {
  const _SchedulePlaceholder({required this.icon, required this.title, this.description});

  final Widget icon;
  final String title;
  final String? description;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Spacing.small),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          icon,
          const Gap(Spacing.small),
          Text(
            title,
            style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
            textAlign: TextAlign.center,
          ),
          if (!description.isNullOrEmpty) ...[
            const Gap(Spacing.xSmall),
            Text(
              description ?? '',
              style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
              textAlign: TextAlign.center,
            ),
          ],
        ],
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
          decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.surface),
          child: Icon(icon, size: 20, color: context.colorScheme.onSurface),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: Spacing.xSmall,
            children: [
              Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
              Text(subtitle, style: const TextStyle(fontSize: 13)),
            ],
          ),
        ),
      ],
    );
  }
}

class DashboardButton extends StatelessWidget {
  final String icon;
  final String text;
  final Color backgroundColor;
  final Color iconColor;
  final Color? textColor;
  final VoidCallback? onTap;

  const DashboardButton({
    super.key,
    required this.icon,
    required this.text,
    required this.backgroundColor,
    required this.iconColor,
    this.onTap,
    this.textColor,
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 96),
          decoration: BoxDecoration(
            color: backgroundColor,
            borderRadius: ShapeBorderRadius.medium,
            border: Border.all(color: iconColor.withAlpha(80)),
          ),
          padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.medium),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: Spacing.small,
            children: [
              SvgImageFromAsset(icon, color: iconColor, height: 26),
              Text(
                text.replaceAll(RegExp(r'[\r\n]|\\n'), ' ').replaceAll(RegExp(r'\s+'), ' ').trim(),
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  height: 1.25,
                  color: textColor ?? context.colorScheme.onSurface,
                ),
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HomeUserAvatar extends StatelessWidget {
  final UserData? userData;

  const _HomeUserAvatar({required this.userData});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    if (userData == null) {
      return const IconShimmer(size: 34);
    }

    if (!userData!.profileImage.isNullOrEmpty) {
      return Container(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: colorScheme.onSecondaryContainer),
        ),
        child: ClipOval(
          child: NetworkImageBuilder(
            imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${userData!.profileImage}',
            fit: BoxFit.cover,
            height: 42,
            width: 42,
            placeholderBuilder: (context) => const UserAvatar(size: 42),
          ),
        ),
      );
    }

    final initials = userData!.name.toDefaultProfile();
    if (initials.isEmpty) {
      return const UserAvatar(size: 42);
    }

    return CircleAvatar(
      radius: 21,
      child: Text(initials, style: TextStyle(color: colorScheme.onPrimary)),
    );
  }
}

/*Future<void> _showDebugAttendanceBottomSheet(BuildContext context, HomeState state) async {
  final homeBloc = context.read<HomeBloc>();

  String? selectedSelfie;
  String? selectedSite;

  final selfies = [
    {'name': 'Nidhi', 'path': 'profile/1782725690540_d3e1d95af233760701198e8a7e3355b3.jpg'},
    {'name': 'V7', 'path': 'profile/1782724942997_c1dc57c7028b37f3145ccf7fc66d1c20.jpg'},
    {'name': 'Yash', 'path': 'profile/1782280296918_ab8883445dd7b771bcb1dd26d926f455.jpg'},
    {'name': 'RAJ', 'path': 'profile/1786601652968_c4a69755915a206d2137197bd3809b9c.jpg'},
  ];

  final sites = [
    {'name': 'Raj', 'key': 'NmEyYmFmZTU2NTk0ODk2ZjdmY2YwZjQ4.47d2ee9e3f0e345b4dd7a32b31472a78ad67bcefa405b326a3c3e2df9995434f'},
    {'name': 'SP ADAJAN', 'key': 'NmEyYjdlODc3ZmY2MDMwODcwYTRlNzZk.999800441809b8606a44e663725d08082a4dfc6d49e0f4f92033a0dd3f517c95'},
    {'name': 'Peru', 'key': 'NmE0NDlhOWUxMjcwZDAzZDQwYzJiYjdl.1beb1266ae92795f29ee6cfca386b54bb88ada585665a5eb9542004d753effcc'},
    {'name': 'American Samou', 'key': 'NmEzYmFlZjI4YTVjOGZiNjhlNjc5NWNm.e9dc3357f5bcac9b2f6c7884476e1d332f0cc26f0bc59be02011a96139780ee7'},
    {'name': 'JUNOMONETA', 'key': 'NmE0NDlhOWUxMjcwZDAzZDQwYzJiYjdl.0128e61073cbdf0b75c02ebbe85fe9c20057be38f9b9e15fdaa60727148b4396'},
  ];

await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (ctx) {
      return StatefulBuilder(
        builder: (ctx, setModalState) {
          return SafeArea(
            child: Container(
              padding: EdgeInsets.only(
                left: 16, right: 16, top: 16,
                bottom: MediaQuery.of(ctx).viewInsets.bottom + 16,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Fast Debug Attendance', style: Theme.of(ctx).textTheme.titleLarge),
                  const SizedBox(height: 16),

                  Text('Select Selfie', style: Theme.of(ctx).textTheme.titleMedium),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: selfies.map((s) => ChoiceChip(
                      label: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          ClipOval(
                            child: NetworkImageBuilder(
                              imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${s['path']}',
                              height: 24, width: 24, fit: BoxFit.cover,
                              placeholderBuilder: (context) => const Icon(Icons.person, size: 24),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(s['name']!),
                        ],
                      ),
                      selected: selectedSelfie == s['path'],
                      onSelected: (val) {
                        setModalState(() => selectedSelfie = s['path']);
                      },
                    )).toList(),
                  ),
                  const SizedBox(height: 16),

                  Text('Select Site', style: Theme.of(ctx).textTheme.titleMedium),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: [
                      ...sites.map((s) => ChoiceChip(
                        label: Text(s['name']!),
                        selected: selectedSite == s['key'],
                        onSelected: (val) {
                          setModalState(() => selectedSite = s['key']);
                        },
                      )),
                      ChoiceChip(
                        label: const Text('Scan QR'),
                        selected: selectedSite == 'SCAN',
                        onSelected: (val) {
                          setModalState(() => selectedSite = 'SCAN');
                        },
                      ),
                    ],
                  ),

                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: (selectedSelfie == null || selectedSite == null) ? null : () {
                        Navigator.pop(ctx);
                        if (selectedSite == 'SCAN') {
                          homeBloc.debugMockSelfiePath = selectedSelfie;
                          context.push('${context.currentPath}/qr-scan', extra: homeBloc);
                        } else {
                          homeBloc.add(FastDebugAttendance(selfiePath: selectedSelfie!, qrKey: selectedSite!));
                        }
                      },
                      child: const Text('Submit'),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      );
    },
  );
}*/
