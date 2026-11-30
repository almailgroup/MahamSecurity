import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_state.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_tab_counts.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/add_penalty_sheet.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

/// Standalone penalties page.
///
/// Selfie, task, attendance, and manual tabs stay on payroll review only,
/// matching the web penalties list.
class CompanyAttendanceHubScreen extends StatelessWidget {
  const CompanyAttendanceHubScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const _CompanyAttendanceHubView();
  }
}

class _CompanyAttendanceHubView extends StatefulWidget {
  const _CompanyAttendanceHubView();

  @override
  State<_CompanyAttendanceHubView> createState() => _CompanyAttendanceHubViewState();
}

class _CompanyAttendanceHubViewState extends State<_CompanyAttendanceHubView> with TickerProviderStateMixin {
  late final TabController _workforceController;
  late final bool _showWorkforceTabs;
  int _workforceIndex = 0;
  late final PenaltyListBloc _penalties;
  final ValueNotifier<bool> _isPenaltyExportingNotifier = ValueNotifier(false);
  int _pendingCountRequest = 0;
  bool _useFetchedCounts = false;
  PenaltyWorkforceCounts _tabCounts = PenaltyWorkforceCounts.empty;

  @override
  void initState() {
    super.initState();
    final loggedInType = UserType.fromValue(
      RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType,
    );
    _showWorkforceTabs =
        loggedInType == UserType.company ||
        loggedInType == UserType.companyRole ||
        loggedInType == UserType.siteManagement ||
        loggedInType == UserType.siteSupervisor;

    _workforceController = TabController(length: 2, vsync: this);
    _workforceController.addListener(_onWorkforceControllerChanged);

    final assigneeUserType = _showWorkforceTabs ? UserType.guard.value : null;
    _penalties = PenaltyListBloc(
      const PenaltyListState(),
      repository: RepositoryProvider.of<PenaltyRepository>(context),
      amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
      loadingHandler: LoadingDialogHandler(context: context),
    )..assigneeUserType = assigneeUserType;
    WidgetsBinding.instance.addPostFrameCallback((_) => _refreshPendingCounts());
  }

  @override
  void dispose() {
    _workforceController.removeListener(_onWorkforceControllerChanged);
    _workforceController.dispose();
    _isPenaltyExportingNotifier.dispose();
    _penalties.close();
    super.dispose();
  }

  int _penaltyCountForWorkforce(int workforceIndex, DashboardSummaryModel? dashboardSummary) {
    if (_useFetchedCounts) {
      if (!_showWorkforceTabs) return _tabCounts.current.penalties;
      return workforceIndex == 1 ? _tabCounts.siteSupervisor.penalties : _tabCounts.employee.penalties;
    }
    if (!_showWorkforceTabs) return dashboardSummary?.pendingPenalties ?? 0;
    return workforceIndex == 1
        ? (dashboardSummary?.pendingPenaltiesSiteSupervisors ?? 0)
        : (dashboardSummary?.pendingPenalties ?? 0);
  }

  Future<void> _refreshPendingCounts() async {
    if (!mounted) return;
    final profile = context.read<UserProfileBloc>().state;
    final userType = UserType.values.firstWhereOrNull((element) => element.value == profile.data?.userType) ??
        UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final showCompanyReview = userType == UserType.company || userType == UserType.companyRole;
    if (!showCompanyReview) {
      if (_useFetchedCounts && mounted) {
        setState(() => _useFetchedCounts = false);
      }
      return;
    }

    final requestId = ++_pendingCountRequest;
    final counts = await PenaltyTabCountLoader(
      penaltyRepository: RepositoryProvider.of<PenaltyRepository>(context),
      attendanceRepository: RepositoryProvider.of<AttendanceApprovalRepository>(context),
      guardRepository: RepositoryProvider.of<GuardRepository>(context),
    ).load(
      fetchBothWorkforceCounts: _showWorkforceTabs,
      showCompanyReviewPendingCounts: showCompanyReview,
      canViewAttendance: false,
      revocableOnly: false,
      includeSelfieForCurrent: false,
      includeModuleCounts: false,
    );
    if (!mounted || requestId != _pendingCountRequest) return;
    setState(() {
      _useFetchedCounts = true;
      _tabCounts = counts;
    });
  }

  void _onWorkforceControllerChanged() {
    if (!mounted) return;
    final index = _workforceController.index;
    if (index == _workforceIndex) return;
    setState(() => _workforceIndex = index);
  }

  void _onWorkforceChanged(int index) {
    final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
    if (assigneeUserType == UserType.siteSupervisor.value) {
      _penalties.siteSupervisorIdFilter = null;
      _penalties.siteSupervisorNameFilter = null;
    }
    _penalties.applyAssigneeUserType(assigneeUserType);
    if (_workforceIndex == index) return;
    setState(() => _workforceIndex = index);
  }

  Future<void> _openAddPenalty(BuildContext sheetContext) async {
    final assigneeUserType = _showWorkforceTabs
        ? (_workforceIndex == 1 ? UserType.siteSupervisor.value : UserType.guard.value)
        : UserType.guard.value;
    await showAddPenaltySheet(
      sheetContext,
      args: AddPenaltySheetArgs(assigneeUserType: assigneeUserType),
    );
  }

  void _exportPenalties(int exportType) {
    _penalties.add(
      ExportPenaltyListEvent(
        exportType: exportType,
        onStart: () => _isPenaltyExportingNotifier.value = true,
        onStop: () {
          if (mounted) _isPenaltyExportingNotifier.value = false;
        },
        onSuccess: (filePath) => context.showExportSuccess(filePath),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final isGuard = userType == UserType.guard;
    final loggedInType = userType ??
        UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final hideAddOnSiteSupervisorTab =
        loggedInType == UserType.siteSupervisor && _showWorkforceTabs && _workforceIndex == 1;
    final canViewPenalties = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyList.key);
    final canAddPenalty =
        canViewPenalties &&
        !isGuard &&
        !hideAddOnSiteSupervisorTab &&
        (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyAdd.key));

    return BlocProvider.value(
      value: _penalties,
      child: Scaffold(
        appBar: CustomAppBar(
          title: l10n.penalties,
          action: [
            if (!isGuard)
              BlocBuilder<PenaltyListBloc, PenaltyListState>(
                bloc: _penalties,
                builder: (context, state) {
                  if (state.data.isEmpty) return const SizedBox.shrink();
                  return ExportPopupMenuButton(
                    isExportingNotifier: _isPenaltyExportingNotifier,
                    onSelected: _exportPenalties,
                  );
                },
              ),
          ],
        ),
        floatingActionButton: canAddPenalty
            ? Builder(
                builder: (sheetContext) => CommonFloatingButton(onPressed: () => _openAddPenalty(sheetContext)),
              )
            : null,
        body: SafeArea(
          top: false,
          child: MultiBlocListener(
            listeners: [
              BlocListener<DashboardSummaryBloc, DashboardSummaryState>(
                listenWhen: (previous, current) => previous.summary != current.summary,
                listener: (context, state) => _refreshPendingCounts(),
              ),
              BlocListener<UserProfileBloc, UserProfileState>(
                listenWhen: (previous, current) =>
                    previous.data?.userType != current.data?.userType ||
                    previous.rolePermissionList != current.rolePermissionList,
                listener: (context, state) => _refreshPendingCounts(),
              ),
            ],
            child: Column(
              children: [
                if (_showWorkforceTabs)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.xMedium, Spacing.large, Spacing.small),
                    child: FillTabBar(
                      controller: _workforceController,
                      onTap: _onWorkforceChanged,
                      tabs: [
                        Tab(
                          child: TabBadgeText(
                            text: l10n.employees,
                            count: _penaltyCountForWorkforce(0, dashboardSummary),
                          ),
                        ),
                        Tab(
                          child: TabBadgeText(
                            text: l10n.siteSupervisors,
                            count: _penaltyCountForWorkforce(1, dashboardSummary),
                          ),
                        ),
                      ],
                    ),
                  ),
                const Expanded(child: PenaltyListScreen(embedded: true)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
