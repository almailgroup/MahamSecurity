import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/account_delete_request/account_delete_request_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_socket_bus.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/profile_event.dart';

enum DrawerOptionEnum {
  dashboard('Dashboard', SvgIcons.icnHome),
  attendance('Attendance', SvgIcons.icnCalendar),
  leave('Leave', SvgIcons.icnLeave),
  visitor('Visitor', SvgIcons.icnVisitorLog),
  sos('SOS', SvgIcons.icnSos),
  sosAlertHistory('SOS Alerts', SvgIcons.icnNotification),
  instruction('Instruction', SvgIcons.icnInstruction),
  payroll('Payroll', SvgIcons.icnPay),
  payslips('Payslips', SvgIcons.icnPay),
  mark('Mark or Note', SvgIcons.icnNote),
  shift('Shift', SvgIcons.icnShift),
  logOut('Logout', SvgIcons.icnLogout),
  guard('Employee', SvgIcons.icnMultiPerson),
  shifting('Shifting', SvgIcons.icnShift),
  assignGuard('Scheduling List', SvgIcons.icnMultiPerson),
  site('Site', SvgIcons.icnSite),
  siteSupervisor('Site Supervisor', SvgIcons.icnMultiPerson),
  guardType('Employee Type', SvgIcons.icnMultiPerson),
  task('Task', SvgIcons.icnTask),
  rolePermission('Role & Permission', SvgIcons.icnPrivacyPolicy),
  deActiveAccount('Delete Account', SvgIcons.icnDeActiveAccount),
  profileUpdateRequests('Profile Update Requests', SvgIcons.icnProfile),
  accountDeleteRequests('Account Delete Request', SvgIcons.icnDeActiveAccount),
  employeeRequests('Employee Requests', SvgIcons.icnProfile),
  attendanceApproval('Attendance Approval', SvgIcons.icnCalendar),
  employeeAvailability('Availability', SvgIcons.icnCalendar),
  employeeNotes('Notes', SvgIcons.icnNote),
  leavePolicy('Leave-Policy', SvgIcons.icnPrivacyPolicy),
  complaint('Complain', SvgIcons.icnInfo),
  attendanceModule('Attendance', SvgIcons.icnCalendar),
  manualEntryList('Manual Entry', SvgIcons.icnNote),
  incidentReports('Incident Reports', SvgIcons.icnNote),
  missedSelfieActions('Selfie Request', SvgIcons.icnCamera),
  penalties('Penalties', SvgIcons.icnPay),
  peerVerification('Peer Verification', SvgIcons.icnCamera),
  penaltyOptions('Penalty Options', SvgIcons.icnPay),
  assetsModule('Assets', SvgIcons.icnTask),
  assets('Assets', SvgIcons.icnTask),
  assetCategories('Categories', SvgIcons.icnTask),
  schedulingModule('Scheduling', SvgIcons.icnCalendar),
  leaveModule('Leave Management', SvgIcons.icnLeave),
  delivery('Delivery', SvgIcons.icnUploadDocument),
  deliveryModule('Deliveries', SvgIcons.icnUploadDocument),
  deliveryTypes('Types', SvgIcons.icnUploadDocument),
  news('News', SvgIcons.icnNote),
  myNews('My News', SvgIcons.icnNotification),
  announcements('Announcements', SvgIcons.icnInfo),
  myAnnouncements('My Announcements', SvgIcons.icnNotification),
  chat('Chat', SvgIcons.icnChat);

  final String icon;
  final String title;

  const DrawerOptionEnum(this.title, this.icon);

  String getLocalizedValue(BuildContext context) {
    final l10n = context.localizations;
    switch (this) {
      case DrawerOptionEnum.dashboard:
        return l10n.dashboardTitle;
      case DrawerOptionEnum.attendance:
        return l10n.attendance;
      case DrawerOptionEnum.leave:
        return l10n.leave;
      case DrawerOptionEnum.visitor:
        return l10n.visitorLog;
      case DrawerOptionEnum.sos:
        return l10n.sos;
      case DrawerOptionEnum.sosAlertHistory:
        return l10n.sosAlertsTitle;
      case DrawerOptionEnum.instruction:
        return l10n.instruction;
      case DrawerOptionEnum.payroll:
        return l10n.payroll;
      case DrawerOptionEnum.payslips:
        return l10n.payslips;
      case DrawerOptionEnum.mark:
        return l10n.markOrNote;
      case DrawerOptionEnum.shift:
        return l10n.shift;
      case DrawerOptionEnum.logOut:
        return l10n.logout;
      case DrawerOptionEnum.guard:
        return l10n.employee;
      case DrawerOptionEnum.shifting:
        return l10n.shifting;
      case DrawerOptionEnum.assignGuard:
        return l10n.schedulingListTitle;
      case DrawerOptionEnum.site:
        return l10n.site;
      case DrawerOptionEnum.siteSupervisor:
        return l10n.siteSupervisorList;
      case DrawerOptionEnum.guardType:
        return l10n.employeeType;
      case DrawerOptionEnum.task:
        return l10n.task;
      case DrawerOptionEnum.rolePermission:
        return l10n.rolePermission;
      case DrawerOptionEnum.deActiveAccount:
        return l10n.deactiveAccount;
      case DrawerOptionEnum.profileUpdateRequests:
        return l10n.profileUpdateRequests;
      case DrawerOptionEnum.accountDeleteRequests:
        return l10n.accountDeleteRequest;
      case DrawerOptionEnum.employeeRequests:
        return l10n.employeeRequests;
      case DrawerOptionEnum.attendanceApproval:
        return l10n.attendanceApproval;
      case DrawerOptionEnum.employeeAvailability:
        return l10n.employeeAvailability;
      case DrawerOptionEnum.employeeNotes:
        return l10n.notes;
      case DrawerOptionEnum.leavePolicy:
        return l10n.leavePolicy;
      case DrawerOptionEnum.complaint:
        return l10n.complainTitle;
      case DrawerOptionEnum.attendanceModule:
        return l10n.attendance;
      case DrawerOptionEnum.manualEntryList:
        return l10n.attendanceApprovalManualEntry;
      case DrawerOptionEnum.incidentReports:
        return l10n.incidentReports;
      case DrawerOptionEnum.missedSelfieActions:
        return l10n.missedSelfieActions;
      case DrawerOptionEnum.penalties:
        return l10n.penalties;
      case DrawerOptionEnum.peerVerification:
        return l10n.peerVerification;
      case DrawerOptionEnum.penaltyOptions:
        return l10n.penaltyOptions;
      case DrawerOptionEnum.assetsModule:
      case DrawerOptionEnum.assets:
        return l10n.assets;
      case DrawerOptionEnum.assetCategories:
        return l10n.assetCategories;
      case DrawerOptionEnum.schedulingModule:
        return l10n.schedulingTitle;
      case DrawerOptionEnum.leaveModule:
        return l10n.leaveManagementTitle;
      case DrawerOptionEnum.delivery:
        return l10n.deliveryTitle;
      case DrawerOptionEnum.deliveryModule:
        return l10n.deliveryMenu;
      case DrawerOptionEnum.deliveryTypes:
        return l10n.deliveryTypes;
      case DrawerOptionEnum.news:
        return l10n.newsTitle;
      case DrawerOptionEnum.myNews:
        return l10n.myNews;
      case DrawerOptionEnum.announcements:
        return l10n.announcement;
      case DrawerOptionEnum.myAnnouncements:
        return l10n.myAnnouncements;
      case DrawerOptionEnum.chat:
        return l10n.chat;
    }
  }
}

class ProfileView extends StatelessWidget {
  const ProfileView({super.key});

  void _onLogoutStatusChanged(BuildContext context, ProfileState state) {
    if (state.logoutStatus case ProgressStatusSuccess<bool>()) {
      context.go('/login');
      context.read<MainNavigationBloc>().add(const MainSocketDisConnect());
      context.read<UserProfileBloc>().add(const UserLoggedOut());
    } else if (state.deActiveAccountStatus case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.accountDeleteRequestSubmittedSuccessfully);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ProfileBloc(
        authRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        userRepository: RepositoryProvider.of(context),
        localStorageService: DependencyHelper.instance.get(),
        socketClientService: DependencyHelper.instance.get(),
      ),
      child: BlocListener<ProfileBloc, ProfileState>(
        listenWhen: (previous, current) =>
            previous.logoutStatus != current.logoutStatus ||
            previous.deActiveAccountStatus != current.deActiveAccountStatus,
        listener: _onLogoutStatusChanged,
        child: const _ProfileView(),
      ),
    );
  }
}

class _ProfileView extends StatefulWidget {
  const _ProfileView();

  @override
  State<_ProfileView> createState() => _ProfileViewState();
}

class _ProfileViewState extends State<_ProfileView> {
  GoRouter? _router;

  @override
  void initState() {
    super.initState();
    _refreshPendingCounts();
    WidgetsBinding.instance.addPostFrameCallback((_) => _refreshRolePermissions());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final router = GoRouter.of(context);
    if (!identical(_router, router)) {
      _router?.routerDelegate.removeListener(_onRouteChanged);
      _router = router;
      _router!.routerDelegate.addListener(_onRouteChanged);
    }
  }

  @override
  void dispose() {
    _router?.routerDelegate.removeListener(_onRouteChanged);
    super.dispose();
  }

  void _onRouteChanged() {
    if (!mounted) return;
    final path = _router?.routerDelegate.currentConfiguration.uri.path ?? '';
    final segments = Uri.parse(path).pathSegments;
    if (segments.isNotEmpty && segments.last == 'profile') {
      _refreshPendingCounts();
      _refreshRolePermissions();
    }
  }

  void _refreshPendingCounts() {
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  bool _showsUserProfileButton(UserType? userType, List<String> permissions) {
    if (userType != UserType.companyRole) return true;
    return permissions.contains(RolePermissionEnum.companyProfileView.key);
  }

  void _refreshRolePermissions() {
    if (!mounted) return;
    final userType = context.read<UserProfileBloc>().state.data?.userType;
    if (userType != UserType.companyRole.value) return;
    context.read<UserProfileBloc>().add(const GetRolePermission());
  }

  void _openComplaintList(ComplaintListArgument argument) {
    context.push('${context.currentPath}/complaint/list', extra: argument);
  }

  void _openAccountDeleteRequests(int requesterUserType) {
    context.push(
      '${context.currentPath}/account-delete-requests',
      extra: AccountDeleteRequestListArgs(requesterUserType: requesterUserType),
    );
  }

  int? _accountDeleteMenuBadge(DashboardSummaryModel? summary, {required bool includeCompanyRole}) {
    if (summary == null) return null;
    final employee = summary.pendingAccountDeleteRequestsEmployee;
    final siteManagement = summary.pendingAccountDeleteRequestsSiteManagement;
    final siteSupervisor = summary.pendingAccountDeleteRequestsSiteSupervisor;
    final companyRole = summary.pendingAccountDeleteRequestsCompanyRole;
    if (employee == null && siteManagement == null && siteSupervisor == null && companyRole == null) {
      return summary.pendingAccountDeleteRequests;
    }
    return (employee ?? 0) +
        (siteManagement ?? 0) +
        (siteSupervisor ?? 0) +
        (includeCompanyRole ? (companyRole ?? 0) : 0);
  }

  Widget _accountDeleteRequestMenu({required UserType? userType, required DashboardSummaryModel? dashboardSummary}) {
    final l10n = context.localizations;
    final isCompanySide = userType == UserType.company || userType == UserType.companyRole;
    if (!isCompanySide) {
      return MenuListWidget(
        icon: DrawerOptionEnum.accountDeleteRequests.icon,
        title: DrawerOptionEnum.accountDeleteRequests.getLocalizedValue(context),
        badgeCount: dashboardSummary?.pendingAccountDeleteRequests,
        onTap: () => context.push('${context.currentPath}/account-delete-requests'),
      );
    }

    final includeCompanyRole = userType == UserType.company;
    return ExpandableMenuListWidget(
      icon: DrawerOptionEnum.accountDeleteRequests.icon,
      title: DrawerOptionEnum.accountDeleteRequests.getLocalizedValue(context),
      badgeCount: _accountDeleteMenuBadge(dashboardSummary, includeCompanyRole: includeCompanyRole),
      children: [
        MenuListWidget(
          showIcon: false,
          showBullet: true,
          title: l10n.employee,
          badgeCount: dashboardSummary?.pendingAccountDeleteRequestsEmployee,
          onTap: () => _openAccountDeleteRequests(UserType.guard.value),
        ),
        MenuListWidget(
          showIcon: false,
          showBullet: true,
          title: l10n.sitesManagement,
          badgeCount: dashboardSummary?.pendingAccountDeleteRequestsSiteManagement,
          onTap: () => _openAccountDeleteRequests(UserType.siteManagement.value),
        ),
        MenuListWidget(
          showIcon: false,
          showBullet: true,
          title: l10n.siteSupervisor,
          badgeCount: dashboardSummary?.pendingAccountDeleteRequestsSiteSupervisor,
          onTap: () => _openAccountDeleteRequests(UserType.siteSupervisor.value),
        ),
        if (includeCompanyRole)
          MenuListWidget(
            showIcon: false,
            showBullet: true,
            title: l10n.companyRole,
            badgeCount: dashboardSummary?.pendingAccountDeleteRequestsCompanyRole,
            onTap: () => _openAccountDeleteRequests(UserType.companyRole.value),
          ),
      ],
    );
  }

  Widget _complaintMenu({required UserType? userType, required DashboardSummaryModel? dashboardSummary}) {
    final localizations = context.localizations;
    final isSiteSupervisor = userType == UserType.siteSupervisor;
    return ExpandableMenuListWidget(
      icon: DrawerOptionEnum.complaint.icon,
      title: DrawerOptionEnum.complaint.getLocalizedValue(context),
      badgeCount: _getBadgeCount(DrawerOptionEnum.complaint, dashboardSummary),
      children: [
        if (isSiteSupervisor)
          MenuListWidget(
            showIcon: false,
            showBullet: true,
            title: localizations.siteSupervisor,
            onTap: () => _openComplaintList(
              ComplaintListArgument(complainType: ComplainType.siteSupervisor.type, listScope: 'own'),
            ),
          ),
        MenuListWidget(
          showIcon: false,
          showBullet: true,
          title: localizations.employee,
          badgeCount: dashboardSummary?.pendingEmployeeComplaints,
          onTap: () => _openComplaintList(
            ComplaintListArgument(
              complainType: ComplainType.guard.type,
              listScope: isSiteSupervisor ? 'assigned' : null,
            ),
          ),
        ),
        if (!isSiteSupervisor) ...[
          MenuListWidget(
            showIcon: false,
            showBullet: true,
            title: localizations.sitesManagement,
            badgeCount: dashboardSummary?.pendingSiteManagementComplaintsCount,
            onTap: () => _openComplaintList(
              ComplaintListArgument(
                complainType: ComplainType.siteManagement.type,
                creatorUserType: UserType.siteManagement.value,
              ),
            ),
          ),
          MenuListWidget(
            showIcon: false,
            showBullet: true,
            title: localizations.siteSupervisor,
            badgeCount: dashboardSummary?.pendingSiteSupervisorComplaintsCount,
            onTap: () => _openComplaintList(
              ComplaintListArgument(
                complainType: ComplainType.siteSupervisor.type,
                creatorUserType: UserType.siteSupervisor.value,
              ),
            ),
          ),
        ],
      ],
    );
  }

  int? _getBadgeCount(DrawerOptionEnum option, DashboardSummaryModel? summary, [UserType? userType]) {
    if (summary == null) return null;
    switch (option) {
      case DrawerOptionEnum.leaveModule:
      case DrawerOptionEnum.leave:
        return summary.pendingLeaveRequestsCount;
      case DrawerOptionEnum.attendanceModule:
        return summary.pendingAttendanceMenuCount;
      case DrawerOptionEnum.attendanceApproval:
        return summary.pendingApprovalsCount;
      case DrawerOptionEnum.manualEntryList:
        return summary.pendingManualEntriesCount;
      case DrawerOptionEnum.complaint:
        return summary.pendingComplaintsMenuCount;
      case DrawerOptionEnum.incidentReports:
        if (userType == UserType.siteSupervisor) {
          return (summary.pendingSiteSupervisorIncidentReports ?? 0) + (summary.pendingGuardIncidentReports ?? 0);
        }
        return summary.pendingIncidentReportsMenuCount;
      case DrawerOptionEnum.penalties:
        return summary.pendingPenaltiesMenuCount;
      case DrawerOptionEnum.missedSelfieActions:
        return summary.pendingMissedSelfieActions;
      case DrawerOptionEnum.profileUpdateRequests:
        return summary.pendingProfileRequests;
      case DrawerOptionEnum.accountDeleteRequests:
        return summary.pendingAccountDeleteRequests;
      case DrawerOptionEnum.employeeRequests:
        return summary.pendingEmployeeRequestsMenuCount;
      case DrawerOptionEnum.task:
        return summary.pendingTasksMenuCount;
      default:
        return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    LocalStorageService pref = DependencyHelper.instance<LocalStorageService>();
    final statusBarHeight = MediaQuery.of(context).padding.top;
    const appBarHeight = kToolbarHeight;
    final profilePosition = (statusBarHeight + appBarHeight) - Spacing.xxxLarge;
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;
    final textTheme = context.theme.textTheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final companyName = (userData?.companyDetails?.companyName?.isNotEmpty ?? false)
        ? userData?.companyDetails?.companyName
        : (userData?.companyName.isNotEmpty ?? false)
        ? userData?.companyName
        : null;
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final guardList = [
      DrawerOptionEnum.attendance,
      DrawerOptionEnum.peerVerification,
      DrawerOptionEnum.penalties,
      DrawerOptionEnum.leave,
      DrawerOptionEnum.complaint,
      DrawerOptionEnum.incidentReports,
      DrawerOptionEnum.delivery,
      DrawerOptionEnum.assets,
      DrawerOptionEnum.visitor,
      DrawerOptionEnum.sos,
      DrawerOptionEnum.sosAlertHistory,
      DrawerOptionEnum.payslips,
      DrawerOptionEnum.mark,
      DrawerOptionEnum.myNews,
      DrawerOptionEnum.myAnnouncements,
      DrawerOptionEnum.chat,
      DrawerOptionEnum.deActiveAccount,
      DrawerOptionEnum.logOut,
    ];
    final siteList = [
      DrawerOptionEnum.guard,
      DrawerOptionEnum.shifting,
      DrawerOptionEnum.assignGuard,
      DrawerOptionEnum.instruction,
      DrawerOptionEnum.leave,
      DrawerOptionEnum.attendanceModule,
      DrawerOptionEnum.missedSelfieActions,
      DrawerOptionEnum.penalties,
      DrawerOptionEnum.peerVerification,
      DrawerOptionEnum.assets,
      DrawerOptionEnum.delivery,
      DrawerOptionEnum.task,
      DrawerOptionEnum.visitor,
      DrawerOptionEnum.incidentReports,
      DrawerOptionEnum.complaint,
      DrawerOptionEnum.sos,
      DrawerOptionEnum.sosAlertHistory,
      DrawerOptionEnum.employeeNotes,
      DrawerOptionEnum.profileUpdateRequests,
      DrawerOptionEnum.accountDeleteRequests,
      DrawerOptionEnum.myNews,
      DrawerOptionEnum.myAnnouncements,
      DrawerOptionEnum.chat,
      DrawerOptionEnum.payslips,
      DrawerOptionEnum.deActiveAccount,
      DrawerOptionEnum.logOut,
    ];
    final companyList = [
      DrawerOptionEnum.dashboard,
      DrawerOptionEnum.guardType,
      DrawerOptionEnum.guard,
      DrawerOptionEnum.site,
      DrawerOptionEnum.siteSupervisor,
      DrawerOptionEnum.shifting,
      DrawerOptionEnum.instruction,
      DrawerOptionEnum.schedulingModule,
      DrawerOptionEnum.leaveModule,
      DrawerOptionEnum.payroll,
      DrawerOptionEnum.penalties,
      DrawerOptionEnum.penaltyOptions,
      DrawerOptionEnum.assetsModule,
      DrawerOptionEnum.incidentReports,
      DrawerOptionEnum.deliveryModule,
      DrawerOptionEnum.visitor,
      DrawerOptionEnum.attendanceModule,
      DrawerOptionEnum.missedSelfieActions,
      DrawerOptionEnum.peerVerification,
      DrawerOptionEnum.task,
      DrawerOptionEnum.complaint,
      DrawerOptionEnum.sosAlertHistory,
      DrawerOptionEnum.employeeNotes,
      DrawerOptionEnum.profileUpdateRequests,
      DrawerOptionEnum.accountDeleteRequests,
      DrawerOptionEnum.news,
      DrawerOptionEnum.announcements,
      DrawerOptionEnum.chat,
      DrawerOptionEnum.rolePermission,
      DrawerOptionEnum.deActiveAccount,
      DrawerOptionEnum.logOut,
    ];

    if ({UserType.companyRole}.contains(userType)) {
      final rolePermissions = rolePermissionList;

      final permissionToDrawerMap = {
        RolePermissionEnum.siteList.key: DrawerOptionEnum.site,
        RolePermissionEnum.siteSupervisorList.key: DrawerOptionEnum.siteSupervisor,
        RolePermissionEnum.employeeList.key: DrawerOptionEnum.guard,
        RolePermissionEnum.complaintList.key: DrawerOptionEnum.complaint,
        RolePermissionEnum.shiftingList.key: DrawerOptionEnum.shifting,
        RolePermissionEnum.taskMainList.key: DrawerOptionEnum.task,
        RolePermissionEnum.visitorList.key: DrawerOptionEnum.visitor,
        RolePermissionEnum.payrollSettingList.key: DrawerOptionEnum.payroll,
        RolePermissionEnum.employeeTypeList.key: DrawerOptionEnum.guardType,
        RolePermissionEnum.sosList.key: DrawerOptionEnum.sosAlertHistory,
        RolePermissionEnum.incidentReportList.key: DrawerOptionEnum.incidentReports,
        RolePermissionEnum.penaltyList.key: DrawerOptionEnum.penalties,
        RolePermissionEnum.peerVerificationList.key: DrawerOptionEnum.peerVerification,
      };

      for (final entry in permissionToDrawerMap.entries) {
        if (!rolePermissions.contains(entry.key)) {
          companyList.remove(entry.value);
        }
      }
      final canSeeAttendanceModule =
          rolePermissions.contains(RolePermissionEnum.attendanceList.key) ||
          rolePermissions.contains(RolePermissionEnum.attendanceApprovalList.key) ||
          rolePermissions.contains(RolePermissionEnum.manualEntryList.key);
      if (!canSeeAttendanceModule) {
        companyList.remove(DrawerOptionEnum.attendanceModule);
      }
      if (!rolePermissions.contains(RolePermissionEnum.schedulingList.key) &&
          !rolePermissions.contains(RolePermissionEnum.employeeAvailabilityList.key)) {
        companyList.remove(DrawerOptionEnum.schedulingModule);
      }
      if (!rolePermissions.contains(RolePermissionEnum.leaveList.key) &&
          !rolePermissions.contains(RolePermissionEnum.leavePolicyList.key)) {
        companyList.remove(DrawerOptionEnum.leaveModule);
      }
      if (!rolePermissions.contains(RolePermissionEnum.profileUpdateRequestList.key)) {
        companyList.remove(DrawerOptionEnum.profileUpdateRequests);
      }
      if (!rolePermissions.contains(RolePermissionEnum.accountDeleteRequestList.key)) {
        companyList.remove(DrawerOptionEnum.accountDeleteRequests);
      }
      if (!rolePermissions.contains(RolePermissionEnum.missedSelfieList.key)) {
        companyList.remove(DrawerOptionEnum.missedSelfieActions);
      }
      if (!rolePermissions.contains(RolePermissionEnum.penaltyOptionList.key)) {
        companyList.remove(DrawerOptionEnum.penaltyOptions);
      }
      if (!rolePermissions.contains(RolePermissionEnum.assetList.key) &&
          !rolePermissions.contains(RolePermissionEnum.assetCategoryList.key)) {
        companyList.remove(DrawerOptionEnum.assetsModule);
      }
      if (!rolePermissions.contains(RolePermissionEnum.supervisorRoleList.key) &&
          !rolePermissions.contains(RolePermissionEnum.supervisorList.key)) {
        companyList.remove(DrawerOptionEnum.rolePermission);
      }
      if (!rolePermissions.contains(RolePermissionEnum.instructionList.key)) {
        companyList.remove(DrawerOptionEnum.instruction);
      }
      if (!rolePermissions.contains(RolePermissionEnum.deliveryList.key) &&
          !rolePermissions.contains(RolePermissionEnum.deliveryTypeList.key)) {
        companyList.remove(DrawerOptionEnum.deliveryModule);
      }
      if (!rolePermissions.contains(RolePermissionEnum.employeeListNotes.key) &&
          !rolePermissions.contains(RolePermissionEnum.addNotes.key) &&
          !rolePermissions.contains(RolePermissionEnum.editNotes.key) &&
          !rolePermissions.contains(RolePermissionEnum.deleteNotes.key)) {
        companyList.remove(DrawerOptionEnum.employeeNotes);
      }
    }
    final siteManagementList = [DrawerOptionEnum.myNews, DrawerOptionEnum.myAnnouncements, DrawerOptionEnum.chat];
    List<DrawerOptionEnum> getDrawerOptions(UserType? userType) {
      switch (userType) {
        case UserType.guard:
          return guardList;
        case UserType.siteSupervisor:
          return siteList;
        case UserType.siteManagement:
          return siteManagementList;
        case UserType.company || UserType.companyRole:
          return companyList;
        default:
          return [];
      }
    }

    final drawerOptionsList = getDrawerOptions(userType);
    return Scaffold(
      extendBodyBehindAppBar: true,
      extendBody: true,
      body: BlocBuilder<ProfileBloc, ProfileState>(
        builder: (context, state) {
          return Stack(
            fit: StackFit.expand,
            children: [
              Column(
                children: [
                  Container(
                    decoration: BoxDecoration(
                      borderRadius: const BorderRadius.only(
                        bottomLeft: Radius.circular(20),
                        bottomRight: Radius.circular(20),
                      ),
                      color: colorScheme.surfaceContainerHighest,
                    ),
                    height: statusBarHeight + appBarHeight,

                    child: Align(
                      alignment: AlignmentDirectional.bottomStart,
                      child: Padding(
                        padding: const EdgeInsetsDirectional.only(
                          start: Spacing.xSmall + 2,
                          bottom: Spacing.xSmall + 2,
                        ),
                        child: BackIcon(onPressed: context.navigator.pop),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Column(
                      children: [
                        const Gap(Spacing.xxxLarge + Spacing.xxxLarge + Spacing.small),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                          child: Text(
                            userData?.name ?? '-',
                            textAlign: TextAlign.center,
                            style: textTheme.bodyLarge?.copyWith(fontSize: 18),
                          ),
                        ),
                        const Gap(Spacing.xSmall),
                        Text(
                          userData?.email ?? '-',
                          textAlign: TextAlign.center,
                          style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
                        ),
                        if (companyName != null && companyName.isNotEmpty) ...[
                          const Gap(Spacing.xSmall),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.business, size: 16, color: colorScheme.onSurface.applyOpacity(0.6)),
                              const Gap(Spacing.xSmall),
                              Text(
                                companyName,
                                textAlign: TextAlign.center,
                                style: textTheme.bodyMedium?.copyWith(
                                  color: colorScheme.onSurface.applyOpacity(0.7),
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ],
                          ),
                        ],
                        const Gap(Spacing.xSmall),
                        UserTypeButtonView(
                          buttonColor: StatusColor.of(context).success,
                          text: userType?.getLocalizedValue() ?? '',
                        ),
                        if (_showsUserProfileButton(userType, rolePermissionList)) ...[
                          const Gap(Spacing.normal),
                          IntrinsicWidth(
                            child: MaterialButton(
                              shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                              color: colorScheme.primary,
                              onPressed: () => context.push('${context.currentPath}/edit-profile'),
                              padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
                              child: Text(
                                l10n.userProfile,
                                style: textTheme.bodyMedium?.copyWith(fontSize: 14, color: colorScheme.onPrimary),
                              ),
                            ),
                          ),
                        ],
                        const Gap(Spacing.xSmall),
                        Expanded(
                          child: ListView.separated(
                            padding: EdgeInsets.zero.copyWith(top: Spacing.xxLarge, bottom: Spacing.medium),
                            itemCount: drawerOptionsList.length,
                            itemBuilder: (context, index) {
                              final option = drawerOptionsList[index];
                              if (option == DrawerOptionEnum.chat) {
                                return ValueListenableBuilder<int>(
                                  valueListenable: ChatSocketBus.instance.unreadCount,
                                  builder: (context, unread, child) {
                                    return MenuListWidget(
                                      icon: option.icon,
                                      title: option.getLocalizedValue(context),
                                      badgeCount: unread,
                                      onTap: () => context.push('/home/chat'),
                                    );
                                  },
                                );
                              }
                              if (option == DrawerOptionEnum.dashboard) {
                                return MenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  onTap: () {
                                    if (context.canPop()) {
                                      context.pop();
                                    } else {
                                      context.go('/home');
                                    }
                                  },
                                );
                              }
                              if (option == DrawerOptionEnum.news || option == DrawerOptionEnum.announcements) {
                                final isNews = option == DrawerOptionEnum.news;
                                final canManage = userType != UserType.companyRole ||
                                    rolePermissionList.contains(
                                      isNews
                                          ? RolePermissionEnum.newsCreateList.key
                                          : RolePermissionEnum.announcementCreateList.key,
                                    );
                                return ExpandableMenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  children: [
                                    if (canManage)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: isNews ? l10n.createNews : l10n.createAnnouncement,
                                        onTap: () => context.push(isNews ? '/home/news' : '/home/announcements'),
                                      ),
                                    MenuListWidget(
                                      showIcon: false,
                                      showBullet: true,
                                      title: isNews
                                          ? DrawerOptionEnum.myNews.getLocalizedValue(context)
                                          : DrawerOptionEnum.myAnnouncements.getLocalizedValue(context),
                                      onTap: () => context.push(isNews ? '/home/my-news' : '/home/my-announcements'),
                                    ),
                                  ],
                                );
                              }
                              if (option == DrawerOptionEnum.schedulingModule) {
                                return ExpandableMenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  badgeCount: _getBadgeCount(DrawerOptionEnum.schedulingModule, dashboardSummary),
                                  children: [
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.schedulingList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.assignGuard.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/schedule-list'),
                                      ),
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.employeeAvailabilityList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.employeeAvailability.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/employee-availability'),
                                      ),
                                  ],
                                );
                              }
                              if (option == DrawerOptionEnum.leaveModule) {
                                final canSeeLeaveList =
                                    userType != UserType.companyRole ||
                                    rolePermissionList.contains(RolePermissionEnum.leaveList.key);
                                return ExpandableMenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  badgeCount: canSeeLeaveList
                                      ? _getBadgeCount(DrawerOptionEnum.leaveModule, dashboardSummary)
                                      : null,
                                  children: [
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.leavePolicyList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.leavePolicy.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/leave-policy'),
                                      ),
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.leaveList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.leave.getLocalizedValue(context),
                                        badgeCount: _getBadgeCount(DrawerOptionEnum.leave, dashboardSummary),
                                        onTap: () => context.push('${context.currentPath}/leave'),
                                      ),
                                  ],
                                );
                              }
                              if (option == DrawerOptionEnum.attendanceModule) {
                                return ExpandableMenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  badgeCount: _getBadgeCount(DrawerOptionEnum.attendanceModule, dashboardSummary),
                                  children: [
                                    if (userType == UserType.siteSupervisor)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: l10n.attendance,
                                        onTap: () => context.push('${context.currentPath}/my-attendance'),
                                      ),
                                    if (userType != UserType.companyRole ||
                                        rolePermissionList.contains(RolePermissionEnum.attendanceList.key))
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: userType == UserType.siteSupervisor
                                            ? '${l10n.employee} ${l10n.attendance}'
                                            : DrawerOptionEnum.attendance.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/attendance'),
                                      ),
                                    if (userType != UserType.companyRole ||
                                        rolePermissionList.contains(RolePermissionEnum.attendanceApprovalList.key))
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.attendanceApproval.getLocalizedValue(context),
                                        badgeCount: _getBadgeCount(
                                          DrawerOptionEnum.attendanceApproval,
                                          dashboardSummary,
                                        ),
                                        onTap: () => context.push('${context.currentPath}/attendance-approval'),
                                      ),
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.manualEntryList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.manualEntryList.getLocalizedValue(context),
                                        badgeCount: _getBadgeCount(DrawerOptionEnum.manualEntryList, dashboardSummary),
                                        onTap: () => context.push('${context.currentPath}/manual-entry'),
                                      ),
                                  ],
                                );
                              }
                              if (option == DrawerOptionEnum.task) {
                                return ExpandableMenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  badgeCount: _getBadgeCount(DrawerOptionEnum.task, dashboardSummary, userType),
                                  children: [
                                    MenuListWidget(
                                      showIcon: false,
                                      showBullet: true,
                                      title: l10n.taskList,
                                      onTap: () => context.push('${context.currentPath}/task-list'),
                                    ),
                                    if (userType != UserType.companyRole ||
                                        rolePermissionList.contains(RolePermissionEnum.penaltyList.key))
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: l10n.taskPenalties,
                                        onTap: () => context.push('${context.currentPath}/task-penalties'),
                                      ),
                                  ],
                                );
                              }
                              if (option == DrawerOptionEnum.deliveryModule) {
                                return ExpandableMenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  children: [
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.deliveryList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.deliveryModule.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/delivery'),
                                      ),
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.deliveryTypeList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.deliveryTypes.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/delivery/types'),
                                      ),
                                  ],
                                );
                              }
                              if (option == DrawerOptionEnum.assetsModule) {
                                return ExpandableMenuListWidget(
                                  icon: option.icon,
                                  title: option.getLocalizedValue(context),
                                  children: [
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.assetList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.assets.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/assets'),
                                      ),
                                    if ({UserType.companyRole}.contains(userType)
                                        ? rolePermissionList.contains(RolePermissionEnum.assetCategoryList.key)
                                        : true)
                                      MenuListWidget(
                                        showIcon: false,
                                        showBullet: true,
                                        title: DrawerOptionEnum.assetCategories.getLocalizedValue(context),
                                        onTap: () => context.push('${context.currentPath}/asset-categories'),
                                      ),
                                  ],
                                );
                              }
                              if (option == DrawerOptionEnum.complaint &&
                                  (userType == UserType.company ||
                                      userType == UserType.companyRole ||
                                      userType == UserType.siteSupervisor)) {
                                return _complaintMenu(userType: userType, dashboardSummary: dashboardSummary);
                              }
                              if (option == DrawerOptionEnum.accountDeleteRequests &&
                                  (userType == UserType.company || userType == UserType.companyRole)) {
                                return _accountDeleteRequestMenu(
                                  userType: userType,
                                  dashboardSummary: dashboardSummary,
                                );
                              }
                              return MenuListWidget(
                                icon: option.icon,
                                title: option.getLocalizedValue(context),
                                badgeCount: _getBadgeCount(option, dashboardSummary, userType),
                                onTap: () async {
                                  switch (option) {
                                    case DrawerOptionEnum.dashboard:
                                    case DrawerOptionEnum.news:
                                    case DrawerOptionEnum.announcements:
                                    case DrawerOptionEnum.schedulingModule:
                                    case DrawerOptionEnum.leaveModule:
                                    case DrawerOptionEnum.attendanceModule:
                                    case DrawerOptionEnum.assetsModule:
                                    case DrawerOptionEnum.deliveryModule:
                                    case DrawerOptionEnum.employeeRequests:
                                      break;
                                    case DrawerOptionEnum.attendance:
                                      context.push('${context.currentPath}/attendance');
                                      break;
                                    case DrawerOptionEnum.leave:
                                      context.push('${context.currentPath}/leave');
                                      break;
                                    case DrawerOptionEnum.leavePolicy:
                                      context.push('${context.currentPath}/leave-policy');
                                      break;
                                    case DrawerOptionEnum.complaint:
                                      context.push('${context.currentPath}/complaint');
                                      break;
                                    case DrawerOptionEnum.incidentReports:
                                      context.push('${context.currentPath}/incident-reports');
                                      break;
                                    case DrawerOptionEnum.missedSelfieActions:
                                      context.push('${context.currentPath}/missed-selfie-actions');
                                      break;
                                    case DrawerOptionEnum.penalties:
                                      context.push('${context.currentPath}/attendance-hub');
                                      break;
                                    case DrawerOptionEnum.peerVerification:
                                      context.push('${context.currentPath}/peer-verifications');
                                      break;
                                    case DrawerOptionEnum.penaltyOptions:
                                      context.push('${context.currentPath}/penalty-options');
                                      break;
                                    case DrawerOptionEnum.assets:
                                      context.push('${context.currentPath}/assets');
                                      break;
                                    case DrawerOptionEnum.assetCategories:
                                      context.push('${context.currentPath}/asset-categories');
                                      break;
                                    case DrawerOptionEnum.visitor:
                                      context.push('${context.currentPath}/visitor-log');
                                      break;
                                    case DrawerOptionEnum.delivery:
                                      context.push('${context.currentPath}/delivery');
                                      break;
                                    case DrawerOptionEnum.deliveryTypes:
                                      context.push('${context.currentPath}/delivery/types');
                                      break;
                                    case DrawerOptionEnum.sos:
                                      await sosLocationPermission(context, () {
                                        final requiresCheckIn = userType == UserType.guard;
                                        if (!requiresCheckIn || (pref.isGuardCheckIn ?? false)) {
                                          context.push('${context.currentPath}/sos-screen');
                                        } else {
                                          showErrorMessage(
                                            context: context,
                                            content: context.localizations.sosAlertMessage,
                                          );
                                        }
                                      });
                                      break;
                                    case DrawerOptionEnum.sosAlertHistory:
                                      context.push('${context.currentPath}/alert-history');
                                      break;
                                    case DrawerOptionEnum.instruction:
                                      context.push('${context.currentPath}/instruction');
                                      break;
                                    case DrawerOptionEnum.payroll:
                                      context.push('${context.currentPath}/company-payroll');
                                      break;
                                    case DrawerOptionEnum.profileUpdateRequests:
                                      context.push('${context.currentPath}/profile-update-requests');
                                      break;
                                    case DrawerOptionEnum.accountDeleteRequests:
                                      context.push('${context.currentPath}/account-delete-requests');
                                      break;
                                    case DrawerOptionEnum.attendanceApproval:
                                      context.push('${context.currentPath}/attendance-approval');
                                      break;
                                    case DrawerOptionEnum.payslips:
                                      context.push('${context.currentPath}/payslips');
                                      break;
                                    case DrawerOptionEnum.mark:
                                      context.push('${context.currentPath}/employee-notes');
                                      break;
                                    case DrawerOptionEnum.shift:
                                      context.push('${context.currentPath}/shift');
                                      break;
                                    case DrawerOptionEnum.guard:
                                      context.push('${context.currentPath}/guard-list');
                                      break;

                                    case DrawerOptionEnum.employeeAvailability:
                                      context.push('${context.currentPath}/employee-availability');
                                      break;

                                    case DrawerOptionEnum.employeeNotes:
                                      context.push('${context.currentPath}/employee-notes');
                                      break;

                                    case DrawerOptionEnum.logOut:
                                      logout(
                                        context,
                                        onTap: () => context.read<ProfileBloc>().add(UserLogoutRequested()),
                                      );
                                      break;
                                    case DrawerOptionEnum.site:
                                      context.push('${context.currentPath}/create-site-list');
                                      break;
                                    case DrawerOptionEnum.siteSupervisor:
                                      context.push('${context.currentPath}/site-supervisor-list');
                                      break;
                                    case DrawerOptionEnum.shifting:
                                      context.push('${context.currentPath}/shifting-list');
                                      break;

                                    case DrawerOptionEnum.assignGuard:
                                      context.push('${context.currentPath}/schedule-list');
                                      break;
                                    case DrawerOptionEnum.guardType:
                                      context.push('${context.currentPath}/create-guard-type-list-view');
                                      break;
                                    case DrawerOptionEnum.task:
                                      break;
                                    case DrawerOptionEnum.rolePermission:
                                      context.push('${context.currentPath}/role-permission');
                                      break;
                                    case DrawerOptionEnum.deActiveAccount:
                                      confirmDeleteAccount(
                                        context,
                                        onConfirm: () => context.read<ProfileBloc>().add(DeActiveAccount()),
                                      );
                                      break;
                                    case DrawerOptionEnum.manualEntryList:
                                      context.push('${context.currentPath}/manual-entry');
                                      break;
                                    case DrawerOptionEnum.myNews:
                                      context.push('/home/my-news');
                                      break;
                                    case DrawerOptionEnum.myAnnouncements:
                                      context.push('/home/my-announcements');
                                      break;
                                    case DrawerOptionEnum.chat:
                                      context.push('/home/chat');
                                      break;
                                  }
                                },
                              );
                            },
                            separatorBuilder: (context, index) => const CommonDivider(paddingSize: Spacing.medium),
                          ),
                        ),

                        Gap(context.bottomPadding),
                      ],
                    ),
                  ),
                ],
              ),
              Positioned(
                top: profilePosition,
                left: 0,
                right: 0,
                child: Center(
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Padding(
                        padding: PaddingValue.xMedium,
                        child: ClipPath(
                          clipper: ShieldClipper(),
                          child: Container(
                            height: 90,
                            width: 90,
                            decoration: BoxDecoration(color: colorScheme.primary),
                            child: Center(
                              child: userData != null && !userData.profileImage.isNullOrEmpty
                                  ? NetworkImageBuilder.square(
                                      imageUrl:
                                          '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${userData.profileImage}',
                                      fit: BoxFit.cover,
                                      size: 90,
                                      placeholderBuilder: (context) => const UserAvatar(),
                                    )
                                  : Text(
                                      (userData?.name ?? '-').toDefaultProfile(),
                                      style: textTheme.headlineMedium?.copyWith(color: colorScheme.onPrimary),
                                    ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
